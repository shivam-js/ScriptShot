# ScriptShot

**An AI creative studio built on the fal Agent SDK (alpha)** — describe an image or edit, answer clarifying questions inline, watch live generation progress, and iterate inside a single chat thread.

**Built by [Shivam Prasad](https://github.com/shivam-js)** · GoStudio.ai Product Engineering Intern Assignment

[![Live Demo](https://img.shields.io/badge/Live_Demo-script--shot--delta.vercel.app-7c5cff?style=flat-square)](https://script-shot-delta.vercel.app/)
[![GitHub Repo](https://img.shields.io/badge/GitHub-shivam--js%2FScriptShot-181717?style=flat-square&logo=github)](https://github.com/shivam-js/ScriptShot)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-22.22%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)

> **Live App:** https://script-shot-delta.vercel.app/ *(protected with a reviewer login ID & password — see [Environment Variables](#environment-variables) to configure your own).*
> **One-Page Write-Up:** See [`WRITEUP.md`](./WRITEUP.md) for product decisions, trade-offs, and fal Agent SDK learnings.

---

## Version 1 — Shipped (Image-Only Studio)

1. **Streaming chat thread** — streams NDJSON snapshots from `agent.stream()` and replaces UI state cleanly on each snapshot (never appends `output_text`).
2. **Authorized 6-model selector (server-enforced allowlist)** — pick between 4 text-to-image models and 2 image-editing models (auto-switches to **Nano Banana Edit** when attaching an image or clicking **Refine this**):
   - **Text-to-image:** `fal-ai/flux/schnell` *(default)*, `fal-ai/flux/dev`, `google/nano-banana-2.1`, `openai/gpt-image-2`
   - **Image editing:** `google/nano-banana-2.1/edit`, `openai/gpt-image-2/edit`
3. **Protected live-link login gate** — HMAC-signed, `HttpOnly`, `SameSite=Lax` session cookie protecting the studio UI and every protected `/api/*` route via `DEMO_USERNAME` / `DEMO_PASSWORD` (zero database needed).
4. **Rich media & progress cards** — generated images open in a fullscreen lightbox with **model badge**, **Download**, and **Refine this** (`fal.input_artifact`); active runs display a live progress card with an explicit **Cancel** button (`agent.responses.cancel()`).
5. **Human-in-the-loop questions & approvals** — renders `response.pending_inputs` inline (single/multi-select clarifications with optional free text, plus Approve/Reject prompts) and resumes the same response via `agent.responses.answer()`.
6. **Reference attachments** — upload local reference images through `/api/upload` (`fal.storage.upload`, keeping `FAL_KEY` strictly server-side) or attach an external `http(s)` image URL.
7. **Lightweight conversation history** — collapsible sidebar to start a new session, list past chats, and reopen them (`localStorage` + `agent.conversations.items.list()`).
8. **First-time UX, graceful failures & cost badge** — starter prompt chips, plain-language error recovery hints, one-click **Retry**, partial artifacts kept visible on failure, and billed USD cost via `agent.conversations.generationSummary(conversationId)`.

## Version 2 — Planned (Priority Order)

1. **Video generation UX** — add video models and inline playback controls once video-enabled API keys are available.
2. **Saved skills (one-click recipes)** — let repeat creators reuse brand/style workflows without re-prompting every time (`agent.skills`).
3. **OpenUI dynamic forms** — replace simple text/button prompts with structured forms for complex creative briefs.
4. **User accounts + Postgres database** — multi-user signup, cross-device conversation sync, media library, and per-user quotas.
5. **Audio & 3D generation UX** — add dedicated audio waveforms/players and interactive 3D viewers.
6. **Per-user rate limiting & spend caps** — enforce strict per-session usage limits on publicly shared deployments.

---

## Authorized Models (V1 Allowlist)

Requests for any model outside this list are rejected server-side with `400 Bad Request` in [`src/lib/models.ts`](./src/lib/models.ts) and [`src/app/api/chat/route.ts`](./src/app/api/chat/route.ts).

| Model ID | Label | Task | Notes |
| --- | --- | --- | --- |
| `fal-ai/flux/schnell` | FLUX Schnell | Text-to-image | Default — fastest & lowest cost |
| `fal-ai/flux/dev` | FLUX Dev | Text-to-image | Higher detail & prompt adherence |
| `google/nano-banana-2.1` | Nano Banana 2.1 | Text-to-image | Versatile creative generation |
| `openai/gpt-image-2` | GPT Image 2 | Text-to-image | Strong text rendering & compositions |
| `google/nano-banana-2.1/edit` | Nano Banana 2.1 Edit | Image editing | Auto-selected on image attach / **Refine this** |
| `openai/gpt-image-2/edit` | GPT Image 2 Edit | Image editing | Precision edits on attached images |

---

## Tech Stack & Requirements

- **Runtime:** **Node.js `22.22+`** (required by `@fal-ai/client@1.11.0-alpha.4`)
- **Framework:** Next.js `15` (App Router) + React `19` + TypeScript `5.8`
- **Styling:** Tailwind CSS `v4` + `lucide-react`
- **AI SDK:** `@fal-ai/client@1.11.0-alpha.4` (fal Agent SDK alpha)
- **Persistence:** Browser `localStorage` + fal Agent built-in `conversation_id`
- **Auth:** Built-in Node `crypto` (`timingSafeEqual` + HMAC-SHA256 signed `HttpOnly` cookie)
- **Hosting:** Vercel

## Environment Variables

| Variable | Required | Where | Description |
| --- | --- | --- | --- |
| `FAL_KEY` | Yes | Server only (`.env.local` / Vercel env) | fal API key. Never prefix with `NEXT_PUBLIC_` and never commit. |
| `DEMO_USERNAME` | Recommended *(required for live links)* | Server only | Login ID required to access the studio UI and protected `/api/*` routes. |
| `DEMO_PASSWORD` | Recommended *(required for live links)* | Server only | Password required to access the studio UI and protected `/api/*` routes. |
| `SESSION_SECRET` | Optional | Server only | Random secret string for HMAC-signing session cookies. |

> When `DEMO_USERNAME` and `DEMO_PASSWORD` are unset locally, dev mode stays open for fast iteration. When both are set (such as on Vercel), the login screen is enforced automatically and unauthenticated API calls return **`401 Unauthorized`**.

---

## Local Setup

```bash
# 1. Clone the repository
git clone https://github.com/shivam-js/ScriptShot.git
cd ScriptShot

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env.local
# Edit .env.local and add FAL_KEY (plus DEMO_USERNAME, DEMO_PASSWORD, SESSION_SECRET if testing login)

# 4. (Optional) Run the standalone SDK smoke test (uses fal-ai/flux/schnell)
npm run smoke-test

# 5. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Check [http://localhost:3000/api/health](http://localhost:3000/api/health) to confirm `falKeyConfigured: true` and `authEnabled`.

## Production Build & Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
npm start
```

---

## API Routes

| Route | Method | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/health` | `GET` | Public | Returns `{ ok, falKeyConfigured, authEnabled, nodeVersion }` (never exposes secrets) |
| `/api/auth/session` | `GET` | Public | Reports whether login is required and if the current browser is signed in |
| `/api/auth/login` | `POST` | Public | Verifies credentials in constant time and sets the signed `HttpOnly` session cookie |
| `/api/auth/logout` | `POST` | Public | Clears the session cookie |
| `/api/chat` | `POST` | Protected | Validates model allowlist, calls `agent.stream()`, streams NDJSON snapshots |
| `/api/chat/answer` | `POST` | Protected | Calls `agent.responses.answer()` and streams resumed snapshots |
| `/api/chat/cancel` | `POST` | Protected | Calls `agent.responses.cancel(responseId)` to stop server-side execution |
| `/api/upload` | `POST` | Protected | Validates file size (25 MB) & MIME type, uploads via `fal.storage.upload` |
| `/api/conversations/[id]` | `GET` | Protected | Loads persisted conversation items and `generationSummary` cost data |

---

## Folder Structure

```text
ScriptShot/
├── .env.example                  # Environment variable template (committed)
├── README.md                     # Project overview, V1/V2 scope, setup & architecture
├── WRITEUP.md                    # One-page product & engineering write-up
├── scripts/
│   └── smoke-test.mts            # Standalone fal Agent SDK smoke test (flux/schnell)
└── src/
    ├── lib/
    │   ├── auth.ts               # Constant-time login verification & HMAC session cookies
    │   ├── models.ts             # Strict 6-model allowlist (4 generate + 2 edit)
    │   ├── fal.ts                # Lazy server-only fal client, snapshot serializer & NDJSON helper
    │   ├── types.ts              # Shared TypeScript contracts for UI <-> API
    │   ├── storage.ts            # localStorage helpers for recent session list
    │   └── conversationMapper.ts # Reconstructs chat turns & thumbnails from SDK history
    ├── app/
    │   ├── layout.tsx            # Root layout, fonts (Inter / JetBrains Mono) & metadata
    │   ├── globals.css           # Dark creative studio design tokens & animations
    │   ├── page.tsx              # Entry page rendering StudioApp
    │   └── api/
    │       ├── health/route.ts
    │       ├── auth/{login,logout,session}/route.ts
    │       ├── chat/route.ts
    │       ├── chat/answer/route.ts
    │       ├── chat/cancel/route.ts
    │       ├── upload/route.ts
    │       └── conversations/[id]/route.ts
    └── components/
        ├── StudioApp.tsx         # Workspace state, auth gate, NDJSON stream consumer & cost badge
        ├── LoginScreen.tsx       # Reviewer Login ID & Password screen
        ├── Sidebar.tsx           # Session list, New session & Sign out
        ├── ChatMessage.tsx       # User bubbles, assistant snapshots, errors & recovery hints
        ├── MediaCard.tsx         # Image lightbox, model pill, Download & Refine this
        ├── ProgressCard.tsx      # Live running operation progress & Cancel button
        ├── PendingInputCard.tsx  # Inline clarification questions & approval prompts
        └── PromptComposer.tsx    # Prompt bar, upload, URL attach, model selector & refine chip
```

---

## Key fal Agent SDK (Alpha) Learnings

- **Snapshot replacement, not token deltas:** `agent.stream()` and `agent.responses.stream()` emit complete `AgentResponseView` snapshots. Replacing state on each line avoids duplicated text.
- **Explicit serialization of derived views:** `serializeSnapshot()` explicitly copies `output_text`, `artifacts`, `final_artifacts`, and `pending_inputs` before JSON-stringifying each NDJSON line so getters are never dropped.
- **Abort ≠ server cancel:** Aborting a `fetch` only stops local stream observation; clicking **Cancel** explicitly calls `agent.responses.cancel(responseId)`.
- **Prompt content-screen quirk:** Bracketed override instructions inside user prompts trigger fal's prompt-injection screen; text-to-image models are pinned natively via `generation_settings_overrides.preferredModels`, while edit models use harmless natural phrasing that is stripped when reloading session history.
- **Partial results on failure:** Failed/incomplete responses can still contain usable artifacts, so `MediaCard` renders independently of `snapshot.error`.
- **Dashboard preset mismatch:** On some accounts the fal dashboard does not show a standalone `AGENT` preset radio button; a `Custom` key returned `403: This API key requires the AGENT preset permissions`, whereas `Full access` passed permission checks (and a `$0.00` balance returns `403: Account is locked`).

---

## Security Notes

- `FAL_KEY`, `DEMO_USERNAME`, `DEMO_PASSWORD`, and `SESSION_SECRET` are strictly server-side environment variables and are never sent to browser code.
- `.env.local` is gitignored and never committed to the repository.
- Hosted live deployments are gated behind `LoginScreen` and HTTP-only signed cookies to protect API credits.

---

<p align="center">
  Built with care by <strong><a href="https://github.com/shivam-js">Shivam Prasad</a></strong>
</p>
