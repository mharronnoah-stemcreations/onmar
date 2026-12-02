-- =============================================================================
-- Migration 0002: Security Functions, Triggers & Complete Row Level Security
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Hardened Authorization Helper Functions (SECURITY DEFINER + fixed search_path)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_user_is_active()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_role(target_role text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = auth.uid()
      AND ur.role = target_role
      AND ur.is_active = true
      AND p.account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'mharronnoah@gmail.com'
    AND coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    AND public.has_role('super_admin');
$$;

CREATE OR REPLACE FUNCTION public.current_seller_profile_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT sp.id
  FROM public.seller_profiles sp
  JOIN public.profiles p ON p.id = sp.user_id
  WHERE sp.user_id = auth.uid()
    AND sp.status = 'active'
    AND p.account_status = 'active'
    AND public.has_role('seller')
  LIMIT 1;
$$;

-- -----------------------------------------------------------------------------
-- 2. User Signup Trigger & Protected One-Time Super Admin Provisioning
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_full_name text;
BEGIN
  v_full_name := coalesce(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(NEW.email, ''), '@', 1)
  );

  INSERT INTO public.profiles (id, email, full_name, display_name)
  VALUES (
    NEW.id,
    lower(coalesce(NEW.email, '')),
    v_full_name,
    coalesce(NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), ''), v_full_name)
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email;

  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.carts (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.wishlists (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  -- Every newly created user starts strictly with the customer role.
  PERFORM set_config('app.allow_role_bootstrap', 'on', true);
  INSERT INTO public.user_roles (user_id, role, is_active, granted_by, notes)
  VALUES (NEW.id, 'customer', true, NULL, 'Default signup capability')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.prevent_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_bootstrap text := coalesce(current_setting('app.allow_role_bootstrap', true), '');
  v_jwt_role text := coalesce(auth.role(), '');
BEGIN
  IF v_jwt_role = 'service_role' OR v_bootstrap = 'on' THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Unauthorized role modification attempt.';
  END IF;

  -- Super admin role is strictly reserved for the designated owner identity.
  IF NEW.role = 'super_admin' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = NEW.user_id AND lower(p.email) = 'mharronnoah@gmail.com'
    ) THEN
      RAISE EXCEPTION 'super_admin role cannot be assigned to another identity.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_privilege_escalation ON public.user_roles;
CREATE TRIGGER trg_prevent_privilege_escalation
  BEFORE INSERT OR UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_privilege_escalation();

CREATE OR REPLACE FUNCTION public.bootstrap_super_admin()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_user record;
  v_state record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' THEN
    RAISE EXCEPTION 'Administrator MFA (aal2) verification is required before provisioning.';
  END IF;

  SELECT id, email, email_confirmed_at
  INTO v_user
  FROM auth.users
  WHERE id = v_uid;

  IF v_user.id IS NULL OR v_user.email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'Verified email address required.';
  END IF;

  IF lower(v_user.email) <> 'mharronnoah@gmail.com' THEN
    RAISE EXCEPTION 'Authenticated account is not eligible for super administrator provisioning.';
  END IF;

  SELECT *
  INTO v_state
  FROM public.admin_provisioning_state
  WHERE singleton = true
  FOR UPDATE;

  IF v_state.singleton IS NULL OR lower(v_state.expected_email) <> 'mharronnoah@gmail.com' THEN
    RAISE EXCEPTION 'Provisioning state is not initialized for owner account.';
  END IF;

  IF v_state.locked = true OR v_state.provisioned_user_id IS NOT NULL THEN
    RAISE EXCEPTION 'Super administrator provisioning has already been completed and locked.';
  END IF;

  PERFORM set_config('app.allow_role_bootstrap', 'on', true);

  INSERT INTO public.user_roles (user_id, role, is_active, granted_by, notes)
  VALUES (v_uid, 'super_admin', true, v_uid, 'One-time verified MFA super admin bootstrap')
  ON CONFLICT (user_id, role) DO UPDATE
    SET is_active = true,
        revoked_at = NULL,
        notes = 'One-time verified MFA super admin bootstrap';

  UPDATE public.admin_provisioning_state
  SET provisioned_user_id = v_uid,
      provisioned_at = now(),
      locked = true
  WHERE singleton = true;

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, resource_type, resource_id, details
  ) VALUES (
    v_uid,
    'super_admin',
    'super_admin_provisioned',
    'admin_provisioning_state',
    v_uid::text,
    jsonb_build_object('email', lower(v_user.email), 'mfa_aal', 'aal2')
  );

  RETURN jsonb_build_object(
    'provisioned', true,
    'user_id', v_uid,
    'locked', true
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. Domain Integrity Triggers (Products, Seller Orders, Reviews)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_product_publish_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_jwt_role text := coalesce(auth.role(), '');
  v_seller record;
BEGIN
  IF v_jwt_role = 'service_role' OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  SELECT sp.id, sp.user_id, sp.status, sp.verification_status, sp.can_direct_publish, p.account_status
  INTO v_seller
  FROM public.seller_profiles sp
  JOIN public.profiles p ON p.id = sp.user_id
  WHERE sp.id = NEW.seller_id;

  IF v_seller.id IS NULL OR v_seller.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Seller does not own this product.';
  END IF;

  IF v_seller.status <> 'active' OR v_seller.account_status <> 'active' THEN
    RAISE EXCEPTION 'Suspended or inactive sellers cannot create or modify products.';
  END IF;

  IF NEW.status IN ('approved', 'published') THEN
    IF NOT (v_seller.can_direct_publish = true AND v_seller.verification_status = 'verified') THEN
      RAISE EXCEPTION 'Products require administrator approval before publishing.';
    END IF;
    IF NEW.published_at IS NULL THEN
      NEW.published_at := now();
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.approved_by := OLD.approved_by;
    NEW.approved_at := OLD.approved_at;
    NEW.average_rating := OLD.average_rating;
    NEW.review_count := OLD.review_count;
    NEW.purchase_count := OLD.purchase_count;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_product_publish_guard ON public.products;
CREATE TRIGGER trg_enforce_product_publish_guard
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.enforce_product_publish_guard();

CREATE OR REPLACE FUNCTION public.enforce_seller_order_update_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_jwt_role text := coalesce(auth.role(), '');
BEGIN
  IF v_jwt_role = 'service_role' OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  -- Sellers may only update fulfillment metadata, never financial or commission figures.
  IF NEW.order_id <> OLD.order_id
     OR NEW.seller_id <> OLD.seller_id
     OR NEW.suborder_number <> OLD.suborder_number
     OR NEW.subtotal_centavos <> OLD.subtotal_centavos
     OR NEW.shipping_centavos <> OLD.shipping_centavos
     OR NEW.commission_bps <> OLD.commission_bps
     OR NEW.commission_centavos <> OLD.commission_centavos
     OR NEW.seller_net_centavos <> OLD.seller_net_centavos THEN
    RAISE EXCEPTION 'Sellers cannot alter financial or commission fields on suborders.';
  END IF;

  IF OLD.status IN ('pending_payment', 'cancelled', 'refunded') AND NEW.status <> OLD.status THEN
    RAISE EXCEPTION 'Cannot fulfill unpaid, cancelled, or refunded suborders.';
  END IF;

  IF NEW.status NOT IN ('awaiting_fulfillment', 'processing', 'shipped', 'delivered') THEN
    RAISE EXCEPTION 'Invalid seller fulfillment status transition.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_seller_order_update_guard ON public.seller_orders;
CREATE TRIGGER trg_enforce_seller_order_update_guard
  BEFORE UPDATE ON public.seller_orders
  FOR EACH ROW EXECUTE FUNCTION public.enforce_seller_order_update_guard();

CREATE OR REPLACE FUNCTION public.validate_review_eligibility()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_item record;
  v_seller_user uuid;
BEGIN
  SELECT oi.id, oi.product_id, oi.seller_id, o.customer_id, o.payment_status
  INTO v_item
  FROM public.order_items oi
  JOIN public.orders o ON o.id = oi.order_id
  WHERE oi.id = NEW.order_item_id;

  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'Verified purchase item not found.';
  END IF;

  IF v_item.customer_id <> NEW.customer_id THEN
    RAISE EXCEPTION 'Cannot submit review for another customer purchase.';
  END IF;

  IF v_item.payment_status <> 'paid' THEN
    RAISE EXCEPTION 'Only paid orders are eligible for reviews.';
  END IF;

  IF v_item.product_id <> NEW.product_id OR v_item.seller_id <> NEW.seller_id THEN
    RAISE EXCEPTION 'Review product/seller mismatch.';
  END IF;

  SELECT user_id INTO v_seller_user FROM public.seller_profiles WHERE id = NEW.seller_id;
  IF v_seller_user = NEW.customer_id THEN
    RAISE EXCEPTION 'Sellers cannot review their own products.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_review_eligibility ON public.reviews;
CREATE TRIGGER trg_validate_review_eligibility
  BEFORE INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.validate_review_eligibility();

CREATE OR REPLACE FUNCTION public.recompute_product_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_product_id uuid;
BEGIN
  v_product_id := coalesce(NEW.product_id, OLD.product_id);
  UPDATE public.products
  SET average_rating = coalesce(
        (SELECT round(avg(rating)::numeric, 2) FROM public.reviews WHERE product_id = v_product_id AND status = 'published'),
        0.00
      ),
      review_count = (
        SELECT count(*)::integer FROM public.reviews WHERE product_id = v_product_id AND status = 'published'
      )
  WHERE id = v_product_id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_recompute_product_rating ON public.reviews;
CREATE TRIGGER trg_recompute_product_rating
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.recompute_product_rating();

-- -----------------------------------------------------------------------------
-- 4. Enable Row Level Security on Every Table
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'user_roles', 'admin_provisioning_state', 'seller_profiles',
    'seller_payout_accounts', 'seller_applications', 'user_preferences', 'user_sessions',
    'categories', 'subjects', 'academic_levels', 'products', 'product_images',
    'product_files', 'product_previews', 'product_variants', 'product_inventory',
    'inventory_transactions', 'carts', 'cart_items', 'wishlists', 'wishlist_items',
    'shipping_addresses', 'orders', 'seller_orders', 'order_items', 'order_status_history',
    'commission_settings', 'payments', 'payment_events', 'refunds', 'seller_payouts',
    'financial_ledger', 'reviews', 'product_reports', 'seller_reports',
    'learning_collections', 'collection_items', 'learning_journeys', 'journey_items',
    'notifications', 'platform_settings', 'audit_logs', 'moderation_logs',
    'security_events', 'featured_products', 'platform_announcements'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 5. Explicit RLS Policies (SELECT / INSERT / UPDATE / DELETE)
-- -----------------------------------------------------------------------------

-- profiles
CREATE POLICY profiles_select_own_or_admin ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_super_admin());
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());
CREATE POLICY profiles_update_own_or_admin ON public.profiles
  FOR UPDATE USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (
    public.is_super_admin()
    OR (id = auth.uid() AND account_status = (SELECT p.account_status FROM public.profiles p WHERE p.id = profiles.id))
  );
