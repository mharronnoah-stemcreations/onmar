"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import type { AcademicLevel, Subject } from "@/types/database";

export function AccountSettingsClient({
  initialProfile,
  initialPreferences,
  subjects,
  academicLevels,
}: {
  initialProfile: {
    fullName: string;
    displayName: string;
    bio: string;
    email: string;
  };
  initialPreferences: {
    preferred_subjects: string[];
    preferred_academic_levels: string[];
    preferred_learning_goals: string[];
  };
  subjects: Subject[];
  academicLevels: AcademicLevel[];
}) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState(initialProfile.fullName);
  const [displayName, setDisplayName] = React.useState(
    initialProfile.displayName,
  );
  const [bio, setBio] = React.useState(initialProfile.bio);
  const [selectedSubjects, setSelectedSubjects] = React.useState<string[]>(
    initialPreferences.preferred_subjects,
  );
  const [selectedLevels, setSelectedLevels] = React.useState<string[]>(
    initialPreferences.preferred_academic_levels,
  );
  const [goalsText, setGoalsText] = React.useState(
    initialPreferences.preferred_learning_goals.join(", "),
  );
  const [msg, setMsg] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_profile_and_preferences",
        fullName,
        displayName,
        bio,
        preferredSubjects: selectedSubjects,
        preferredAcademicLevels: selectedLevels,
        preferredLearningGoals: goalsText
          .split(",")
          .map((g) => g.trim())
          .filter(Boolean),
      }),
    });
    setBusy(false);
    setMsg(res.ok ? "Preferences saved." : "Unable to update settings.");
    router.refresh();
  }

  async function requestDeletion() {
    if (
      !window.confirm(
        "Submit an account deletion & privacy request? Statutory order ledger records are retained in restricted compliance form.",
      )
    ) {
      return;
    }
    const res = await fetch("/api/customer/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "request_account_deletion" }),
    });
    setMsg(
      res.ok
        ? "Account deletion request recorded for privacy review."
        : "Unable to record request.",
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Profile &amp; Discovery Interests</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Full Name</label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Display Name</label>
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Email</label>
              <Input disabled value={initialProfile.email} />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Learner / Educator Bio</label>
              <Textarea value={bio} onChange={(e) => setBio(e.target.value)} />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium">
                Preferred Academic Subjects (personalizes discovery recommendations)
              </label>
              <div className="flex flex-wrap gap-2">
                {subjects.map((s) => {
                  const active = selectedSubjects.includes(s.slug);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        setSelectedSubjects((prev) =>
                          prev.includes(s.slug)
                            ? prev.filter((x) => x !== s.slug)
                            : [...prev, s.slug],
                        )
                      }
                      className={`rounded-full border px-3 py-1 text-xs cursor-pointer ${
                        active
                          ? "border-[var(--brand-accent)] bg-[var(--brand-accent)] text-white"
                          : "border-[var(--border-default)]"
                      }`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium">
                Target Academic Levels
              </label>
              <div className="flex flex-wrap gap-2">
                {academicLevels.map((l) => {
                  const active = selectedLevels.includes(l.slug);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() =>
                        setSelectedLevels((prev) =>
                          prev.includes(l.slug)
                            ? prev.filter((x) => x !== l.slug)
                            : [...prev, l.slug],
                        )
                      }
                      className={`rounded-full border px-3 py-1 text-xs cursor-pointer ${
                        active
                          ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                          : "border-[var(--border-default)]"
                      }`}
                    >
                      {l.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">
                Learning Goals (comma-separated, e.g., Python, Board Exam, Calculus)
              </label>
              <Input
                value={goalsText}
                onChange={(e) => setGoalsText(e.target.value)}
              />
            </div>

            {msg ? <p className="text-xs font-medium">{msg}</p> : null}

            <Button type="submit" disabled={busy}>
              Save Profile &amp; Discovery Settings
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm text-[var(--status-danger)]">
            Privacy &amp; Account Deletion Request
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-[var(--text-secondary)]">
          <p>
            Under Philippine Data Privacy principles, you may request account
            deletion. Statutory financial/order ledger entries required for tax
            or audit retention remain restricted and protected.
          </p>
          <Button variant="danger" size="sm" onClick={requestDeletion}>
            Request Account Deletion
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
