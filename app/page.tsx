// app/page.tsx - Product landing page
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BellRing,
  CheckCircle2,
  CircleDollarSign,
  KeyRound,
  LockKeyhole,
  MessageSquareText,
  ScanLine,
  ShieldCheck,
  TrendingUp,
  Users,
  WalletCards,
} from "lucide-react";

import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingHeader } from "@/components/marketing/MarketingHeader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const productSteps = [
  {
    step: "01",
    title: "Create your savings pool",
    description:
      "Set the contribution amount, schedule, payout order, and accepted peer-to-peer payment apps (Zelle, Venmo, Cash App, or PayPal).",
    icon: WalletCards,
  },
  {
    step: "02",
    title: "Invite & coordinate your group",
    description:
      "Invite trusted friends and family by email or link, send automated due-date reminders, and keep round updates in one shared thread.",
    icon: Users,
  },
  {
    step: "03",
    title: "Verify every contribution & payout",
    description:
      "Members pay directly using their own payment app, report sent payments, and admins verify receipt on a shared, tamper-evident ledger.",
    icon: TrendingUp,
  },
];

const productFeatures = [
  {
    title: "Mandatory two-factor security",
    description:
      "Every account is protected by email or authenticator-app MFA, encrypted sessions, and persistent activity logs.",
    icon: KeyRound,
  },
  {
    title: "Direct peer-to-peer payments",
    description:
      "Zero platform fees and zero custody risk. Pay directly with Zelle QR codes, Venmo, Cash App, or PayPal deep links.",
    icon: CircleDollarSign,
  },
  {
    title: "Built-in group communication",
    description:
      "Threaded discussions, @mentions, direct messages, and scheduled email reminders so no one misses a round.",
    icon: MessageSquareText,
  },
  {
    title: "Clear round-by-round ledger",
    description:
      "Everyone sees who paid, who is verified, who receives the current payout, and the full history of every cycle.",
    icon: ScanLine,
  },
];

