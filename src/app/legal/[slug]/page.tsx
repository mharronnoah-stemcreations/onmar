import { notFound } from "next/navigation";
import Link from "next/link";
import { BRAND } from "@/config/brand";
import { Card, CardContent } from "@/components/ui/card";

interface PolicyDoc {
  title: string;
  updated: string;
  sections: Array<{ heading: string; body: string }>;
}

const POLICIES: Record<string, PolicyDoc> = {
  terms: {
    title: "Terms and Conditions",
    updated: "Template Version 1.0",
    sections: [
      {
        heading: "1. Platform Role & Unified Accounts",
        body: `${BRAND.name} operates as an educational multi-vendor marketplace connecting buyers with independent educators and creators ("Learning Studios"). One user identity may act as a customer and, upon verification, as a seller.`,
      },
      {
        heading: "2. Orders, Pricing & Philippine Commerce Compliance",
        body: "All prices are displayed in Philippine Pesos (PHP) unless noted otherwise. Transaction totals, shipping fees, and platform commissions are calculated authoritatively on the server.",
      },
      {
        heading: "3. Account Suspension & Acceptable Use",
        body: "Accounts involved in unauthorized file redistribution, fraudulent chargebacks, academic cheating services, or security abuse may be suspended.",
      },
    ],
  },
  privacy: {
    title: "Privacy Policy (Philippine Data Privacy Act Notice)",
    updated: "Template Version 1.0",
    sections: [
      {
        heading: "1. Data Minimization & Collection",
        body: "We collect only information necessary to authenticate accounts, process orders, deliver digital resources, fulfill physical shipping, and comply with statutory financial record-keeping (name, email, shipping address when ordering physical items, and transaction records).",
      },
      {
        heading: "2. Philippine Data Privacy Act (RA 10173)",
        body: "Data subjects have rights to access, correct, and request deletion of personal data from Account Settings. Legally required payment and tax ledger records are retained in anonymized or restricted form as required by law.",
      },
      {
        heading: "3. Security Safeguards",
        body: "Passwords are managed exclusively by Supabase Auth (never stored in plaintext). Paid digital files are held in private storage and delivered through short-lived signed URLs.",
      },
    ],
  },
  "seller-agreement": {
    title: "Seller & Learning Studio Agreement",
    updated: "Template Version 1.0",
    sections: [
      {
        heading: "1. Creator Eligibility & Moderation",
        body: "Sellers must provide accurate store information and submit educational resources for administrative moderation before publication unless granted direct publishing privileges.",
      },
      {
        heading: "2. Commissions & Payouts",
        body: "Each completed order splits gross revenue between platform commission (configured by platform administration) and seller net earnings recorded in an immutable financial ledger. Payouts require verified payout account details and minimum balance thresholds.",
      },
    ],
  },
  "refund-policy": {
    title: "Refund Policy",
    updated: "Template Version 1.0",
    sections: [
      {
        heading: "1. Physical Educational Products",
        body: "Buyers may request refunds for damaged, defective, or undelivered physical items via the order page. Requests are reviewed by platform administration under the Consumer Act of the Philippines (RA 7394).",
      },
      {
        heading: "2. Digital Products",
        body: "Because digital files are accessible immediately after verified payment, refunds apply where files are corrupted, materially misrepresented, or inaccessible.",
      },
    ],
  },
  "digital-product-policy": {
    title: "Digital Product Policy",
    updated: "Template Version 1.0",
    sections: [
      {
        heading: "1. Personal Educational License",
        body: "Purchased digital resources grant a non-transferable license for personal study or classroom instruction as stated by the creator. Redistribution, resale, or public re-uploading is prohibited.",
      },
      {
        heading: "2. File Safety & Previews",
        body: "Uploaded digital files undergo signature inspection and quarantine checks. Previews expose only creator-approved sample excerpts.",
      },
    ],
  },
  "prohibited-products": {
    title: "Prohibited Products Policy",
    updated: "Template Version 1.0",
    sections: [
      {
        heading: "1. Prohibited Materials",
        body: "Sellers may not upload plagiarized materials, leaked confidential live examination papers, malware, executable payloads disguised as documents, or illegal items.",
      },
    ],
  },
  "intellectual-property": {
    title: "Intellectual Property & Copyright Policy",
    updated: "Template Version 1.0",
    sections: [
      {
        heading: "1. Creator Ownership",
        body: "Sellers represent that they own or hold valid licenses for all uploaded educational works, images, and preview excerpts. Infringing listings may be suspended upon verified notice.",
      },
    ],
  },
  "community-guidelines": {
    title: "Community Guidelines",
    updated: "Template Version 1.0",
    sections: [
      {
        heading: "1. Constructive Academic Discourse",
        body: "Reviews are restricted to verified purchases and must remain respectful, factual, and free from harassment or spam.",
      },
    ],
  },
};

export default async function LegalDocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = POLICIES[slug];
  if (!doc) notFound();

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--status-warning-bg)] p-4 text-xs text-[var(--status-warning)]">
        <strong>Professional Legal Review Notice:</strong> This customizable
        policy template is provided for platform structure only and does not
        constitute legal advice. Have a qualified Philippine legal professional
        review all terms under RA 10173, RA 7394, RA 8792, and RA 11967 before
        accepting live users and payments.
      </div>

      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          {doc.title}
        </h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {doc.updated} &middot; {BRAND.name}
        </p>
      </div>

      <Card>
        <CardContent className="space-y-6 p-6">
          {doc.sections.map((section) => (
            <section key={section.heading} className="space-y-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {section.heading}
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {section.body}
              </p>
            </section>
          ))}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3 text-xs text-[var(--brand-accent)]">
        {Object.entries(POLICIES).map(([key, item]) => (
          <Link key={key} href={`/legal/${key}`} className="hover:underline">
            {item.title}
          </Link>
        ))}
      </div>
    </div>
  );
}
