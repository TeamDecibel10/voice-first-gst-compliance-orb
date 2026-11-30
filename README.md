# Bolo GST — Voice-First Inventory Management & GST Compliance

A **voice-first** Inventory Management and GST Compliance mobile & web application built with **React Native (Expo)**, **Supabase**, and **Google Gemini**, inspired by Blinkit's bold, clean visual language.

> **Core philosophy: Voice First, Forms Always Available.**
> Every major business workflow — recording sales, purchases, and expenses, checking stock, answering GST questions, setting reminders, and filing GSTR-1 / GSTR-3B — works through natural voice commands with full review-and-confirm forms always available as an alternative.

---

## Features & Modules

- **Onboarding & GSTIN Linking** — Multi-slide welcome flow, Supabase Auth (Email + Google / Gmail OAuth), offline GSTIN checksum & state-code validation, and store setup.
- **Zero-Config Demo Mode (`Decibel Electronics`)** — Evaluators can tap **Let's Continue Demo** without any `.env` file or API keys to explore a fully populated Bengaluru electronics store with realistic data from January 2026 through the current date (`apps/mobile/src/data/db.json`).
- **Voice Assistant (`Bolo`)** — Floating microphone action button across all tabs. Captures speech via Gemini STT, parses intents via Gemini Chat, speaks replies via Gemini TTS (configurable male/female voices), and supports bill scanning via Gemini Vision and semantic inventory search via Gemini Embeddings. Gracefully falls back to an on-device parser and native forms whenever Gemini credentials are absent.
- **Dashboard** — Monthly & daily sales, estimated profit, expenses, GST payable/credit, stock value, receivables/payables, animated sales vs. purchases bar chart, low-stock alerts, top sellers, upcoming reminders, and recent activity.
- **Inventory Management** — Live stock tracking, automatic stock updates on sales/purchases, quick `+`/`-` stock adjustments, category filters, reorder alerts, item movement history, and HSN/GST rate management.
- **Transactions & Expenses** — Consolidated ledger for Sales, Purchases, and Expenses with search, month/type filters, B2B/B2C GST breakdown (CGST/SGST vs. IGST), and bill scanning.
- **GST Filing** — Period selector, output tax vs. ITC utilisation (following IGST/CGST/SGST set-off order), pre-filing validation checks, B2B & HSN summaries, interactive GST FAQ, and a voice-or-form guided GSTR-1 & GSTR-3B filing workflow with ARN generation.
- **Reminders** — Overdue, this-week, later, and completed reminders for GST due dates, supplier/customer payments, and stock audits, with voice creation and one-tap return filing.
- **Service Handshake Screen** — Controlled by `SHOW_HANDSHAKE_BUTTON=true`. Verifies live connectivity and configuration status for Supabase and every configured Google Gemini model/voice, listing any missing environment variables.
- **Consistent Cross-Platform UX** — Identical design system across Android, iOS, and Web. On Web, the app always renders inside a centered mobile viewport (`430px` max width) regardless of browser window size.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Mobile & Web UI | React Native, Expo, Expo Router, React Native Reanimated, React Native Web |
| Backend & Auth | Supabase (`@supabase/supabase-js`, Email + Google OAuth, RLS-protected JSON workspace) |
| AI Integration | Google Gemini REST API exclusively (STT, Chat, Vision, TTS, Embeddings) |
| Web API & Hosting | Node.js static + API server (Docker) & Vercel Serverless Functions (`api/[...path].mjs`) |
| Package Manager | `pnpm` (monorepo workspace) |
| Containerization | Docker & Docker Compose (multi-stage Alpine build) |

---

## Project Architecture