const trustHighlights = [
  {
    value: "$0",
    label: "Platform custody",
    detail: "Funds stay directly between members via Zelle, Venmo, Cash App, or PayPal",
  },
  {
    value: "100%",
    label: "MFA-protected accounts",
    detail: "Mandatory email or TOTP authenticator verification on every login",
  },
  {
    value: "2–20",
    label: "Flexible group sizes",
    detail: "Weekly, bi-weekly, or monthly schedules tailored to your group",
  },
  {
    value: "Full",
    label: "Shared audit trail",
    detail: "Every confirmed contribution, admin verification, and payout is logged",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-slate-950">
      <MarketingHeader />

      <main>
        <section className="relative isolate overflow-hidden border-b border-slate-200">
          <div className="absolute inset-0 -z-20 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:40px_40px] opacity-35" />
          <div className="absolute left-1/2 top-0 -z-10 h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-blue-100/70 blur-3xl" />

          <div className="mx-auto grid max-w-7xl gap-14 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8 lg:py-28">
            <div className="max-w-2xl">
              <Badge variant="info" className="mb-6 gap-2 px-3 py-1.5 text-sm">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Transparent coordination for community savings pools
              </Badge>
              <h1 className="text-4xl font-black tracking-[-0.04em] text-slate-950 sm:text-6xl lg:text-7xl lg:leading-[0.98]">
                Community savings, made transparent.
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600 sm:text-xl">
                Organize your junta or rotating savings group without spreadsheets or guesswork.
                Track contributions, confirm payouts, and keep every member aligned while money
                moves directly between members.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/auth/signup"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "gap-2 bg-blue-700 shadow-lg shadow-blue-700/20 hover:bg-blue-800"
                  )}
                >
                  Create a free account
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/auth/signin"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "border-slate-300 bg-white/80"
                  )}
                >
                  Sign in
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-600">
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Mandatory MFA
                </span>
                <span className="inline-flex items-center gap-2">
                  <BadgeCheck className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  Admin-verified ledger
                </span>
                <span className="inline-flex items-center gap-2">
                  <LockKeyhole className="h-4 w-4 text-slate-700" aria-hidden="true" />
                  We never hold your money
                </span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-xl">
              <div className="absolute -inset-3 -z-10 rotate-2 rounded-[2rem] bg-blue-200/60" />
              <div className="rounded-[1.6rem] border border-slate-200 bg-white p-5 shadow-2xl shadow-slate-900/15 sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      Example Pool View
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-slate-600">Family Savings Pool</p>
                    <p className="mt-1 text-3xl font-bold tabular-nums text-slate-950">$2,400.00</p>
                  </div>
                  <Badge variant="success" className="gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    On track
                  </Badge>
                </div>

                <div className="mt-7">
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="text-slate-500">Round 3 of 6</span>
                    <span className="font-semibold tabular-nums text-slate-700">50%</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full w-1/2 rounded-full bg-blue-700" />
                  </div>
                </div>

                <div className="mt-7 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                      Next payout
                    </p>
                    <p className="mt-2 font-semibold text-slate-900">Position #3</p>
                    <p className="mt-1 text-sm text-slate-500">Bi-weekly schedule</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                      Verified this round
                    </p>
                    <p className="mt-2 font-semibold tabular-nums text-slate-900">4 of 6</p>
                    <p className="mt-1 text-sm text-slate-500">2 reminders scheduled</p>
                  </div>
                </div>

                <div className="mt-5 rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700">
                        Z
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          Zelle payment verified
                        </p>
                        <p className="text-xs text-slate-500">Confirmed by pool organizer</p>
                      </div>
                    </div>
                    <span className="text-sm font-bold tabular-nums text-emerald-700">+$400</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          className="border-b border-slate-800 bg-slate-950 py-10 text-white"
          aria-label="Platform highlights"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
            {trustHighlights.map((item) => (
              <div key={item.label}>
                <p className="text-3xl font-black tracking-tight tabular-nums text-white sm:text-4xl">
                  {item.value}
                </p>
                <p className="mt-1 text-sm font-semibold text-blue-300">{item.label}</p>
                <p className="mt-1 text-xs leading-5 text-slate-400">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-20 bg-slate-50 py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
                How it works
              </p>
              <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-5xl">
                A clear workflow for a trust-based tradition.
              </h2>
              <p className="mt-5 text-lg leading-8 text-slate-600">
                Every member sees the same schedule, contribution status, payout order, and
                conversation history.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {productSteps.map((item) => (
                <Card key={item.step} className="border-slate-200 shadow-sm">
                  <CardContent className="p-6 sm:p-7">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-blue-700">{item.step}</span>
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                        <item.icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                    </div>
                    <h3 className="mt-8 text-xl font-bold text-slate-950">{item.title}</h3>
                    <p className="mt-3 leading-7 text-slate-600">{item.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-20 py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
                Built for real groups
              </p>
              <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-5xl">
                Trust is a product feature.
              </h2>
              <p className="mt-5 text-lg leading-8 text-slate-600">
                Replace messy group texts and spreadsheets with clear accountability and reminders.
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2">
              {productFeatures.map((feature) => (
                <div
                  key={feature.title}
                  className="flex gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white">
                    <feature.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-slate-950">{feature.title}</h3>
                    <p className="mt-2 leading-7 text-slate-600">{feature.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-blue-700 py-20 text-white sm:py-24">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-8">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-200">
                Security &amp; transparency
              </p>
              <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">
                Your money never sits with a middleman.
              </h2>
              <p className="mt-5 max-w-xl text-lg leading-8 text-blue-100">
                Juntas Seguras is a coordination and record-keeping platform. Members transfer
                contributions directly through their own trusted payment apps, and every
                confirmation is recorded in your group&apos;s audit log.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/auth/signup"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "gap-2 bg-white text-blue-800 hover:bg-blue-50"
                  )}
                >
                  Start your first pool
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/help/documentation"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "border-blue-300 bg-transparent text-white hover:border-white hover:bg-blue-800 hover:text-white"
                  )}
                >
                  Read the guide
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {[
                {
                  icon: ShieldCheck,
                  title: "Zero funds custody",
                  text: "Juntas Seguras never stores card numbers, bank credentials, or pooled cash.",
                },
                {
                  icon: LockKeyhole,
                  title: "Account protection",
                  text: "Mandatory two-factor verification via email or authenticator app on every login.",
                },
                {
                  icon: BellRing,
                  title: "Automated reminders",
                  text: "Scheduled email and in-app reminders keep every member on time.",
                },
                {
                  icon: BadgeCheck,
                  title: "Two-step confirmation",
                  text: "Members confirm when they send payment, and pool admins verify receipt.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-blue-500 bg-blue-800/60 p-5"
                >
                  <item.icon className="h-5 w-5 text-blue-200" aria-hidden="true" />
                  <h3 className="mt-4 font-bold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-blue-100">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
              Ready to get organized?
            </p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-5xl">
              Run your next junta with clarity.
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-slate-600">
              Create your account, configure your group&apos;s rules and payout order, and invite
              your members in minutes.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/auth/signup"
                className={cn(buttonVariants({ size: "lg" }), "gap-2 bg-blue-700 hover:bg-blue-800")}
              >
                Create free account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/help/documentation"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "border-slate-300")}
              >
                Browse documentation
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