CREATE POLICY profiles_delete_admin_only ON public.profiles
  FOR DELETE USING (public.is_super_admin());

-- user_roles
CREATE POLICY user_roles_select_own_or_admin ON public.user_roles
  FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin());
CREATE POLICY user_roles_insert_admin_only ON public.user_roles
  FOR INSERT WITH CHECK (public.is_super_admin());
CREATE POLICY user_roles_update_admin_only ON public.user_roles
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY user_roles_delete_admin_only ON public.user_roles
  FOR DELETE USING (public.is_super_admin());

-- admin_provisioning_state
CREATE POLICY admin_prov_select_admin ON public.admin_provisioning_state
  FOR SELECT USING (public.is_super_admin());
CREATE POLICY admin_prov_insert_deny ON public.admin_provisioning_state
  FOR INSERT WITH CHECK (false);
CREATE POLICY admin_prov_update_deny ON public.admin_provisioning_state
  FOR UPDATE USING (false) WITH CHECK (false);
CREATE POLICY admin_prov_delete_deny ON public.admin_provisioning_state
  FOR DELETE USING (false);

-- seller_profiles (public storefront fields only; sensitive payout data lives in seller_payout_accounts)
CREATE POLICY seller_profiles_select_public_or_owner_admin ON public.seller_profiles
  FOR SELECT USING (
    (status = 'active' AND verification_status = 'verified')
    OR user_id = auth.uid()
    OR public.is_super_admin()
  );
