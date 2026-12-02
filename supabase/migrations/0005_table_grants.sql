-- =============================================================================
-- Migration 0005: Least-Privilege Schema, Table & Function Grants
-- Fixes PostgreSQL 42501 permission denied errors when anon / authenticated
-- roles query RLS-protected tables created via SQL Editor.
-- =============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Service role full access for trusted server operations
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- Anonymous (public) read-only access ONLY to non-sensitive public catalog/storefront tables
-- (RLS still filters rows to published products, verified active studios, public collections, etc.)
GRANT SELECT ON
  public.categories,
  public.subjects,
  public.academic_levels,
  public.seller_profiles,
  public.products,
  public.product_images,
  public.product_previews,
  public.product_variants,
  public.product_inventory,
  public.reviews,
  public.learning_collections,
  public.collection_items,
  public.learning_journeys,
  public.journey_items,
  public.platform_settings,
  public.featured_products,
  public.platform_announcements
TO anon;

-- Authenticated user privileges (every row still strictly enforced by RLS + triggers)
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT SELECT ON public.admin_provisioning_state TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.seller_profiles,
  public.seller_payout_accounts,
  public.seller_applications,
  public.user_preferences,
  public.user_sessions,
  public.categories,
  public.subjects,
  public.academic_levels,
  public.products,
  public.product_images,
  public.product_files,
  public.product_previews,
  public.product_variants,
  public.product_inventory,
  public.carts,
  public.cart_items,
  public.wishlists,
  public.wishlist_items,
  public.shipping_addresses,
  public.reviews,
  public.product_reports,
  public.seller_reports,
  public.learning_collections,
  public.collection_items,
  public.learning_journeys,
  public.journey_items,
  public.notifications,
  public.platform_settings,
  public.featured_products,
  public.platform_announcements
TO authenticated;

GRANT SELECT, INSERT ON public.inventory_transactions, public.moderation_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON
  public.orders,
  public.seller_orders,
  public.order_items,
  public.order_status_history,
  public.commission_settings,
  public.refunds,
  public.seller_payouts
TO authenticated;

-- Append-only / server-settled tables: read-only (with RLS filtering) for authenticated
GRANT SELECT ON
  public.payments,
  public.payment_events,
  public.financial_ledger,
  public.audit_logs
TO authenticated;

GRANT SELECT, UPDATE ON public.security_events TO authenticated;

-- Function execution grants
GRANT EXECUTE ON FUNCTION
  public.current_user_is_active(),
  public.has_role(text),
  public.is_super_admin(),
  public.current_seller_profile_id()
TO anon, authenticated;

REVOKE ALL ON FUNCTION public.bootstrap_super_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bootstrap_super_admin() TO authenticated;
