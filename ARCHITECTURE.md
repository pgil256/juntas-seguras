# Architecture

How Juntas Seguras is designed and operated: request flow, defense-in-depth authentication and MFA, the zero-custody round ledger state machine, data modeling, and self-hosted production operations.

## Stack at a Glance

| Concern | Choice |
|---|---|
| Framework | Next.js 15 (App Router), React 18, TypeScript |
| API | 64 Route Handler files in `app/api/**` |
| Data | MongoDB + Mongoose ODM (13 models) |
| Auth & MFA | NextAuth.js v4 (JWT), mandatory email/TOTP MFA, Google & Microsoft OAuth |
| Edge & Security | `middleware.ts` (auth/MFA gate, security headers, private cache control, rate limiting), `instrumentation.ts` (startup env validation) |
| Payments Model | Zero-custody P2P coordination (Zelle QR decoding, Venmo, Cash App, PayPal deep links) + two-step ledger (`member_confirmed` → `admin_verified` → atomic `paid`) |
| Email | Pluggable Resend REST API (`RESEND_API_KEY`) or Nodemailer SMTP |
| Rate Limiting | Bounded in-memory limiter (single-instance homelab) or Upstash Redis REST API (multi-instance/serverless) |
| Hosting & Ops | Self-hosted Linux (Docker Compose MongoDB, systemd Next.js service, daily systemd reminder timer, nightly `mongodump` backups, `/api/health` probe); also deployable on Vercel |

## Request Flow

Every request passes through `middleware.ts` before reaching a page or API handler. Public routes are explicitly allowlisted; protected routes require both a valid JWT and a completed MFA challenge. API handlers also re-verify session MFA status and pool-level RBAC (`lib/auth.ts` and `lib/auth/pool-access.ts`) so authorization never depends solely on middleware.

```mermaid
flowchart TD
    Browser["Browser (React / App Router)"]
    MW["middleware.ts<br/>Auth + MFA gate · Security headers · Private cache control · Rate limit"]
    Pages["App Router Pages<br/>app/**"]
    API["Route Handlers<br/>app/api/** (64 files)"]
    Auth["getCurrentUser() + pool-access.ts<br/>MFA enforcement · Pool member/admin RBAC"]
    Services["Domain Services<br/>MFA · Activity Log · Notifications · Reminders · Email"]
    DB[("MongoDB (Docker)<br/>13 Mongoose models")]
    Email["Resend API / SMTP"]
    Timer["systemd Timer / Cron<br/>GET /api/cron/reminders (CRON_SECRET)"]
    Health["Uptime Probe<br/>GET /api/health"]

    Browser -->|HTTPS| MW
    MW --> Pages
    MW --> API
    API --> Auth
    Auth --> DB
    API --> Services
    Services --> DB
    Services --> Email
    Timer --> API
    Health --> API
    Pages --> API

    Boot["instrumentation.ts<br/>validateEnvVarsOrThrow() at startup"] -.->|fails fast on bad config| API
```

## Authentication & Defense-in-Depth MFA

MFA is mandatory for every user (both credentials and OAuth). Sign-in issues a pending-MFA JWT with a unique `mfaChallengeId`, and neither middleware nor `getCurrentUser()` allows access to protected APIs until the challenge is cryptographically verified.

- Email codes are generated with `crypto.randomInt` and verified with `crypto.timingSafeEqual`.
- Brute-force lockout (`>= 5` failures in 10 minutes) is enforced **before** code comparison.
- TOTP enrollment writes to `pendingTotpSecret` until verified so an abandoned setup never locks out an existing factor.
- Redirects strictly enforce same-origin matching against `baseUrl`.

```mermaid
sequenceDiagram
    participant U as User
    participant App as Next.js (NextAuth)
    participant DB as MongoDB (User + MfaSessionVerification)
    participant Mail as Resend / SMTP

    U->>App: Sign in (credentials or Google/Microsoft OAuth)
    App->>DB: Validate credentials / resolve OAuth user & set pendingMfaVerification
    App-->>U: JWT issued with requiresMfa=true + mfaChallengeId
    App->>Mail: Send 6-digit code (crypto.randomInt) if email MFA
    Note over U,App: Or user enters 6-digit code from TOTP authenticator app
    U->>App: POST /api/auth/verify-mfa
    App->>DB: Enforce lockout -> verify code (timingSafeEqual / speakeasy) -> record challenge verification
    U->>App: Session update()
    App->>DB: Confirm verified mfaChallengeId
    App-->>U: JWT refreshed with requiresMfa=false
```