CREATE POLICY seller_profiles_insert_admin_only ON public.seller_profiles
  FOR INSERT WITH CHECK (public.is_super_admin());
CREATE POLICY seller_profiles_update_owner_or_admin ON public.seller_profiles
  FOR UPDATE USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (
    public.is_super_admin()
    OR (
      user_id = auth.uid()
      AND verification_status = (SELECT sp.verification_status FROM public.seller_profiles sp WHERE sp.id = seller_profiles.id)
      AND can_direct_publish = (SELECT sp.can_direct_publish FROM public.seller_profiles sp WHERE sp.id = seller_profiles.id)
      AND commission_override_bps IS NOT DISTINCT FROM (SELECT sp.commission_override_bps FROM public.seller_profiles sp WHERE sp.id = seller_profiles.id)
      AND status = (SELECT sp.status FROM public.seller_profiles sp WHERE sp.id = seller_profiles.id)
    )
  );
CREATE POLICY seller_profiles_delete_admin_only ON public.seller_profiles
  FOR DELETE USING (public.is_super_admin());

-- seller_payout_accounts (strictly owner seller + admin)
CREATE POLICY seller_payout_accounts_select ON public.seller_payout_accounts
  FOR SELECT USING (seller_id = public.current_seller_profile_id() OR public.is_super_admin());
