import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AcademicLevel,
  Category,
  Product,
  ProductPreview,
  SellerProfile,
  Subject,
} from "@/types/database";

export interface CatalogFilters {
  q?: string;
  category?: string;
  subject?: string;
  level?: string;
  type?: "digital" | "physical" | "hybrid";
  minPricePesos?: number;
  maxPricePesos?: number;
  minRating?: number;
  sellerSlug?: string;
  sort?: "newest" | "popular" | "rating" | "price_asc" | "price_desc";
  page?: number;
  pageSize?: number;
}

export async function getTaxonomies(): Promise<{
  categories: Category[];
  subjects: Subject[];
  academicLevels: AcademicLevel[];
}> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { categories: [], subjects: [], academicLevels: [] };
  }

  const [{ data: categories }, { data: subjects }, { data: academicLevels }] =
    await Promise.all([
      supabase
        .from("categories")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("subjects")
        .select("*")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("academic_levels")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
    ]);

  return {
    categories: (categories ?? []) as Category[],
    subjects: (subjects ?? []) as Subject[],
    academicLevels: (academicLevels ?? []) as AcademicLevel[],
  };
}

export async function searchPublishedProducts(filters: CatalogFilters = {}): Promise<{
  products: Product[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, filters.pageSize ?? 12));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  if (!supabase) {
    return { products: [], total: 0, page, pageSize };
  }

  let query = supabase
    .from("products")
    .select(
      `
      *,
      seller:seller_profiles!inner(id, slug, studio_name, verification_status, logo_url, status),
      category:categories(id, name, slug),
      subject:subjects(id, name, slug),
      academic_level:academic_levels(id, name, slug),
      images:product_images(id, storage_path, public_url, alt_text, sort_order, is_primary),
      inventory:product_inventory(id, stock_quantity, reserved_quantity, shipping_fee_centavos, requires_shipping)
      `,
      { count: "exact" },
    )
    .eq("status", "published")
    .eq("seller.status", "active");

  if (filters.q && filters.q.trim().length > 0) {
    const safeQ = filters.q.trim().replace(/[%_,()]/g, " ");
    query = query.or(
      `title.ilike.%${safeQ}%,short_summary.ilike.%${safeQ}%,description.ilike.%${safeQ}%`,
    );
  }

  if (filters.category) {
    const { data: cat } = await supabase
      .from("categories")
      .select("id")
      .eq("slug", filters.category)
      .maybeSingle();
    if (cat?.id) query = query.eq("category_id", cat.id);
    else return { products: [], total: 0, page, pageSize };
  }

  if (filters.subject) {
    const { data: subj } = await supabase
      .from("subjects")
      .select("id")
      .eq("slug", filters.subject)
      .maybeSingle();
    if (subj?.id) query = query.eq("subject_id", subj.id);
    else return { products: [], total: 0, page, pageSize };
  }

  if (filters.level) {
    const { data: lvl } = await supabase
      .from("academic_levels")
      .select("id")
      .eq("slug", filters.level)
      .maybeSingle();
    if (lvl?.id) query = query.eq("academic_level_id", lvl.id);
    else return { products: [], total: 0, page, pageSize };
  }

  if (filters.sellerSlug) {
    query = query.eq("seller.slug", filters.sellerSlug);
  }

  if (filters.type) {
    query = query.eq("product_type", filters.type);
  }

  if (typeof filters.minPricePesos === "number" && filters.minPricePesos >= 0) {
    query = query.gte(
      "price_centavos",
      Math.round(filters.minPricePesos * 100),
    );
  }

  if (typeof filters.maxPricePesos === "number" && filters.maxPricePesos >= 0) {
    query = query.lte(
      "price_centavos",
      Math.round(filters.maxPricePesos * 100),
    );
  }

  if (typeof filters.minRating === "number" && filters.minRating > 0) {
    query = query.gte("average_rating", filters.minRating);
  }

  switch (filters.sort) {
    case "popular":
      query = query.order("purchase_count", { ascending: false });
      break;
    case "rating":
      query = query.order("average_rating", { ascending: false });
      break;
    case "price_asc":
      query = query.order("price_centavos", { ascending: true });
      break;
    case "price_desc":
      query = query.order("price_centavos", { ascending: false });
      break;
    case "newest":
    default:
      query = query.order("published_at", { ascending: false, nullsFirst: false });
      break;
  }

  const { data, count } = await query.range(from, to);

  return {
    products: (data ?? []) as Product[],
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function getPublishedProductBySlug(slug: string): Promise<{
  product: Product | null;
  previews: ProductPreview[];
  reviews: Array<{
    id: string;
    rating: number;
    title: string;
    body: string;
    seller_reply: string | null;
    created_at: string;
  }>;
}> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { product: null, previews: [], reviews: [] };
  }

  const { data: product } = await supabase
    .from("products")
    .select(
      `
      *,
      seller:seller_profiles!inner(id, slug, studio_name, tagline, verification_status, logo_url, status),
      category:categories(id, name, slug),
      subject:subjects(id, name, slug),
      academic_level:academic_levels(id, name, slug),
      images:product_images(id, storage_path, public_url, alt_text, sort_order, is_primary),
      inventory:product_inventory(id, stock_quantity, reserved_quantity, shipping_fee_centavos, requires_shipping)
      `,
    )
    .eq("slug", slug)
    .eq("status", "published")
    .eq("seller.status", "active")
    .maybeSingle();

  if (!product) {
    return { product: null, previews: [], reviews: [] };
  }

  const [{ data: previews }, { data: reviews }] = await Promise.all([
    supabase
      .from("product_previews")
      .select("*")
      .eq("product_id", product.id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("reviews")
      .select("id, rating, title, body, seller_reply, created_at")
      .eq("product_id", product.id)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return {
    product: product as Product,
    previews: (previews ?? []) as ProductPreview[],
    reviews: (reviews ?? []) as Array<{
      id: string;
      rating: number;
      title: string;
      body: string;
      seller_reply: string | null;
      created_at: string;
    }>,
  };
}

export async function getPublicLearningStudios(): Promise<SellerProfile[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("seller_profiles")
    .select(
      "id, user_id, slug, studio_name, tagline, bio, logo_url, banner_url, specializations, store_policies, social_links, verification_status, can_direct_publish, commission_override_bps, status, created_at, updated_at",
    )
    .eq("status", "active")
    .eq("verification_status", "verified")
    .order("created_at", { ascending: false })
    .limit(24);

  return (data ?? []) as SellerProfile[];
}

export async function getLearningStudioBySlug(slug: string): Promise<{
  studio: SellerProfile | null;
  products: Product[];
}> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { studio: null, products: [] };

  const { data: studio } = await supabase
    .from("seller_profiles")
    .select(
      "id, user_id, slug, studio_name, tagline, bio, logo_url, banner_url, specializations, store_policies, social_links, verification_status, can_direct_publish, commission_override_bps, status, created_at, updated_at",
    )
    .eq("slug", slug)
    .eq("status", "active")
    .eq("verification_status", "verified")
    .maybeSingle();

  if (!studio) return { studio: null, products: [] };

  const { products } = await searchPublishedProducts({
    sellerSlug: slug,
    pageSize: 24,
  });

  return { studio: studio as SellerProfile, products };
}
