import Link from 'next/link';

export default function ReportNotFound() {
  return (
    <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <p className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-800">
        404 · Report not found
      </p>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
        This shared audit link has expired or doesn&apos;t exist.
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Run a fresh free LLM cost audit in under a minute — no login required.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
      >
        Start a new audit
      </Link>
    </main>
  );
}