## Zero-Custody Round & Payout State Machine

Juntas Seguras intentionally never stores credit card numbers, bank routing/account numbers, or user funds (raw card/bank ingestion is rejected with `400` in `/api/payments/methods`). Instead, members transfer money directly via Zelle, Venmo, Cash App, or PayPal, and the platform coordinates a two-step ledger with atomic round transitions:

- Regular members marking a manual payment transition to `member_confirmed` (not self-verified); pool admins verify receipt to `admin_verified`.
- Verified/paid contributions cannot be undone by non-admins.
- Confirming a payout (`POST /api/pools/[id]/round-payout`) and advancing rounds (`PUT /api/pools/[id]/round-payout`) execute atomic `Pool.findOneAndUpdate` filters guarded on `(currentRound, currentRoundPayoutStatus)` to prevent concurrent double-payouts or double-advances.

```mermaid
stateDiagram-v2
    [*] --> Open: Admin creates pool ($1-$10,000, 2-20 members)
    Open --> Collecting: Round opens (pending_collection)

    Collecting --> MemberReported: Member pays off-platform & confirms (member_confirmed)
    MemberReported --> Verified: Admin verifies receipt (admin_verified)
    Verified --> ReadyToPay: All members verified (ready_to_pay)

    ReadyToPay --> Paid: Admin records P2P payout (atomic guard on round + ready_to_pay)
    Paid --> Collecting: Admin advances round (atomic guard on round + paid)
    Paid --> Completed: Final round paid
    Completed --> [*]
```

## Data Model

Thirteen Mongoose models (`lib/db/models/`):

```mermaid
erDiagram
    User ||--o{ Pool : "creates / participates"
    User ||--o{ Payment : records
    User ||--o{ AuditLog : generates
    User ||--o{ MfaSessionVerification : verifies
    User ||--o{ NotificationPreference : configures

    Pool ||--o{ Payment : tracks
    Pool ||--o{ PoolInvitation : issues
    Pool ||--o{ Reminder : schedules
    Pool ||--o{ Message : "group chat"
    Pool ||--o{ Discussion : "threaded posts"
    Pool ||--o{ DirectMessage : "1:1 messages"

    Discussion ||--o{ DiscussionMention : contains
    Discussion ||--o{ DiscussionReadReceipt : tracks
```

| Model | Purpose |
|---|---|
| `User` | Accounts, credentials/OAuth, mandatory MFA state, P2P payout handles |
| `MfaSessionVerification` | Server-side verification records binding MFA challenges to sessions |
| `Pool` | Savings pool configuration, members, round ledger, embedded transactions |
| `Payment` | Payment & release records with audit linkage |
| `PoolInvitation` | Email-bound and shareable invitations with expiry |
| `Message` | Pool-wide group chat |
| `DirectMessage` | Private 1:1 member messages scoped to a pool |
| `Discussion` | Threaded pool discussions and announcements |
| `DiscussionMention` | `@mentions` within discussions |
| `DiscussionReadReceipt` | Per-user discussion read state |
| `AuditLog` | Persistent security activity and financial audit trail |
| `Reminder` | Scheduled and sent payment reminders |
| `NotificationPreference` | Per-user notification preferences |

## Operations & Key Trade-Offs

- **Self-hosted production ops:** Runs behind HTTPS on Linux (`juntas-seguras.service` via systemd), Dockerized MongoDB bound to `127.0.0.1:27017`, a daily `juntas-seguras-reminders.timer` calling `/api/cron/reminders` with `CRON_SECRET`, automated nightly `mongodump` backups, and `/api/health` checking MongoDB connectivity and latency.
- **Zero-custody P2P over card processing:** Real community ROSCAs rely on existing P2P apps; keeping settlement off-platform avoids PCI-DSS scope, platform fees, and money-transmitter licensing while delivering transparent tracking and accountability.
- **Production fail-closed startup:** `instrumentation.ts` runs `validateEnvVarsOrThrow()` on boot — requiring `CRON_SECRET`, valid email transport (Resend or SMTP), and blocking `DEMO_ACCOUNT_EMAIL` in production so MFA bypasses cannot be accidentally deployed.