```text
gst-compliance-engine/
├── .env.example                 # All supported environment variables (with placeholders)
├── Dockerfile                   # Multi-stage build: Expo web export → slim Node runtime
├── docker-compose.yml           # One-command evaluator startup on port 3000
├── package.json                 # Root pnpm workspace scripts
├── pnpm-workspace.yaml          # Workspace definition
├── supabase/
│   └── schema.sql               # One-time SQL setup for Supabase workspaces table + RLS
└── apps/
    └── mobile/                  # Expo app (Android, iOS, Web) + server/API
        ├── api/[...path].mjs    # Vercel serverless API entry point
        ├── server/
        │   ├── index.mjs        # Production Node server (static dist + /api)
        │   ├── router.mjs       # Shared API router (/api/config, /api/handshake, /api/ai/*)
        │   └── lib/
        │       ├── env.mjs      # Runtime env reader & capability detector
        │       └── gemini.mjs   # Google Gemini API client (zero hardcoded models/keys)
        ├── app/                 # Expo Router screens
        │   ├── _layout.tsx      # Root layout, auth guard, centered MobileFrame
        │   ├── index.tsx        # Welcome carousel + Login / Sign Up / Demo / Handshake
        │   ├── auth.tsx         # Supabase Email & Google Auth
        │   ├── onboard-store.tsx# GSTIN linking & business profile setup
        │   ├── handshake.tsx    # External service connectivity test screen
        │   ├── voice.tsx        # Voice-first assistant modal sheet
        │   ├── gst-filing.tsx   # Guided GSTR-1 / GSTR-3B filing flow
        │   ├── profile.tsx      # Store profile, AI capability status & demo reset
        │   ├── (tabs)/          # Home, Inventory, Transactions, GST, Reminders
        │   ├── txn/             # New transaction/expense form & detail view
        │   └── item/            # Item detail & create/edit form
        ├── scripts/
        │   └── generate-db.mjs  # Deterministic generator for Decibel Electronics demo data
        ├── src/
        │   ├── components/      # Blinkit-inspired UI kit, MobileFrame, rows, ItemPicker
        │   ├── config/          # Runtime AppConfig provider
        │   ├── data/db.json     # Populated Decibel Electronics demo store data
        │   ├── lib/             # GSTIN validator, GST/stats calculator, AI client, intent parser
        │   ├── store/           # Auth & Data context providers
        │   ├── theme.ts         # Color palette, typography, spacing, shadows
        │   └── types.ts         # Shared TypeScript interfaces
        └── vercel.json          # Vercel build, rewrite & function configuration
```

---

## Quick Start (Docker — Recommended for Evaluators)

No `.env` file, Supabase account, or Gemini API key is required.

```bash
docker compose up --build
```

Open **http://localhost:3000** in your browser. You will land directly on the welcome screen (rendered in a centered mobile viewport). Tap **Let's Continue Demo** to enter the **Decibel Electronics** store.

To enable the **Handshake** button on the welcome screen while running Docker:

```bash
SHOW_HANDSHAKE_BUTTON=true docker compose up --build
```

To run with your own Supabase and Gemini credentials, copy `.env.example` to `.env`, fill in your values, and run `docker compose up --build`.

---

## Local Development Setup

### Prerequisites

- **Node.js** `>= 20` (LTS recommended)
- **pnpm** `10.x` (`corepack enable && corepack prepare pnpm@10.15.0 --activate` or `npm i -g pnpm`)
- **Docker** & **Docker Compose** (for containerized evaluation)
- **Xcode** (for iOS simulator) / **Android Studio** (for Android emulator) if running native builds

### Installation

```bash
pnpm install
```

### Local Development Commands

```bash
# Start Expo dev server (interactive: press w for web, a for Android, i for iOS)
pnpm dev

# Run directly on Web (dev mode)
pnpm web

# Run TypeScript type check
pnpm typecheck

# Regenerate the Decibel Electronics demo database (optional; db.json is committed)
pnpm seed
```

### Production Web Build & Local Server

```bash
# Export static web bundle to apps/mobile/dist
pnpm build:web

# Serve the production web bundle + /api endpoints on http://localhost:3000
pnpm serve:web
```

> **Note:** When running `pnpm web` (Metro dev server), the `/api/*` backend routes are not mounted on Metro's port, so the app automatically runs in demo/on-device mode unless `EXPO_PUBLIC_API_BASE_URL` points to a running `pnpm serve:web` or Vercel deployment.

---

## Android & iOS Instructions

```bash
# Android (emulator or connected device with USB debugging)
pnpm android

# iOS (macOS with Xcode simulator)
pnpm ios
```