CREATE POLICY seller_payout_accounts_insert ON public.seller_payout_accounts
  FOR INSERT WITH CHECK (seller_id = public.current_seller_profile_id() OR public.is_super_admin());
CREATE POLICY seller_payout_accounts_update ON public.seller_payout_accounts
  FOR UPDATE USING (seller_id = public.current_seller_profile_id() OR public.is_super_admin())
  WITH CHECK (seller_id = public.current_seller_profile_id() OR public.is_super_admin());
CREATE POLICY seller_payout_accounts_delete ON public.seller_payout_accounts
  FOR DELETE USING (public.is_super_admin());

-- seller_applications
CREATE POLICY seller_apps_select ON public.seller_applications
  FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin());
CREATE POLICY seller_apps_insert ON public.seller_applications
  FOR INSERT WITH CHECK (user_id = auth.uid() AND public.current_user_is_active() AND status = 'pending');
CREATE POLICY seller_apps_update ON public.seller_applications
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY seller_apps_delete ON public.seller_applications
  FOR DELETE USING (public.is_super_admin());

-- user_preferences
CREATE POLICY user_prefs_select ON public.user_preferences
  FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin());
CREATE POLICY user_prefs_insert ON public.user_preferences
  FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY user_prefs_update ON public.user_preferences
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY user_prefs_delete ON public.user_preferences
  FOR DELETE USING (user_id = auth.uid() OR public.is_super_admin());

-- user_sessions
CREATE POLICY user_sessions_select ON public.user_sessions
  FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin());
CREATE POLICY user_sessions_insert ON public.user_sessions
  FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY user_sessions_update ON public.user_sessions
  FOR UPDATE USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_super_admin());
CREATE POLICY user_sessions_delete ON public.user_sessions
  FOR DELETE USING (user_id = auth.uid() OR public.is_super_admin());

-- categories, subjects, academic_levels (public read active, admin write)
CREATE POLICY categories_select ON public.categories
  FOR SELECT USING (is_active = true OR public.is_super_admin());
CREATE POLICY categories_insert ON public.categories
  FOR INSERT WITH CHECK (public.is_super_admin());
CREATE POLICY categories_update ON public.categories
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY categories_delete ON public.categories
  FOR DELETE USING (public.is_super_admin());

CREATE POLICY subjects_select ON public.subjects
  FOR SELECT USING (is_active = true OR public.is_super_admin());
CREATE POLICY subjects_insert ON public.subjects
  FOR INSERT WITH CHECK (public.is_super_admin());
CREATE POLICY subjects_update ON public.subjects
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY subjects_delete ON public.subjects
  FOR DELETE USING (public.is_super_admin());

CREATE POLICY academic_levels_select ON public.academic_levels
  FOR SELECT USING (is_active = true OR public.is_super_admin());
CREATE POLICY academic_levels_insert ON public.academic_levels
  FOR INSERT WITH CHECK (public.is_super_admin());
CREATE POLICY academic_levels_update ON public.academic_levels
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY academic_levels_delete ON public.academic_levels
  FOR DELETE USING (public.is_super_admin());

-- products
CREATE POLICY products_select ON public.products
  FOR SELECT USING (
    (
      status = 'published'
      AND EXISTS (
        SELECT 1 FROM public.seller_profiles sp
        WHERE sp.id = products.seller_id AND sp.status = 'active'
      )
    )
    OR seller_id = public.current_seller_profile_id()
    OR public.is_super_admin()
  );
