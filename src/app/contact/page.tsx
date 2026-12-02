import { BRAND } from "@/config/brand";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ContactPage() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
        Contact &amp; Platform Support
      </h1>
      <p className="text-sm text-[var(--text-secondary)]">
        Need help with an order, Learning Studio verification, privacy request,
        or intellectual property notice?
      </p>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>General &amp; Learner Support</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-[var(--text-secondary)]">
            <p>
              Support Email:{" "}
              <a
                href={`mailto:${BRAND.supportEmail}`}
                className="font-medium text-[var(--brand-accent)] hover:underline"
              >
                {BRAND.supportEmail}
              </a>
            </p>
            <p>
              For order-specific issues or refund requests, sign in and submit
              your request directly from your order details page so records are
              traceable.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Trust, Safety &amp; Administration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-[var(--text-secondary)]">
            <p>
              Platform Administrator:{" "}
              <span className="font-medium text-[var(--text-primary)]">
                {BRAND.superAdminEmail}
              </span>
            </p>
            <p>
              To report prohibited materials or copyright infringement, use the
              in-app Report tool on any product page for rapid moderation
              triage.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
