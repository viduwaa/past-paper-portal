# 📚 FOT Past Papers Portal

![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Upstash Redis](https://img.shields.io/badge/Upstash_Redis-00B86B?style=for-the-badge&logo=redis&logoColor=white)
![Cloudflare Pages](https://img.shields.io/badge/Cloudflare_Pages-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)

A responsive, open-source web portal for accessing **Rajarata University Faculty of Technology (FOT)** past examination papers and calculating GPA. Built with the Next.js App Router and deployed on Cloudflare Pages. The Edge runtime talks to Postgres through a self-hosted Supabase PostgREST API.

## ✨ Features

- **🔍 Advanced Search & Filtering**: Instantly search by title, subject code, department, study year, and semester.
- **🛡️ Secure & Resilient**: Every API route is protected by a Cloudflare WAF rate-limiting rule at the edge.
- **🧮 GPA Calculator**: Highly customized semester-wise GPA tracking tool specifically built for FOT grading standards.
- **📱 Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices.
- **🌙 Dark/Light Theme**: Native theme toggling integration for comfortable late-night studying.
- **🎨 Modern UI/UX**: Built heavily utilizing Shadcn/UI primitives, Radix UI, and Framer Motion animations.
- **⚡ Edge Optimized**: Deployed on Cloudflare Pages. Every route runs on the Edge runtime and reads Postgres over HTTP.

---

## 🛠️ Tech Stack

- **Framework**: Next.js 15 (React 19), TypeScript
- **Styling**: Tailwind CSS, Shadcn UI (Radix)
- **Animations**: Framer Motion
- **Database**: PostgreSQL, reached at runtime through self-hosted Supabase (PostgREST, `@supabase/supabase-js`)
- **Direct SQL**: Node scripts in `scripts/` only, via the `postgres` package and `POSTGRES_URL`
- **Cache**: Upstash Redis (paper catalogue and Drive metadata), plus a short in-isolate memo
- **File storage**: Google Drive for community uploads awaiting review
- **Rate limiting**: Cloudflare WAF at the edge, plus a daily upload cap stored in Postgres
- **Deployment**: Cloudflare Pages via `@cloudflare/next-on-pages`

---

## 🏗️ Architecture

Production is a Cloudflare Pages site built with `pnpm run pages:build` (`@cloudflare/next-on-pages`) and deployed with `pnpm run pages:deploy`. Every route uses the Edge runtime.

The Edge runtime cannot bundle TCP Postgres drivers. `postgres.js` and `@vercel/postgres` pull in Node builtins (`net`, `tls`, `crypto`, `stream`) that Next.js will not ship in an edge bundle. Runtime queries therefore go over HTTP to a self-hosted Supabase PostgREST API. `lib/supabase.ts` holds that client and is what the catalogue, submissions, the contributors wall, and stats call. It uses the service-role key, which bypasses row-level security, so that key stays server-side.

`POSTGRES_URL` is still a direct Postgres connection, but only the Node scripts under `scripts/` use it (schema setup, the contributions migration, paper import). Those scripts are not part of the deployed Worker.

Upstash Redis caches the paper catalogue (`lib/cache.ts`) and Drive access tokens and folder ids (`lib/drive.ts`). Each isolate also keeps the catalogue in memory for 120 seconds, so a burst of browsing does not re-read Redis. Usage tracking stays off unless `NEXT_PUBLIC_STATS_ENABLED` is `true`. Burst rate limiting is a Cloudflare WAF rule, not application code. Community PDFs live in Google Drive; the app authenticates with an OAuth refresh token (`drive.file` scope) and publishes a paper only after a reviewer approves it.

---

## 🚀 Getting Started (Local Development)

### Prerequisites
- [Node.js](https://nodejs.org/en/) and pnpm
- A Postgres database with [Supabase](https://supabase.com/docs/guides/self-hosting) (PostgREST) in front of it
- An [Upstash Redis](https://upstash.com/) database for the paper catalogue cache
- For paper uploads: a Google Cloud OAuth client and a Drive account (see Maintainer setup below)

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/viduwaa/past-paper-portal.git
   cd past-paper-portal
   ```

2. **Install dependencies:**
   ```bash
   pnpm install
   ```

3. **Set up environment variables:**
   Copy `.env.example` to `.env`. The app needs these at runtime:
   ```env
   # PostgREST. Server-side only — the service-role key bypasses RLS.
   SUPABASE_URL="http://your-supabase-host:8000"
   SUPABASE_SERVICE_ROLE_KEY="your_service_role_key"

   # Direct connection for scripts/ only. The deployed app does not use it.
   POSTGRES_URL="postgresql://user:password@host:6543/postgres?sslmode=require"

   UPSTASH_REDIS_REST_URL="https://your-upstash-url.upstash.io"
   UPSTASH_REDIS_REST_TOKEN="your_upstash_token"

   # Usage tracking kill switch (build-time — needs a redeploy to flip).
   NEXT_PUBLIC_STATS_ENABLED="false"
   ```
   Drive credentials, the cleanup secret, and the IP-hash peppers are documented in `.env.example`. On Cloudflare Pages, set the same values under **Settings → Environment variables** for both Production and Preview. Anything prefixed `NEXT_PUBLIC_` is inlined at build time, so changing it needs a redeploy. Other variables are read at runtime.

4. **Initialize the database:**
   Apply `database-setup.sql` to the Postgres instance `POSTGRES_URL` points at. It creates the catalogue, feedback, submission, contributor, and stats tables. On a database created before the contributions feature, also run:
   ```bash
   node --env-file=.env scripts/migrate-contributions.mjs
   ```

5. **Start the Development Server:**
   ```bash
   pnpm run dev
   ```
   Visit [http://localhost:3000](http://localhost:3000) to view the portal.

---

## 📊 Upstash Redis quota

The free tier allows **500,000 commands per month**, and Upstash bills a
Lua script as one command *plus one for every internal `redis.call` it
makes*. See `docs/adr/0004-upstash-bills-eval-internals.md`.

Only the paper catalogue cache runs on Redis now (`lib/cache.ts` and
`lib/drive.ts`). It reads at most once per 120 seconds per isolate, which
fits comfortably inside the free tier.

Two things deliberately do **not** run on Redis, because they were what
exhausted the quota:

- **Usage tracking** — presence heartbeats, the live badge, the view/open
  counters and the `/stats` dashboard. Together they cost ~31 billed
  commands per minute per open tab, and the free tier only affords
  ~11.6/min. Tracking is behind `NEXT_PUBLIC_STATS_ENABLED` (default
  `false`); with it off, `lib/presence.ts` returns empty results without
  ever constructing a Redis client.
- **Rate limiting** — handled at the edge instead. See below.

When the quota is exhausted every Redis command fails, including `PING`.
The site keeps working — the catalogue falls back to PostgREST on every
request — but it is slower until the monthly reset.

### Edge rate limiting

Cloudflare dashboard → **Security → WAF → Rate limiting rules**. The free
plan includes one rule:

| Field | Value |
|---|---|
| Expression | `(http.request.uri.path matches "^/api/")` |
| Requests | `60` per `10 seconds`, per IP |
| Action | Block for `10 seconds` |

This runs before the Worker, so it costs no Redis commands and cannot be
bypassed by the application failing open. It is configured in the
dashboard, not in this repository — if you redeploy the project elsewhere,
recreate it.

The upload endpoint keeps its own authoritative daily limit in Postgres
(`countAttemptsToday` in `lib/submissions.ts`), which counts attempts even
when they fail, so a Drive outage cannot be used to hammer the Drive API.

## 🤝 Contributing

This is a totally open-source project aimed at helping RUSL FOT students. If you have past papers, or want to enhance the site's code, we welcome your PRs!

### Adding New Past Papers

Use the **Contribute** page in the site's navigation. Upload a PDF and
fill in the subject, study year, semester and exam year it belongs to.

- PDFs only, up to 10 MB.
- Every submission is **reviewed before it is published** — you will see
  your paper on the site once a maintainer approves it.
- You can add your name and/or GitHub username to be credited on the
  [Contributors page](https://past-paper-portal.pages.dev/contributors).
  Both are optional; leave them blank to stay anonymous.
- Up to 20 submissions a day. Unreviewed submissions expire after 30 days.

Contributions are credited on the Contributors wall, which lists both
paper contributions and code contributions to this repository.

#### Maintainer setup

The upload flow talks to Google Drive on the server. To run it you need:

1. A Google Cloud project with the Drive API enabled and an OAuth client
   of type **Web application**.
2. The consent screen published in **Production** status with the
   `drive.file` scope. An app left in **Testing** issues refresh tokens
   that expire after seven days, which silently breaks uploads.
3. A refresh token, obtained by authorising once at
   `https://accounts.google.com/o/oauth2/v2/auth` (with
   `access_type=offline&prompt=consent`) and exchanging the returned code
   at `https://oauth2.googleapis.com/token` with
   `grant_type=authorization_code`.
4. These Cloudflare Pages environment variables — see `.env.example`
   for the full list:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REFRESH_TOKEN`
5. A `Contributions/` folder in the same Drive account, with a `Pending/`
   subfolder shared with the reviewers' email addresses, and a
   `Rejected/` subfolder.
6. `CLEANUP_SECRET` — a shared secret for the daily expiry job, matching
   the `CLEANUP_SECRET` GitHub Actions secret.
7. `SUBMISSIONS_PEPPER` — a salt for hashing submitter IPs.

Apply the database changes with:

```bash
node --env-file=.env scripts/migrate-contributions.mjs
```

### Contributing Code
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📁 Project Structure

```
past-paper-portal/
├── app/                          # Next.js App Router (Edge runtime)
│   ├── api/                      # Papers, contribute, review, stats, feedback
│   ├── _components/              # Shared React UI
│   ├── contribute/               # Community upload form
│   ├── contributors/             # Contributors wall
│   ├── gpa-calculator/           # GPA calculator
│   ├── admin/                    # Submission review
│   └── page.tsx                  # Catalogue
├── components/
│   └── ui/                       # Shadcn/UI primitives
├── data/                         # Seed and static data
├── docs/adr/                     # Architecture decisions
├── lib/                          # Supabase client, catalogue, cache, Drive, submissions
├── scripts/                      # Node-only SQL migrations and imports (POSTGRES_URL)
├── public/                       # Static assets
├── database-setup.sql            # Postgres schema
├── .env.example                  # Every environment variable the app reads
└── package.json
```

---

## 🚨 Important Notice

**Paper Privacy:** Many of the physical papers hosted on the associated drive domains can **only be viewed with a valid tec.rjt.ac.lk domain email**. You need to use your university active student email to access them successfully.

---

**Created with ❤️ for FOT students by [viduwaa](https://github.com/viduwaa)**
