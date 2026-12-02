import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function collectFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

describe("Database RLS & Client Secret Isolation Invariants", () => {
  it("enables Row Level Security on every table created in 0001_initial_schema.sql", () => {
    const schemaSql = fs.readFileSync(
      path.join(ROOT, "supabase/migrations/0001_initial_schema.sql"),
      "utf8",
    );
    const rlsSql = fs.readFileSync(
      path.join(ROOT, "supabase/migrations/0002_functions_and_rls.sql"),
      "utf8",
    );

    const createdTables = [...schemaSql.matchAll(/CREATE TABLE IF NOT EXISTS public\.([a-z0-9_]+)/g)].map(
      (m) => m[1],
    );

    expect(createdTables.length).toBeGreaterThanOrEqual(35);

    for (const table of createdTables) {
      expect(rlsSql).toContain(`'${table}'`);
    }
  });

  it("ensures all SECURITY DEFINER functions define explicit search_path", () => {
    const rawSql = fs.readFileSync(
      path.join(ROOT, "supabase/migrations/0002_functions_and_rls.sql"),
      "utf8",
    );
    const rlsSql = rawSql.replace(/--.*$/gm, "");
    const definerBlocks = rlsSql.split("SECURITY DEFINER");
    expect(definerBlocks.length).toBeGreaterThan(5);
    for (let i = 1; i < definerBlocks.length; i++) {
      const headerSlice = definerBlocks[i].slice(0, 120);
      expect(headerSlice).toMatch(/SET search_path\s*=/);
    }
  });

  it("ensures no client component imports admin client or service role key", () => {
    const srcFiles = collectFiles(path.join(ROOT, "src"), [".ts", ".tsx"]);
    for (const filePath of srcFiles) {
      const content = fs.readFileSync(filePath, "utf8");
      if (content.trimStart().startsWith('"use client"') || content.trimStart().startsWith("'use client'")) {
        expect(content).not.toContain("@/lib/supabase/admin");
        expect(content).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
        expect(content).not.toContain("XENDIT_SECRET_KEY");
        expect(content).not.toContain("PAYMONGO_SECRET_KEY");
      }
    }
  });
});
