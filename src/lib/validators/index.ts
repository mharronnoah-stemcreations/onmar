import { z } from "zod";

export const strongPasswordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters long.")
  .max(128, "Password must be at most 128 characters.")
  .regex(/[A-Z]/, "Password must include at least one uppercase letter.")
  .regex(/[a-z]/, "Password must include at least one lowercase letter.")
  .regex(/[0-9]/, "Password must include at least one number.")
  .regex(/[^A-Za-z0-9]/, "Password must include at least one symbol.");

export const safeUrlSchema = z
  .string()
  .url("Enter a valid URL.")
  .refine(
    (val) => val.startsWith("https://") || val.startsWith("http://"),
    "Only HTTP/HTTPS URLs are permitted.",
  );

export const slugSchema = z
  .string()
  .min(3, "Slug must be at least 3 characters.")
  .max(80, "Slug must be at most 80 characters.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug may contain only lowercase letters, numbers, and hyphens.",
  );

export const customerRegisterSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: strongPasswordSchema,
  acceptedTerms: z.literal(true, {
    error: "You must accept the Terms and Privacy Policy.",
  }),
});

export const sellerRegisterSchema = customerRegisterSchema.extend({
  intendedStoreName: z.string().trim().min(3).max(100),
  intendedSlug: slugSchema,
  categories: z.array(z.string().trim().min(1)).min(1, "Select at least one category."),
  storeDescription: z.string().trim().min(20).max(1500),
  educationalBackground: z.string().trim().max(1000).optional().default(""),
});

export const sellerApplicationSchema = z.object({
  intendedStoreName: z.string().trim().min(3).max(100),
  intendedSlug: slugSchema,
  categories: z.array(z.string().trim().min(1)).min(1),
  description: z.string().trim().min(20).max(1500),
  educationalBackground: z.string().trim().max(1000).optional().default(""),
  sampleLinks: z.array(safeUrlSchema).max(5).optional().default([]),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const productFormSchema = z.object({
  title: z.string().trim().min(4).max(160),
  slug: slugSchema,
  shortSummary: z.string().trim().min(10).max(280),
  description: z.string().trim().min(20).max(10000),
  categoryId: z.string().uuid().nullable().optional(),
  subjectId: z.string().uuid().nullable().optional(),
  academicLevelId: z.string().uuid().nullable().optional(),
  productType: z.enum(["digital", "physical", "hybrid"]),
  pricePesos: z.number().min(0).max(1_000_000),
  compareAtPesos: z.number().min(0).max(1_000_000).nullable().optional(),
  learningObjectives: z.array(z.string().trim().min(2).max(200)).max(12).default([]),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  stockQuantity: z.number().int().min(0).max(100_000).default(0),
  shippingFeePesos: z.number().min(0).max(100_000).default(0),
  requiresShipping: z.boolean().default(false),
  action: z.enum(["save_draft", "submit_review", "publish_direct"]).default("save_draft"),
});

export const productPreviewSchema = z.object({
  productId: z.string().uuid(),
  previewType: z.enum([
    "pdf_sample",
    "image",
    "slides",
    "video",
    "text_excerpt",
    "worksheet_sample",
  ]),
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().max(500).default(""),
  publicUrl: safeUrlSchema.nullable().optional(),
  textContent: z.string().trim().max(5000).nullable().optional(),
});

export const cartMutationSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().nullable().optional(),
  quantity: z.number().int().min(1).max(99).default(1),
});

export const shippingAddressSchema = z.object({
  recipientName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(25),
  addressLine1: z.string().trim().min(4).max(200),
  addressLine2: z.string().trim().max(200).optional().default(""),
  barangay: z.string().trim().max(100).optional().default(""),
  city: z.string().trim().min(2).max(100),
  province: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(12),
  isDefault: z.boolean().optional().default(true),
});

export const checkoutRequestSchema = z.object({
  shippingAddressId: z.string().uuid().nullable().optional(),
  idempotencyKey: z.string().trim().min(12).max(100),
});

export const reviewSchema = z.object({
  productId: z.string().uuid(),
  orderItemId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(140),
  body: z.string().trim().min(10).max(3000),
});

export const learningCollectionSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional().default(""),
  visibility: z.enum(["private", "public"]).default("private"),
});

export const learningJourneySchema = z.object({
  title: z.string().trim().min(2).max(120),
  goalDescription: z.string().trim().max(1500).optional().default(""),
  targetLevel: z.string().trim().max(100).optional().default(""),
  visibility: z.enum(["private", "public"]).default("private"),
});

export const reportSchema = z.object({
  targetType: z.enum(["product", "seller"]),
  targetId: z.string().uuid(),
  reasonCategory: z.string().trim().min(3).max(80),
  details: z.string().trim().min(15).max(2000),
});

export const payoutAccountSchema = z.object({
  payoutMethod: z.enum(["bank_transfer", "gcash", "maya", "xendit_subaccount"]),
  accountHolderName: z.string().trim().min(2).max(120),
  institutionName: z.string().trim().min(2).max(120),
  maskedAccountNumber: z.string().trim().min(4).max(40),
});

export const payoutRequestSchema = z.object({
  amountPesos: z.number().positive().max(10_000_000),
  referenceNote: z.string().trim().max(300).optional().default(""),
});

export const commissionUpdateSchema = z.object({
  defaultCommissionBps: z.number().int().min(0).max(5000),
  minPayoutPesos: z.number().min(0).max(100_000),
  notes: z.string().trim().min(3).max(400),
});

export const sellerFulfillmentUpdateSchema = z.object({
  sellerOrderId: z.string().uuid(),
  status: z.enum(["awaiting_fulfillment", "processing", "shipped", "delivered"]),
  carrierName: z.string().trim().max(100).optional().default(""),
  trackingNumber: z.string().trim().max(120).optional().default(""),
  fulfillmentNotes: z.string().trim().max(500).optional().default(""),
});
