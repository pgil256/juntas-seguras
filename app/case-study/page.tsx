// app/case-study/page.tsx - Public engineering case study
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CircleDollarSign,
  Code2,
  Database,
  Github,
  KeyRound,
  LockKeyhole,
  MessagesSquare,
  Route,
  Server,
  ShieldCheck,
  Users,
} from "lucide-react";

import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingHeader } from "@/components/marketing/MarketingHeader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Engineering Case Study",
  description:
    "Architecture, security hardening, financial state-machine guarantees, and self-hosted operations behind Juntas Seguras — a zero-custody P2P community savings platform.",
  alternates: { canonical: "/case-study" },
};

const repositoryUrl = "https://github.com/pgil256/juntas-seguras";

const evidence = [
  { value: "64", label: "API route files" },
  { value: "13", label: "Mongoose models" },
  { value: "97", label: "Jest test files" },
  { value: "16", label: "Playwright E2E specs" },
];

const architectureLayers = [
  {
    icon: Code2,
    eyebrow: "Experience layer",
    title: "Next.js 15 App Router",
    text: "Responsive, mobile-first product flows built with React 18, TypeScript, Tailwind CSS, Recharts analytics, and accessible Radix UI primitives.",
  },
  {
    icon: Route,
    eyebrow: "Application & security layer",
    title: "Defense-in-depth API boundary",
    text: "Edge middleware enforces auth, MFA, security headers, private cache control, and rate limits, while route handlers independently verify session MFA state and pool-level authorization.",
  },
  {
    icon: Database,
    eyebrow: "Domain & operations layer",
    title: "MongoDB + self-hosted Linux ops",
    text: "Thirteen Mongoose models store pools, atomic round ledgers, discussions, reminders, and persistent audit trails on Dockerized MongoDB with systemd reminder timers and nightly compressed backups.",
  },
];

const qualityRows = [
  ["Unit", "Jest + Testing Library", "Domain rules, custom hooks, validation schemas, and UI flows"],
  ["Integration", "Jest + mongodb-memory-server", "API route handlers, persistence, and model invariants"],
  ["Security", "Jest", "Auth, MFA verification, authorization, rate limiting, and headers"],
  ["End to end", "Playwright + axe-core", "Full user journeys, mobile layouts, and accessibility checks"],
  ["Operations & CI", "GitHub Actions + systemd", "Type-check, lint, test suites, /api/health probe, daily reminder timer, nightly backups"],
];