CREATE POLICY products_insert ON public.products
  FOR INSERT WITH CHECK (
    seller_id = public.current_seller_profile_id() OR public.is_super_admin()
  );
CREATE POLICY products_update ON public.products
  FOR UPDATE USING (
    seller_id = public.current_seller_profile_id() OR public.is_super_admin()
  )
  WITH CHECK (
    seller_id = public.current_seller_profile_id() OR public.is_super_admin()
  );
CREATE POLICY products_delete ON public.products
  FOR DELETE USING (
    (seller_id = public.current_seller_profile_id() AND status IN ('draft', 'rejected', 'archived'))
    OR public.is_super_admin()
  );

-- product_images
CREATE POLICY product_images_select ON public.product_images
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id
        AND (p.status = 'published' OR p.seller_id = public.current_seller_profile_id() OR public.is_super_admin())
    )
  );
CREATE POLICY product_images_insert ON public.product_images
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.seller_id = public.current_seller_profile_id())
    OR public.is_super_admin()
  );
CREATE POLICY product_images_update ON public.product_images
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.seller_id = public.current_seller_profile_id())
    OR public.is_super_admin()
  );
CREATE POLICY product_images_delete ON public.product_images
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.seller_id = public.current_seller_profile_id())
    OR public.is_super_admin()
  );

-- product_files (STRICTLY private: never visible to guests or unpurchased users!)
CREATE POLICY product_files_select ON public.product_files
  FOR SELECT USING (
    seller_id = public.current_seller_profile_id()
    OR public.is_super_admin()
    OR (
      is_active = true
      AND scan_status = 'clean'
      AND EXISTS (
        SELECT 1
        FROM public.order_items oi
        JOIN public.orders o ON o.id = oi.order_id
        WHERE oi.product_id = product_files.product_id
          AND o.customer_id = auth.uid()
          AND o.payment_status = 'paid'
          AND oi.digital_entitlement_active = true
      )
    )
  );
CREATE POLICY product_files_insert ON public.product_files
  FOR INSERT WITH CHECK (seller_id = public.current_seller_profile_id() OR public.is_super_admin());
CREATE POLICY product_files_update ON public.product_files
  FOR UPDATE USING (seller_id = public.current_seller_profile_id() OR public.is_super_admin())
  WITH CHECK (
    public.is_super_admin()
    OR (
      seller_id = public.current_seller_profile_id()
      AND scan_status IN ('pending', 'quarantined')
    )
  );
CREATE POLICY product_files_delete ON public.product_files
  FOR DELETE USING (seller_id = public.current_seller_profile_id() OR public.is_super_admin());

-- product_previews
CREATE POLICY product_previews_select ON public.product_previews
  FOR SELECT USING (
    (
      is_active = true
      AND EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_previews.product_id AND p.status = 'published')
    )
    OR seller_id = public.current_seller_profile_id()
    OR public.is_super_admin()
  );
CREATE POLICY product_previews_insert ON public.product_previews
  FOR INSERT WITH CHECK (seller_id = public.current_seller_profile_id() OR public.is_super_admin());
CREATE POLICY product_previews_update ON public.product_previews
  FOR UPDATE USING (seller_id = public.current_seller_profile_id() OR public.is_super_admin());
CREATE POLICY product_previews_delete ON public.product_previews
  FOR DELETE USING (seller_id = public.current_seller_profile_id() OR public.is_super_admin());

-- product_variants & product_inventory & inventory_transactions
CREATE POLICY product_variants_select ON public.product_variants
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_variants.product_id
        AND (p.status = 'published' OR p.seller_id = public.current_seller_profile_id() OR public.is_super_admin())
    )
  );
CREATE POLICY product_variants_write ON public.product_variants
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.seller_id = public.current_seller_profile_id())
    OR public.is_super_admin()
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.seller_id = public.current_seller_profile_id())
    OR public.is_super_admin()
  );

CREATE POLICY product_inventory_select ON public.product_inventory
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_inventory.product_id
        AND (p.status = 'published' OR p.seller_id = public.current_seller_profile_id() OR public.is_super_admin())
    )
  );
CREATE POLICY product_inventory_insert ON public.product_inventory
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.seller_id = public.current_seller_profile_id())
    OR public.is_super_admin()
  );
CREATE POLICY product_inventory_update ON public.product_inventory
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.seller_id = public.current_seller_profile_id())
    OR public.is_super_admin()
  );