For native builds to use server-side Gemini AI (without embedding `GEMINI_API_KEY` in the mobile binary), deploy the web/API server to Vercel or Docker and set:

```bash
EXPO_PUBLIC_API_BASE_URL=https://your-deployment-url.vercel.app
```

---

## Environment Configuration

Copy `.env.example` to `.env` in the repository root. Every variable is optional — the app detects what is configured at runtime and enables/disables capabilities automatically.

| Variable | Required | Purpose |
|---|---|---|
| `SUPABASE_URL` | Optional | Supabase project URL (enables Login & Sign Up) |
| `SUPABASE_ANON_KEY` | Optional | Supabase public anon key (enables Login & Sign Up) |
| `GEMINI_API_KEY` | Optional | Google Gemini API key (kept server-side, never exposed to clients) |
| `GEMINI_MODEL_STT` | Optional | Gemini model for speech-to-text (e.g. `gemini-2.5-flash`) |
| `GEMINI_MODEL_CHAT` | Optional | Gemini model for conversational intent & Q&A (e.g. `gemini-2.5-flash`) |
| `GEMINI_MODEL_VISION` | Optional | Gemini model for purchase bill scanning (e.g. `gemini-2.5-flash`) |
| `GEMINI_MODEL_TTS` | Optional | Gemini model for text-to-speech (e.g. `gemini-2.5-flash-preview-tts`) |
| `GEMINI_TTS_VOICE_FEMALE` | Optional | Prebuilt Gemini female TTS voice name (e.g. `Kore`) |
| `GEMINI_TTS_VOICE_MALE` | Optional | Prebuilt Gemini male TTS voice name (e.g. `Puck`) |
| `GEMINI_MODEL_EMBED` | Optional | Gemini embedding model for semantic stock search (e.g. `gemini-embedding-001`) |
| `SHOW_HANDSHAKE_BUTTON` | Optional | Set to `true` to show the **Handshake** button on the welcome screen |
| `EXPO_PUBLIC_API_BASE_URL` | Optional | Backend API origin for native Android/iOS builds |

### Supabase Setup (Optional — Full Mode)

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql) to create the RLS-protected `workspaces` table.
3. Under **Authentication → Providers**, enable **Email** and (optionally) **Google** (for Gmail sign-in/sign-up). Add your web URL (e.g. `http://localhost:3000` or your Vercel domain) to **Authentication → URL Configuration → Redirect URLs**.
4. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `.env` or Vercel.

### Google Gemini Setup (Optional — Full AI Mode)

1. Obtain an API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Set `GEMINI_API_KEY` and the `GEMINI_MODEL_*` / `GEMINI_TTS_VOICE_*` variables in `.env` or Vercel.
3. All Gemini calls are proxied through `/api/ai/*` on the server so your API key is never shipped in client-side bundles.

---

## Demo Mode vs. Configured Mode

| Capability | Demo Mode (No `.env`) | Fully Configured Mode |
|---|---|---|
| Welcome screen | **Let's Continue Demo** active; Login & Sign Up disabled | Login, Sign Up (Email + Google), and Demo all active |
| Store data | `Decibel Electronics` (`db.json`, persisted locally in AsyncStorage with Reset option) | Synced per-user in Supabase `workspaces` table |
| Voice assistant | Typed commands & sample chips via on-device intent engine | Live microphone recording → Gemini STT → Gemini Chat → Gemini TTS |
| Bill scanning & semantic search | Hidden gracefully | Active via Gemini Vision & Gemini Embeddings |
| Forms & GST filing | 100% functional | 100% functional |

---

## Vercel Deployment

1. Import this repository in [Vercel](https://vercel.com/new).
2. Set **Root Directory** to `apps/mobile`.
3. `apps/mobile/vercel.json` is preconfigured with the pnpm install, Expo web export (`dist`), SPA rewrites, and serverless API routes (`api/[...path].mjs`).
4. Add any desired environment variables (`SUPABASE_*`, `GEMINI_*`, `SHOW_HANDSHAKE_BUTTON`) in **Project Settings → Environment Variables**.
5. Deploy! The app works immediately in Demo Mode even if no environment variables are set, and automatically activates Auth and Gemini AI when configured.
