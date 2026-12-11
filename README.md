# Juntas Seguras — Community Savings Pool Platform

A production, zero-custody platform for managing community rotating savings pools (**juntas / tandas / ROSCAs**). Juntas Seguras brings mandatory MFA, two-step P2P payment verification, atomic round state transitions, automated reminders, and a persistent audit trail to a trust-based community savings tradition.

**[Live App →](https://juntasseguras.patbuilds.dev)** · **[Engineering Case Study →](https://juntasseguras.patbuilds.dev/case-study)** · **[Architecture Docs →](ARCHITECTURE.md)** · **[Health Probe →](https://juntasseguras.patbuilds.dev/api/health)**

[![CI](https://github.com/pgil256/juntas-seguras/actions/workflows/ci.yml/badge.svg)](https://github.com/pgil256/juntas-seguras/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)
![Tests](https://img.shields.io/badge/tests-97%20Jest%20%2B%2016%20Playwright-C21325?logo=jest&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

![Juntas Seguras live landing page](docs/screenshots/home-desktop.png)

---

## Engineering Highlights

| Area | Implementation |
|---|---|
| **Zero-Custody P2P Design** | Members transfer funds directly via **Zelle (with QR decoding), Venmo, Cash App, or PayPal deep links**. The server explicitly rejects raw credit card / bank routing ingestion (zero PCI-DSS or money-transmitter scope) and tracks a two-step ledger (`member_confirmed` → `admin_verified` → `paid`). |
| **Defense-in-Depth Auth & MFA** | NextAuth.js v4 (Credentials + Google & Microsoft OAuth) with **mandatory email or TOTP authenticator MFA** enforced in both Edge middleware and server-side `getCurrentUser()`. Uses `crypto.randomInt`, `crypto.timingSafeEqual`, challenge-bound session refresh, pre-verification brute-force lockouts, and strict same-origin redirects. |
| **Financial & Access Integrity** | Atomic MongoDB `findOneAndUpdate` guards on `(currentRound, status)` prevent concurrent double-payouts and double round advances. Shared pool-membership RBAC helpers prevent IDOR across messages, discussions, mentions, read receipts, and email-bound invitations. |
| **Production Security Controls** | Strict `Cache-Control: private, no-store` on authenticated routes, CSP/HSTS/X-Frame-Options/Permissions-Policy headers, bounded rate limiting with optional **Upstash Redis** distributed backend, persistent MongoDB security activity & audit logs, and startup fail-fast env validation (`instrumentation.ts`). |
| **Self-Hosted Operations** | Deployed on self-hosted Linux behind HTTPS (`juntasseguras.patbuilds.dev`) using **Docker Compose (MongoDB)**, a **systemd** Next.js service, a daily **systemd timer** triggering `/api/cron/reminders` (constant-time `CRON_SECRET` check), nightly compressed `mongodump` backups, `/api/health` DB latency probe, and pluggable **Resend / SMTP** email delivery. |
| **Automated Verification** | **97 Jest test files** (unit, `mongodb-memory-server` integration, security, performance) + **16 Playwright E2E specs** (user journeys, mobile, accessibility) gated by GitHub Actions CI. |

---

## Product Capabilities

- **Pool Lifecycle Management:** Create rotating savings pools (2–20 members, `$1–$10,000` per cycle, weekly/bi-weekly/monthly), manage payout positions, send email or link invitations, and track round progress.
- **Two-Step Contribution & Payout Ledger:** Members pay their pool organizer directly via Zelle QR, Venmo, Cash App, or PayPal and mark payment sent; organizers verify receipt, confirm payouts atomically, and advance rounds.
- **Communication & Automated Reminders:** Threaded pool discussions with `@mentions` and read receipts, direct member messaging, in-app notifications, and scheduled email payment reminders.
- **Analytics, Search & Support:** Interactive Recharts pool analytics with timeframe filtering, cross-pool search, full account self-service (password change, guarded account deletion), and an admin support ticket dashboard.

![Juntas Seguras engineering case study](docs/screenshots/case-study-desktop.png)

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 18, TypeScript, Tailwind CSS, shadcn/ui (Radix UI), Recharts, SWR
- **Backend:** 64 Next.js Route Handlers (`app/api/**`), Zod validation, NextAuth.js v4, Speakeasy (TOTP), QRCode / jsQR
- **Database:** MongoDB + Mongoose ODM (13 models)
- **Email & Rate Limiting:** Pluggable Resend REST API or Nodemailer SMTP; bounded in-memory or Upstash Redis rate limiting
- **Testing & CI:** Jest, React Testing Library, `mongodb-memory-server`, Playwright, `@axe-core/playwright`, GitHub Actions
- **Operations:** Self-hosted Linux (Docker Compose + systemd service & reminder timer + automated nightly MongoDB backups); also deployable to Vercel

---

## Trying the App

### Live Production Instance
Visit **[https://juntasseguras.patbuilds.dev](https://juntasseguras.patbuilds.dev)** to register an account (real email verification + mandatory MFA are enforced in production) or explore the **[Engineering Case Study](https://juntasseguras.patbuilds.dev/case-study)**.

### Local Quick Start (with Pre-Seeded Pool Data)
Run locally with Docker MongoDB and a seeded mid-cycle savings pool (no external database required):

```bash
git clone https://github.com/pgil256/juntas-seguras.git
cd juntas-seguras
npm install
cp .env.example .env.local
docker compose up -d          # Local MongoDB on :27017
npm run seed                  # Creates demo user + mid-cycle pool with history
npm run dev                   # http://localhost:3000
```

See **[SETUP_GUIDE.md](SETUP_GUIDE.md)** for full environment variable documentation and **[ARCHITECTURE.md](ARCHITECTURE.md)** for system diagrams and trade-offs.

---

## Testing & Quality

| Layer | Tooling | Scope |
|---|---|---|
| **Unit** | Jest + React Testing Library | Business rules, hooks, validation schemas, UI components |
| **Integration** | Jest + `mongodb-memory-server` | API routes, MongoDB models, invitation & payout flows |
| **Security** | Jest | Authentication, MFA, authorization, rate limiting, security headers |
| **Performance** | Jest + k6 | API latency and database query benchmarks |
| **End-to-End** | Playwright + axe-core | Full user journeys, mobile layouts, accessibility |

```bash
npm run type-check      # TypeScript strict check (tsc --noEmit)
npm run lint            # ESLint
npm test                # Full Jest suite
npm run test:unit       # Unit tests
npm run test:integration # Integration tests (in-memory MongoDB)
npm run test:security   # Security tests
npm run test:e2e        # Playwright E2E specs
```

---

## Documentation

- **[Engineering Case Study](https://juntasseguras.patbuilds.dev/case-study)** — architectural decisions, security hardening, and operational trade-offs
- **[ARCHITECTURE.md](ARCHITECTURE.md)** — Mermaid request-flow, MFA sequence, round state-machine, and ER diagrams
- **[SETUP_GUIDE.md](SETUP_GUIDE.md)** — local setup, environment variables, and testing guide
- **[docs/openapi.yaml](docs/openapi.yaml)** — OpenAPI specification

---

## License

Licensed under the [MIT License](LICENSE). Built and maintained by [Patrick Gilhooley](https://github.com/pgil256).
