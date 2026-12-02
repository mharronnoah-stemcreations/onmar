import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockGetAuthContext = vi.fn();
const mockRequireApiAuth = vi.fn();
const mockRequireApiSuperAdmin = vi.fn();

vi.mock("@/lib/auth/session", () => ({
  getAuthContext: () => mockGetAuthContext(),
  requireApiAuth: () => mockRequireApiAuth(),
  requireApiSuperAdmin: () => mockRequireApiSuperAdmin(),
}));

const mockAdminChain = {
  from: vi.fn(),
  storage: {
    from: vi.fn(),
  },
};

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => mockAdminChain,
}));

const mockServerClient = {
  from: vi.fn(),
  rpc: vi.fn(),
};

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => mockServerClient,
}));

import { POST as bootstrapPost } from "@/app/api/admin/bootstrap/route";
import { POST as adminActionsPost } from "@/app/api/admin/actions/route";
import { GET as downloadGet } from "@/app/api/downloads/[orderItemId]/route";
import { POST as productsPost } from "@/app/api/seller/products/route";
import { PATCH as productPatch } from "@/app/api/seller/products/[id]/route";
import { POST as checkoutPost } from "@/app/api/checkout/route";

describe("Authorization & Attack Scenario Controls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAdminChain.from.mockReturnValue({
      insert: async () => ({ error: null }),
    });
  });

  it("blocks ordinary users from self-provisioning super_admin privileges", async () => {
    mockGetAuthContext.mockResolvedValue({
      userId: "user-regular-1",
      email: "student@example.com",
      emailConfirmed: true,
      aal: "aal2",
      roles: ["customer"],
    });

    const req = new NextRequest("http://localhost/api/admin/bootstrap", {
      method: "POST",
      body: JSON.stringify({}),
    });
    const res = await bootstrapPost(req);
    expect(res.status).toBe(403);
  });

  it("blocks super_admin email without MFA (aal1) from completing admin bootstrap", async () => {
    mockGetAuthContext.mockResolvedValue({
      userId: "owner-1",
      email: "mharronnoah@gmail.com",
      emailConfirmed: true,
      aal: "aal1",
      roles: ["customer"],
    });

    const req = new NextRequest("http://localhost/api/admin/bootstrap", {
      method: "POST",
      body: JSON.stringify({}),
    });
    const res = await bootstrapPost(req);
    expect(res.status).toBe(403);
  });

  it("rejects unauthorized callers on administrative API endpoints", async () => {
    mockRequireApiSuperAdmin.mockResolvedValue({
      ok: false,
      status: 403,
      error: "Super administrator role required.",
    });

    const req = new NextRequest("http://localhost/api/admin/actions", {
      method: "POST",
      body: JSON.stringify({ action: "update_commission" }),
    });
    const res = await adminActionsPost(req);
    expect(res.status).toBe(403);
  });

  it("blocks customer from downloading another customer's order item (IDOR)", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      ctx: { userId: "customer-attacker", email: "a@test.com", roles: ["customer"] },
    });

    mockAdminChain.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              id: "item-1",
              product_id: "prod-1",
              digital_entitlement_active: true,
              download_count: 0,
              order: {
                id: "ord-1",
                customer_id: "customer-victim",
                payment_status: "paid",
              },
            },
          }),
        }),
      }),
      insert: async () => ({ error: null }),
    });

    const req = new NextRequest("http://localhost/api/downloads/item-1");
    const res = await downloadGet(req, {
      params: Promise.resolve({ orderItemId: "item-1" }),
    });
    expect(res.status).toBe(403);
  });

  it("blocks customer from downloading unpaid digital products", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      ctx: { userId: "customer-1", email: "c@test.com", roles: ["customer"] },
    });

    mockAdminChain.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              id: "item-1",
              product_id: "prod-1",
              digital_entitlement_active: false,
              download_count: 0,
              order: {
                id: "ord-1",
                customer_id: "customer-1",
                payment_status: "pending",
              },
            },
          }),
        }),
      }),
    });

    const req = new NextRequest("http://localhost/api/downloads/item-1");
    const res = await downloadGet(req, {
      params: Promise.resolve({ orderItemId: "item-1" }),
    });
    expect(res.status).toBe(403);
  });

  it("blocks non-trusted or suspended seller from direct-publishing a product", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      ctx: {
        userId: "seller-user-1",
        isSeller: true,
        sellerProfile: {
          id: "seller-1",
          can_direct_publish: false,
          verification_status: "verified",
          status: "active",
        },
      },
    });

    const req = new NextRequest("http://localhost/api/seller/products", {
      method: "POST",
      body: JSON.stringify({
        title: "Unauthorized Self-Published Guide",
        slug: "unauthorized-guide",
        shortSummary: "Short summary text here",
        description: "Full description exceeding twenty characters cleanly.",
        productType: "digital",
        pricePesos: 150,
        action: "publish_direct",
      }),
    });

    const res = await productsPost(req);
    expect(res.status).toBe(403);
  });

  it("rejects unauthenticated checkout requests with 401", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: false,
      status: 401,
      error: "Authentication required.",
    });

    const req = new NextRequest("http://localhost/api/checkout", {
      method: "POST",
      body: JSON.stringify({ idempotencyKey: "123456789012" }),
    });
    const res = await checkoutPost(req);
    expect(res.status).toBe(401);
  });

  it("blocks seller from modifying another seller's product (cross-vendor IDOR)", async () => {
    mockRequireApiAuth.mockResolvedValue({
      ok: true,
      ctx: {
        userId: "seller-attacker-user",
        isSeller: true,
        sellerProfile: {
          id: "seller-attacker",
          can_direct_publish: false,
          verification_status: "verified",
          status: "active",
        },
      },
    });

    mockServerClient.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              id: "prod-victim",
              seller_id: "seller-victim",
              status: "published",
            },
          }),
        }),
      }),
    });

    const req = new NextRequest("http://localhost/api/seller/products/prod-victim", {
      method: "PATCH",
      body: JSON.stringify({ archiveOnly: true }),
    });
    const res = await productPatch(req, {
      params: Promise.resolve({ id: "prod-victim" }),
    });
    expect(res.status).toBe(404);
  });
});
