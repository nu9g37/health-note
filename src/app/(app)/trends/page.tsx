import { connection } from "next/server";
import { Suspense } from "react";
import { requireAuthenticatedSession } from "@/lib/auth/server";

export default function TrendsPage() {
  return (
    <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
      <h2 className="text-lg font-semibold">Trends</h2>
      <Suspense fallback={<p className="mt-1 text-sm text-muted">Loading...</p>}>
        <TrendsContent />
      </Suspense>
    </section>
  );
}

async function TrendsContent() {
  await connection();
  await requireAuthenticatedSession();
  return <p className="mt-1 text-sm text-muted">Coming soon.</p>;
}
