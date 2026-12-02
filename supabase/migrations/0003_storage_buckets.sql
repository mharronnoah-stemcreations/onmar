-- =============================================================================
-- Migration 0003: Supabase Storage Buckets & Strict Access Policies
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'public-assets',
    'public-assets',
    true,
    5242880, -- 5 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'product-previews',
    'product-previews',
    true,
    15728640, -- 15 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'video/mp4']
  ),
  (
    'paid-product-files',
    'paid-product-files',
    false, -- STRICTLY PRIVATE: Only signed URLs issued after server purchase verification
    104857600, -- 100 MB
    ARRAY[
      'application/pdf',
      'application/zip',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/csv',
      'image/png',
      'image/jpeg'
    ]
  ),
  (
    'quarantine-uploads',
    'quarantine-uploads',
    false, -- STRICTLY PRIVATE: Staging bucket prior to malware/signature release
    104857600,
    NULL
  )
ON CONFLICT (id) DO NOTHING;

-- Public read only for public-assets and product-previews
CREATE POLICY "Public assets are readable by everyone"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('public-assets', 'product-previews'));

-- Sellers can only upload into their own seller_id folder prefix in public-assets and product-previews
CREATE POLICY "Verified sellers upload own public assets and previews"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id IN ('public-assets', 'product-previews')
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = public.current_seller_profile_id()::text
  );

CREATE POLICY "Sellers update or delete own public assets and previews"
  ON storage.objects FOR DELETE
  USING (
    bucket_id IN ('public-assets', 'product-previews')
    AND (
      (storage.foldername(name))[1] = public.current_seller_profile_id()::text
      OR public.is_super_admin()
    )
  );

-- Paid digital files & quarantine uploads:
-- NO direct SELECT or INSERT from browser clients.
-- Server routes validate magic bytes, scan status, and purchase entitlements via service_role.
CREATE POLICY "Deny direct client reads on paid-product-files"
  ON storage.objects FOR SELECT
  USING (
    bucket_id IN ('paid-product-files', 'quarantine-uploads')
    AND public.is_super_admin()
  );