CREATE POLICY product_inventory_delete ON public.product_inventory
  FOR DELETE USING (public.is_super_admin());

CREATE POLICY inventory_transactions_select ON public.inventory_transactions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.seller_id = public.current_seller_profile_id())
    OR public.is_super_admin()
  );
CREATE POLICY inventory_transactions_insert ON public.inventory_transactions
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.seller_id = public.current_seller_profile_id())
    OR public.is_super_admin()
  );
CREATE POLICY inventory_transactions_update_deny ON public.inventory_transactions
  FOR UPDATE USING (false);
CREATE POLICY inventory_transactions_delete_deny ON public.inventory_transactions
  FOR DELETE USING (false);

-- carts, cart_items, wishlists, wishlist_items
CREATE POLICY carts_owner ON public.carts
  FOR ALL USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY cart_items_owner ON public.cart_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  );

CREATE POLICY wishlists_owner ON public.wishlists
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY wishlist_items_owner ON public.wishlist_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = auth.uid())
  );

-- shipping_addresses
CREATE POLICY shipping_addresses_owner ON public.shipping_addresses
  FOR ALL USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (user_id = auth.uid());

-- orders (created via server checkout service using service_role; isolated per customer)
CREATE POLICY orders_select ON public.orders
  FOR SELECT USING (customer_id = auth.uid() OR public.is_super_admin());
CREATE POLICY orders_insert_deny_client ON public.orders
  FOR INSERT WITH CHECK (false);
CREATE POLICY orders_update_admin_only ON public.orders
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY orders_delete_deny ON public.orders
  FOR DELETE USING (false);

-- seller_orders
CREATE POLICY seller_orders_select ON public.seller_orders
  FOR SELECT USING (
    seller_id = public.current_seller_profile_id()
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
    OR public.is_super_admin()
  );
CREATE POLICY seller_orders_insert_deny_client ON public.seller_orders
  FOR INSERT WITH CHECK (false);
CREATE POLICY seller_orders_update_seller_or_admin ON public.seller_orders
  FOR UPDATE USING (seller_id = public.current_seller_profile_id() OR public.is_super_admin())
  WITH CHECK (seller_id = public.current_seller_profile_id() OR public.is_super_admin());
CREATE POLICY seller_orders_delete_deny ON public.seller_orders
  FOR DELETE USING (false);

-- order_items
CREATE POLICY order_items_select ON public.order_items
  FOR SELECT USING (
    seller_id = public.current_seller_profile_id()
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
    OR public.is_super_admin()
  );
CREATE POLICY order_items_insert_deny ON public.order_items FOR INSERT WITH CHECK (false);
CREATE POLICY order_items_update_deny ON public.order_items FOR UPDATE USING (false);
CREATE POLICY order_items_delete_deny ON public.order_items FOR DELETE USING (false);

-- order_status_history
CREATE POLICY order_status_history_select ON public.order_status_history
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.seller_orders so
      WHERE so.id = seller_order_id AND so.seller_id = public.current_seller_profile_id()
    )
    OR public.is_super_admin()
  );
CREATE POLICY order_status_history_insert ON public.order_status_history
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.seller_orders so
      WHERE so.id = seller_order_id AND so.seller_id = public.current_seller_profile_id()
    )
    OR public.is_super_admin()
  );
CREATE POLICY order_status_history_update_deny ON public.order_status_history FOR UPDATE USING (false);
CREATE POLICY order_status_history_delete_deny ON public.order_status_history FOR DELETE USING (false);

-- commission_settings
CREATE POLICY commission_settings_select ON public.commission_settings
  FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY commission_settings_insert_admin ON public.commission_settings
  FOR INSERT WITH CHECK (public.is_super_admin());
CREATE POLICY commission_settings_update_admin ON public.commission_settings
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY commission_settings_delete_deny ON public.commission_settings FOR DELETE USING (false);

-- payments & payment_events
CREATE POLICY payments_select ON public.payments
  FOR SELECT USING (customer_id = auth.uid() OR public.is_super_admin());
CREATE POLICY payments_insert_deny ON public.payments FOR INSERT WITH CHECK (false);
CREATE POLICY payments_update_deny ON public.payments FOR UPDATE USING (false);
CREATE POLICY payments_delete_deny ON public.payments FOR DELETE USING (false);

CREATE POLICY payment_events_select_admin ON public.payment_events
  FOR SELECT USING (public.is_super_admin());