export default function CaseStudyPage() {
  return (
    <div className="min-h-screen bg-white text-slate-950">
      <MarketingHeader />

      <main>
        <section className="relative isolate overflow-hidden border-b border-slate-200 bg-slate-950 py-20 text-white sm:py-28">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.35),transparent_42%)]" />
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Badge className="border-blue-400/40 bg-blue-500/15 px-3 py-1 text-blue-200 hover:bg-blue-500/15">
              System Architecture · Security Hardening · Self-Hosted Operations
            </Badge>
            <div className="mt-7 grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
              <div>
                <h1 className="max-w-4xl text-4xl font-black tracking-[-0.04em] sm:text-6xl lg:text-7xl lg:leading-[1.02]">
                  Designing trust into community finance.
                </h1>
                <p className="mt-6 max-w-3xl text-lg leading-8 text-slate-300 sm:text-xl">
                  Juntas Seguras digitizes rotating savings pools (juntas / tandas / ROSCAs) as a
                  zero-custody coordination ledger. Members transfer funds directly via Zelle,
                  Venmo, Cash App, or PayPal while the platform enforces two-step verification,
                  mandatory MFA, atomic round transitions, and a persistent audit trail.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-6">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-300">
                  Production snapshot
                </p>
                <dl className="mt-5 space-y-4 text-sm">
                  <div className="flex justify-between gap-6">
                    <dt className="text-slate-400">Role</dt>
                    <dd className="text-right font-semibold">Sole full-stack engineer</dd>
                  </div>
                  <div className="flex justify-between gap-6">
                    <dt className="text-slate-400">Stack</dt>
                    <dd className="text-right font-semibold">Next.js 15 · TypeScript · MongoDB</dd>
                  </div>
                  <div className="flex justify-between gap-6">
                    <dt className="text-slate-400">Security</dt>
                    <dd className="text-right font-semibold">Mandatory MFA · Zero-PCI P2P</dd>
                  </div>
                  <div className="flex justify-between gap-6">
                    <dt className="text-slate-400">Hosting</dt>
                    <dd className="text-right font-semibold">Self-hosted Linux · Docker · systemd</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="mt-14 grid grid-cols-2 gap-6 border-t border-slate-800 pt-8 lg:grid-cols-4">
              {evidence.map((item) => (
                <div key={item.label}>
                  <p className="text-3xl font-black tabular-nums sm:text-4xl">{item.value}</p>
                  <p className="mt-1 text-sm text-slate-400">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
                  01 · The problem
                </p>
                <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">
                  Informal coordination creates invisible risk.
                </h2>
              </div>
              <div className="grid gap-6 text-lg leading-8 text-slate-600">
                <p>
                  Rotating savings and credit associations—known as juntas, tandas, or ROSCAs—depend
                  on every member contributing on schedule so one participant receives the full pot
                  each round.
                </p>
                <p>
                  Group chats and spreadsheets fragment payment confirmations, payout order, and
                  reminders across threads. Juntas Seguras turns that informal workflow into a
                  shared, auditable source of truth while intentionally keeping custody of funds
                  between the members themselves.
                </p>
                <div className="grid gap-4 sm:grid-cols-3">
                  {[
                    { icon: Users, label: "Shared accountability" },
                    { icon: BellRing, label: "Automated reminders" },
                    { icon: ShieldCheck, label: "Auditable state machine" },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm font-semibold text-slate-900"
                    >
                      <item.icon className="mb-3 h-5 w-5 text-blue-700" aria-hidden="true" />
                      {item.label}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-slate-50 py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
                02 · System design
              </p>
              <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">
                Boundaries that keep complexity legible.
              </h2>
              <p className="mt-5 text-lg leading-8 text-slate-600">
                Every request crosses explicit security, validation, domain, and persistence
                boundaries so invariants hold even under concurrent writes.
              </p>
            </div>
            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {architectureLayers.map((layer, index) => (
                <Card key={layer.title} className="border-slate-200 shadow-sm">
                  <CardContent className="p-7">
                    <div className="flex items-center justify-between">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-700 text-white">
                        <layer.icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-400">
                        0{index + 1}
                      </span>
                    </div>
                    <p className="mt-7 text-xs font-bold uppercase tracking-[0.14em] text-blue-700">
                      {layer.eyebrow}
                    </p>
                    <h3 className="mt-2 text-xl font-bold">{layer.title}</h3>
                    <p className="mt-3 leading-7 text-slate-600">{layer.text}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                Request lifecycle
              </p>
              <div className="mt-5 grid items-center gap-3 text-center text-sm font-semibold sm:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]">
                <span className="rounded-lg bg-slate-100 px-4 py-3">Edge middleware + rate limit</span>
                <ArrowRight className="mx-auto h-4 w-4 rotate-90 text-slate-400 sm:rotate-0" />
                <span className="rounded-lg bg-slate-100 px-4 py-3">MFA + pool RBAC check</span>
                <ArrowRight className="mx-auto h-4 w-4 rotate-90 text-slate-400 sm:rotate-0" />
                <span className="rounded-lg bg-slate-100 px-4 py-3">Atomic state transition</span>
                <ArrowRight className="mx-auto h-4 w-4 rotate-90 text-slate-400 sm:rotate-0" />
                <span className="rounded-lg bg-slate-100 px-4 py-3">MongoDB + audit trail</span>
              </div>
            </div>
          </div>
        </section>

        <section className="py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr]">
              <div>
                <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
                  03 · Engineering decisions
                </p>
                <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">
                  Hardening the real failure modes.
                </h2>
                <p className="mt-5 text-lg leading-8 text-slate-600">
                  Shipping community financial software means designing around regulatory scope,
                  concurrency races, and authentication bypasses rather than just happy-path UI.
                </p>
              </div>
              <div className="space-y-5">
                {[
                  {
                    icon: CircleDollarSign,
                    title: "Zero-custody P2P scope (no PCI or money-transmitter risk)",
                    text: "Raw card and bank account ingestion is explicitly rejected at the API boundary. Members pay directly via Zelle QR codes, Venmo, Cash App, or PayPal deep links, while the app tracks two-step confirmations (member-reported → admin-verified).",
                  },
                  {
                    icon: LockKeyhole,
                    title: "Defense-in-depth authentication & challenge-bound MFA",
                    text: "Mandatory email or TOTP MFA is enforced in both middleware and server-side getCurrentUser(). Codes use crypto.randomInt and timingSafeEqual, lockouts run before verification, session refreshes verify server-side MFA challenges, and authenticated routes return Cache-Control: private, no-store.",
                  },
                  {
                    icon: KeyRound,
                    title: "Atomic financial transitions & pool-scoped authorization",
                    text: "Round payouts and round advances use atomic MongoDB findOneAndUpdate guards on (currentRound, status) to prevent concurrent double-payouts. Shared membership helpers close IDOR vectors across pool messages, discussions, mentions, read receipts, and email-bound invitations.",
                  },
                  {
                    icon: Server,
                    title: "Self-hosted operations & observability",
                    text: "Runs on Linux with Dockerized MongoDB, a systemd application service, a daily systemd timer triggering /api/cron/reminders (constant-time CRON_SECRET verification), nightly compressed mongodump backups, a /api/health DB latency probe, startup env validation, and pluggable Resend/SMTP email.",
                  },
                  {
                    icon: MessagesSquare,
                    title: "Workflow-integrated communication",
                    text: "Threaded discussions, @mentions, read receipts, direct messages, notifications, and persistent MongoDB security activity logs sit alongside payment status so every decision keeps context.",
                  },
                ].map((decision) => (
                  <div key={decision.title} className="flex gap-5 rounded-2xl border border-slate-200 p-6">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white">
                      <decision.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-lg font-bold">{decision.title}</h3>
                      <p className="mt-2 leading-7 text-slate-600">{decision.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-slate-950 py-20 text-white sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-300">
                04 · Verification &amp; delivery
              </p>
              <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">
                Confidence across every layer.
              </h2>
              <p className="mt-5 text-lg leading-8 text-slate-300">
                Fast unit tests guard business rules, integration and security suites validate API
                boundaries, and Playwright verifies end-to-end browser flows.
              </p>
            </div>
            <div className="mt-12 overflow-hidden rounded-2xl border border-slate-700">
              <div className="hidden grid-cols-[0.65fr_0.95fr_1.4fr] gap-6 border-b border-slate-700 bg-slate-900 px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-400 sm:grid">
                <span>Layer</span>
                <span>Tooling</span>
                <span>Coverage</span>
              </div>
              {qualityRows.map(([layer, tooling, coverage]) => (
                <div
                  key={layer}
                  className="grid gap-2 border-b border-slate-800 px-6 py-5 last:border-b-0 sm:grid-cols-[0.65fr_0.95fr_1.4fr] sm:gap-6"
                >
                  <span className="font-bold text-white">{layer}</span>
                  <span className="font-mono text-sm text-blue-300">{tooling}</span>
                  <span className="text-sm leading-6 text-slate-300">{coverage}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20 sm:py-24">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-center lg:px-8">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
                Explore the system
              </p>
              <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">
                Use the live app or inspect the codebase.
              </h2>
              <p className="mt-5 max-w-3xl text-lg leading-8 text-slate-600">
                The repository includes architecture diagrams, OpenAPI specs, local Docker + seed
                scripts for instant exploration, CI workflows, and the full automated test suite.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <Link
                href="/auth/signup"
                className={cn(buttonVariants({ size: "lg" }), "gap-2 bg-blue-700 hover:bg-blue-800")}
              >
                Open live app <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={repositoryUrl}
                target="_blank"
                rel="noreferrer"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "gap-2 border-slate-300")}
              >
                <Github className="h-4 w-4" /> View source on GitHub
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
