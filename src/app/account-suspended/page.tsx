import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { BRAND } from "@/config/brand";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function AccountSuspendedPage() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[var(--status-danger)]">
            <AlertTriangle className="h-5 w-5" />
            Account Suspended
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-[var(--text-secondary)]">
          <p>
            Your account access has been restricted by platform administration
            due to a policy or security review.
          </p>
          <p>
            Please contact{" "}
            <a
              href={`mailto:${BRAND.supportEmail}`}
              className="font-medium underline"
            >
              {BRAND.supportEmail}
            </a>{" "}
            for review assistance.
          </p>
          <Link href="/">
            <Button variant="outline">Return Home</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
