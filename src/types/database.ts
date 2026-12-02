export type UserRole = "customer" | "seller" | "super_admin";
export type AccountStatus = "active" | "suspended" | "deletion_requested" | "deleted";
export type ProductType = "digital" | "physical" | "hybrid";
export type ProductStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "published"
  | "rejected"
  | "suspended"
  | "archived";

export type PreviewType =
  | "pdf_sample"
  | "image"
  | "slides"
  | "video"
  | "text_excerpt"
  | "worksheet_sample";

export type ScanStatus = "pending" | "quarantined" | "clean" | "infected" | "failed";

export type OrderStatus =
  | "pending_payment"
  | "payment_processing"
  | "paid"
  | "partially_fulfilled"
  | "completed"
  | "cancelled"
  | "refunded"
  | "disputed";

export type SellerOrderStatus =
  | "pending_payment"
  | "awaiting_fulfillment"
  | "processing"
  | "shipped"
  | "delivered"
  | "completed"
  | "cancelled"
  | "refunded"
  | "disputed";

export type PaymentProviderName = "xendit" | "paymongo" | "sandbox_manual";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  account_status: AccountStatus;
  suspension_reason: string | null;
  suspended_at: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SellerProfile {
  id: string;
  user_id: string;
  slug: string;
  studio_name: string;
  tagline: string;
  bio: string;
  logo_url: string | null;
  banner_url: string | null;
  specializations: string[];
  store_policies: string;
  social_links: Record<string, string>;
  verification_status: "unverified" | "pending" | "verified" | "rejected" | "suspended";
  can_direct_publish: boolean;
  commission_override_bps: number | null;
  status: "active" | "suspended";
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon_name: string;
  sort_order: number;
  is_active: boolean;
}

export interface Subject {
  id: string;
  name: string;
  slug: string;
  category_id: string | null;
  description: string;
  is_active: boolean;
}

export interface AcademicLevel {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  description: string;
  is_active: boolean;
}

export interface Product {
  id: string;
  seller_id: string;
  category_id: string | null;
  subject_id: string | null;
  academic_level_id: string | null;
  title: string;
  slug: string;
  short_summary: string;
  description: string;
  learning_objectives: string[];
  tags: string[];
  product_type: ProductType;
  status: ProductStatus;
  price_centavos: number;
  compare_at_centavos: number | null;
  currency: string;
  has_preview: boolean;
  moderation_notes: string | null;
  published_at: string | null;
  average_rating: number;
  review_count: number;
  purchase_count: number;
  view_count: number;
  created_at: string;
  updated_at: string;
  seller?: Pick<SellerProfile, "id" | "slug" | "studio_name" | "verification_status" | "logo_url">;
  category?: Pick<Category, "id" | "name" | "slug"> | null;
  subject?: Pick<Subject, "id" | "name" | "slug"> | null;
  academic_level?: Pick<AcademicLevel, "id" | "name" | "slug"> | null;
  images?: ProductImage[];
  inventory?: ProductInventory[];
}

export interface ProductImage {
  id: string;
  product_id: string;
  storage_path: string;
  public_url: string;
  alt_text: string;
  sort_order: number;
  is_primary: boolean;
}

export interface ProductPreview {
  id: string;
  product_id: string;
  seller_id: string;
  preview_type: PreviewType;
  title: string;
  description: string;
  storage_path: string | null;
  public_url: string | null;
  text_content: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface ProductInventory {
  id: string;
  product_id: string;
  variant_id: string | null;
  stock_quantity: number;
  reserved_quantity: number;
  low_stock_threshold: number;
  shipping_weight_grams: number;
  shipping_fee_centavos: number;
  requires_shipping: boolean;
}

export interface AuthContext {
  userId: string;
  email: string;
  emailConfirmed: boolean;
  aal: "aal1" | "aal2";
  profile: Profile;
  roles: UserRole[];
  sellerProfile: SellerProfile | null;
  isCustomer: boolean;
  isSeller: boolean;
  isSuperAdmin: boolean;
}
