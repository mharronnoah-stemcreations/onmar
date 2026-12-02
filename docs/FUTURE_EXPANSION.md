# Future Expansion Architecture

The codebase separates domain boundaries cleanly so future modules can be added independently without rewriting authentication, RLS, or financial ledgers:

| Future Module | Current Extension Hook | Notes |
| :--- | :--- | :--- |
| **AI Recommendations & Study Plans** | `src/lib/discovery/recommender.ts` | Currently deterministic rule-based ranking over `user_preferences` and product metadata; swap or augment with vector/LLM ranking while keeping the same `RankedProductRecommendation` interface. |
| **Online Courses & Lessons** | `products.metadata` + `learning_journeys` | `journey_items` already models ordered learning steps (`planned`, `in_progress`, `completed`). Course modules, quizzes, and certificates can attach via `journey_id` or `product_id` foreign keys. |
| **Discount Codes & Campaigns** | `orders.discount_centavos` + `financial_ledger.entry_type = 'discount'` | Schema and ledger already support server-computed discount tracking. |
| **Institutional / Classroom Licensing** | `user_roles` + `seller_profiles` | Add new role enums or organization membership tables without altering existing buyer/seller isolation. |
| **Mobile Applications** | Supabase Auth + Next.js `/api/*` | Cookie SSR auth works for web; mobile clients can use Supabase JWT bearer auth against dedicated API endpoints or Supabase PostgREST RLS directly. |
