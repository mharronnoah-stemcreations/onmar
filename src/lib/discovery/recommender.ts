import type { Product } from "@/types/database";

export interface LearnerDiscoveryPreferences {
  preferredSubjects: string[];
  preferredAcademicLevels: string[];
  preferredLearningGoals: string[];
}

export interface RankedProductRecommendation {
  product: Product;
  score: number;
  reasons: string[];
}

/**
 * Transparent, deterministic, rule-based educational recommendation engine.
 * Computes relevance strictly from actual product metadata and learner interests.
 */
export function rankProductsForLearner(
  products: Product[],
  preferences: LearnerDiscoveryPreferences,
): RankedProductRecommendation[] {
  const subjectSet = new Set(
    preferences.preferredSubjects.map((s) => s.toLowerCase()),
  );
  const levelSet = new Set(
    preferences.preferredAcademicLevels.map((l) => l.toLowerCase()),
  );
  const goalTokens = preferences.preferredLearningGoals
    .flatMap((g) => g.toLowerCase().split(/\s+/))
    .filter((t) => t.length >= 3);

  return products
    .map((product) => {
      let score = 0;
      const reasons: string[] = [];

      const subjectSlug = product.subject?.slug?.toLowerCase() ?? "";
      const subjectName = product.subject?.name?.toLowerCase() ?? "";
      if (
        (subjectSlug && subjectSet.has(subjectSlug)) ||
        (subjectName && subjectSet.has(subjectName))
      ) {
        score += 40;
        reasons.push(`Matches your subject focus (${product.subject?.name})`);
      }

      const levelSlug = product.academic_level?.slug?.toLowerCase() ?? "";
      const levelName = product.academic_level?.name?.toLowerCase() ?? "";
      if (
        (levelSlug && levelSet.has(levelSlug)) ||
        (levelName && levelSet.has(levelName))
      ) {
        score += 30;
        reasons.push(`Aligned with ${product.academic_level?.name}`);
      }

      if (goalTokens.length > 0) {
        const haystack = [
          product.title,
          product.short_summary,
          ...product.learning_objectives,
          ...product.tags,
        ]
          .join(" ")
          .toLowerCase();

        const matchedGoals = goalTokens.filter((token) =>
          haystack.includes(token),
        );
        if (matchedGoals.length > 0) {
          score += Math.min(25, matchedGoals.length * 8);
          reasons.push("Matches your learning goals");
        }
      }

      if (product.has_preview) {
        score += 8;
        reasons.push("Includes educational preview");
      }

      if (product.average_rating >= 4) {
        score += 10;
        reasons.push("Highly rated by verified learners");
      }

      score += Math.min(10, Math.floor(product.purchase_count / 5));

      if (reasons.length === 0) {
        reasons.push("Verified catalog resource");
      }

      return { product, score, reasons };
    })
    .sort((a, b) => b.score - a.score);
}