CREATE POLICY payment_events_insert_deny ON public.payment_events FOR INSERT WITH CHECK (false);
CREATE POLICY payment_events_update_deny ON public.payment_events FOR UPDATE USING (false);
CREATE POLICY payment_events_delete_deny ON public.payment_events FOR DELETE USING (false);

-- refunds
CREATE POLICY refunds_select ON public.refunds
  FOR SELECT USING (
    requested_by = auth.uid()
    OR EXISTS (SELECT 1 FROM public.seller_orders so WHERE so.id = seller_order_id AND so.seller_id = public.current_seller_profile_id())
    OR public.is_super_admin()
  );
CREATE POLICY refunds_insert_customer ON public.refunds
  FOR INSERT WITH CHECK (
    requested_by = auth.uid()
    AND status = 'requested'
    AND EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid() AND o.payment_status = 'paid')
  );
CREATE POLICY refunds_update_admin ON public.refunds
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY refunds_delete_deny ON public.refunds FOR DELETE USING (false);

-- seller_payouts
CREATE POLICY seller_payouts_select ON public.seller_payouts
  FOR SELECT USING (seller_id = public.current_seller_profile_id() OR public.is_super_admin());
CREATE POLICY seller_payouts_insert_seller ON public.seller_payouts
  FOR INSERT WITH CHECK (
    seller_id = public.current_seller_profile_id()
    AND requested_by = auth.uid()
    AND status = 'requested'
    AND approved_by IS NULL
  );
CREATE POLICY seller_payouts_update_admin ON public.seller_payouts
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY seller_payouts_delete_deny ON public.seller_payouts FOR DELETE USING (false);

-- financial_ledger (immutable; only admin or owner seller reads)
CREATE POLICY financial_ledger_select ON public.financial_ledger
  FOR SELECT USING (seller_id = public.current_seller_profile_id() OR public.is_super_admin());
CREATE POLICY financial_ledger_insert_deny ON public.financial_ledger FOR INSERT WITH CHECK (false);
CREATE POLICY financial_ledger_update_deny ON public.financial_ledger FOR UPDATE USING (false);
CREATE POLICY financial_ledger_delete_deny ON public.financial_ledger FOR DELETE USING (false);

-- reviews
CREATE POLICY reviews_select ON public.reviews
  FOR SELECT USING (status = 'published' OR customer_id = auth.uid() OR seller_id = public.current_seller_profile_id() OR public.is_super_admin());
CREATE POLICY reviews_insert ON public.reviews
  FOR INSERT WITH CHECK (customer_id = auth.uid());
CREATE POLICY reviews_update ON public.reviews
  FOR UPDATE USING (customer_id = auth.uid() OR seller_id = public.current_seller_profile_id() OR public.is_super_admin())
  WITH CHECK (
    public.is_super_admin()
    OR (customer_id = auth.uid() AND status = (SELECT r.status FROM public.reviews r WHERE r.id = reviews.id))
    OR (
      seller_id = public.current_seller_profile_id()
      AND rating = (SELECT r.rating FROM public.reviews r WHERE r.id = reviews.id)
      AND body = (SELECT r.body FROM public.reviews r WHERE r.id = reviews.id)
    )
  );
CREATE POLICY reviews_delete ON public.reviews
  FOR DELETE USING (customer_id = auth.uid() OR public.is_super_admin());

-- product_reports & seller_reports
CREATE POLICY product_reports_select ON public.product_reports
  FOR SELECT USING (reporter_id = auth.uid() OR public.is_super_admin());
CREATE POLICY product_reports_insert ON public.product_reports
  FOR INSERT WITH CHECK (reporter_id = auth.uid() AND status = 'open');
CREATE POLICY product_reports_update ON public.product_reports
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY product_reports_delete ON public.product_reports
  FOR DELETE USING (public.is_super_admin());

CREATE POLICY seller_reports_select ON public.seller_reports
  FOR SELECT USING (reporter_id = auth.uid() OR public.is_super_admin());
CREATE POLICY seller_reports_insert ON public.seller_reports
  FOR INSERT WITH CHECK (reporter_id = auth.uid() AND status = 'open');
CREATE POLICY seller_reports_update ON public.seller_reports
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY seller_reports_delete ON public.seller_reports
  FOR DELETE USING (public.is_super_admin());

