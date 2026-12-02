import { describe, expect, it } from "vitest";
import {
  calculateSellerOrderSplit,
  computeSellerFinancialSummary,
} from "@/lib/payments/ledger";
import { rankProductsForLearner } from "@/lib/discovery/recommender";
import {
  checkoutRequestSchema,
  safeUrlSchema,
  strongPasswordSchema,
} from "@/lib/validators";
import type { Product } from "@/types/database";

describe("Multi-Vendor Commission & Financial Ledger Math", () => {
  it("computes exact centavo commission and seller net earnings", () => {
    const split = calculateSellerOrderSplit({
      subtotalCentavos: 99900, // PHP 999.00
      shippingCentavos: 8500, // PHP 85.00
      commissionBps: 1000, // 10%
    });

    expect(split.commissionCentavos).toBe(9990);
    expect(split.sellerNetCentavos).toBe(99900 + 8500 - 9990);
    expect(split.commissionCentavos + split.sellerNetCentavos).toBe(
      split.grossTotalCentavos,
    );
  });

  it("computes seller available balance accurately across sales, refunds, and payouts", () => {
    const summary = computeSellerFinancialSummary(
      [
        { entry_type: "gross_sale", amount_centavos: 100000, direction: "credit" },
        { entry_type: "platform_commission", amount_centavos: 10000, direction: "debit" },
        { entry_type: "seller_earning", amount_centavos: 90000, direction: "credit" },
        { entry_type: "refund_debit", amount_centavos: 15000, direction: "debit" },
      ],
      [
        { amount_centavos: 25000, status: "completed" },
        { amount_centavos: 10000, status: "requested" },
      ],
    );

    expect(summary.grossSalesCentavos).toBe(100000);
    expect(summary.platformCommissionsCentavos).toBe(10000);
    expect(summary.refundDebitsCentavos).toBe(15000);
    expect(summary.netEarningsCentavos).toBe(75000);
    expect(summary.completedPayoutsCentavos).toBe(25000);
    expect(summary.pendingPayoutsCentavos).toBe(10000);
    expect(summary.availableBalanceCentavos).toBe(40000);
  });
});

describe("Rule-Based Learning Discovery Engine", () => {
  const sampleProducts: Product[] = [
    {
      id: "p1",
      seller_id: "s1",
      category_id: null,
      subject_id: "sub1",
      academic_level_id: "lvl1",
      title: "Python Programming Workbook",
      slug: "python-workbook",
      short_summary: "Applied Python coding exercises",
      description: "Learn Python loops and data structures.",
      learning_objectives: ["Master Python functions"],
      tags: ["python", "coding"],
      product_type: "digital",
      status: "published",
      price_centavos: 29900,
      compare_at_centavos: null,
      currency: "PHP",
      has_preview: true,
      moderation_notes: null,
      published_at: "2026-01-01T00:00:00Z",
      average_rating: 4.8,
      review_count: 10,
      purchase_count: 25,
      view_count: 100,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      subject: { id: "sub1", name: "Computer Science & Python", slug: "computer-science-python" },
      academic_level: { id: "lvl1", name: "Senior High School", slug: "senior-high" },
    },
    {
      id: "p2",
      seller_id: "s2",
      category_id: null,
      subject_id: "sub2",
      academic_level_id: "lvl2",
      title: "Elementary Phonics Flashcards",
      slug: "phonics-flashcards",
      short_summary: "Printable phonics deck",
      description: "Reading drill cards.",
      learning_objectives: ["Read CVC words"],
      tags: ["reading"],
      product_type: "digital",
      status: "published",
      price_centavos: 9900,
      compare_at_centavos: null,
      currency: "PHP",
      has_preview: false,
      moderation_notes: null,
      published_at: "2026-01-01T00:00:00Z",
      average_rating: 3.5,
      review_count: 2,
      purchase_count: 2,
      view_count: 20,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      subject: { id: "sub2", name: "Languages & Literature", slug: "languages-literature" },
      academic_level: { id: "lvl2", name: "Elementary", slug: "elementary" },
    },
  ];

  it("ranks matching subject, level, and goals transparently at the top", () => {
    const ranked = rankProductsForLearner(sampleProducts, {
      preferredSubjects: ["computer-science-python"],
      preferredAcademicLevels: ["senior-high"],
      preferredLearningGoals: ["Python"],
    });

    expect(ranked[0].product.id).toBe("p1");
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
    expect(ranked[0].reasons.length).toBeGreaterThanOrEqual(2);
  });
});

describe("Input Validation & XSS/Price Tampering Boundaries", () => {
  it("enforces strong password complexity", () => {
    expect(strongPasswordSchema.safeParse("weakpass").success).toBe(false);
    expect(strongPasswordSchema.safeParse("StrongPass123!").success).toBe(true);
  });

  it("blocks javascript: and data: URLs to prevent XSS", () => {
    expect(safeUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(safeUrlSchema.safeParse("data:text/html,<script>").success).toBe(false);
    expect(safeUrlSchema.safeParse("https://studio.example.com/sample").success).toBe(true);
  });

  it("checkout validator accepts only address reference and idempotency key (no price fields)", () => {
    const parsed = checkoutRequestSchema.parse({
      shippingAddressId: null,
      idempotencyKey: "1234567890123456",
      total_centavos: 1, // attempted client price override
    });
    expect("total_centavos" in parsed).toBe(false);
  });
});