-- learning_collections & collection_items
CREATE POLICY learning_collections_select ON public.learning_collections
  FOR SELECT USING (visibility = 'public' OR user_id = auth.uid() OR public.is_super_admin());
CREATE POLICY learning_collections_insert ON public.learning_collections
  FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY learning_collections_update ON public.learning_collections
  FOR UPDATE USING (user_id = auth.uid() OR public.is_super_admin())
  WITH CHECK (
    public.is_super_admin()
    OR (user_id = auth.uid() AND is_featured = (SELECT lc.is_featured FROM public.learning_collections lc WHERE lc.id = learning_collections.id))
  );
CREATE POLICY learning_collections_delete ON public.learning_collections
  FOR DELETE USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY collection_items_select ON public.collection_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.learning_collections lc
      WHERE lc.id = collection_id AND (lc.visibility = 'public' OR lc.user_id = auth.uid() OR public.is_super_admin())
    )
  );
CREATE POLICY collection_items_write ON public.collection_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.learning_collections lc WHERE lc.id = collection_id AND lc.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.learning_collections lc WHERE lc.id = collection_id AND lc.user_id = auth.uid())
  );

-- learning_journeys & journey_items
CREATE POLICY learning_journeys_select ON public.learning_journeys
  FOR SELECT USING (visibility = 'public' OR user_id = auth.uid() OR public.is_super_admin());
CREATE POLICY learning_journeys_insert ON public.learning_journeys
  FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY learning_journeys_update ON public.learning_journeys
  FOR UPDATE USING (user_id = auth.uid() OR public.is_super_admin());
CREATE POLICY learning_journeys_delete ON public.learning_journeys
  FOR DELETE USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY journey_items_select ON public.journey_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.learning_journeys lj
      WHERE lj.id = journey_id AND (lj.visibility = 'public' OR lj.user_id = auth.uid() OR public.is_super_admin())
    )
  );
CREATE POLICY journey_items_write ON public.journey_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.learning_journeys lj WHERE lj.id = journey_id AND lj.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.learning_journeys lj WHERE lj.id = journey_id AND lj.user_id = auth.uid())
  );

-- notifications
CREATE POLICY notifications_select ON public.notifications
  FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin());
CREATE POLICY notifications_insert_admin ON public.notifications
  FOR INSERT WITH CHECK (public.is_super_admin());
CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY notifications_delete_own ON public.notifications
  FOR DELETE USING (user_id = auth.uid() OR public.is_super_admin());

-- platform_settings, audit_logs, moderation_logs, security_events, featured_products, platform_announcements
CREATE POLICY platform_settings_select ON public.platform_settings
  FOR SELECT USING (is_public = true OR public.is_super_admin());
CREATE POLICY platform_settings_write ON public.platform_settings
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY audit_logs_select ON public.audit_logs
  FOR SELECT USING (public.is_super_admin());
CREATE POLICY audit_logs_insert_deny ON public.audit_logs FOR INSERT WITH CHECK (false);
CREATE POLICY audit_logs_update_deny ON public.audit_logs FOR UPDATE USING (false);
CREATE POLICY audit_logs_delete_deny ON public.audit_logs FOR DELETE USING (false);

CREATE POLICY moderation_logs_select ON public.moderation_logs
  FOR SELECT USING (public.is_super_admin());
CREATE POLICY moderation_logs_insert_admin ON public.moderation_logs
  FOR INSERT WITH CHECK (public.is_super_admin());
CREATE POLICY moderation_logs_update_deny ON public.moderation_logs FOR UPDATE USING (false);
CREATE POLICY moderation_logs_delete_deny ON public.moderation_logs FOR DELETE USING (false);

CREATE POLICY security_events_select ON public.security_events
  FOR SELECT USING (public.is_super_admin());
CREATE POLICY security_events_insert_deny ON public.security_events FOR INSERT WITH CHECK (false);
CREATE POLICY security_events_update_admin ON public.security_events
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY security_events_delete_deny ON public.security_events FOR DELETE USING (false);

CREATE POLICY featured_products_select ON public.featured_products
  FOR SELECT USING (is_active = true OR public.is_super_admin());
CREATE POLICY featured_products_write ON public.featured_products
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY platform_announcements_select ON public.platform_announcements
  FOR SELECT USING (is_active = true OR public.is_super_admin());
CREATE POLICY platform_announcements_write ON public.platform_announcements
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
