# ScriptShot

A ChatGPT-style AI creative agent web app built on the **fal Agent SDK (alpha)**. Describe what you want to create, answer clarifying questions when needed, watch live generation progress, and get generated or edited images and videos right inside the chat thread.

---

## Version 1 — Shipped (Image-Only Studio)

1. **Streaming chat thread** — streams NDJSON snapshots from `agent.stream()` and replaces UI state cleanly on each snapshot (never appends `output_text`).
2. **Authorized 6-model selector (server-enforced allowlist)** — users can switch between the 4 text-to-image models and 2 image-editing models (auto-switching to edit when attaching an image or clicking **Refine this**):
   - Text-to-image: `fal-ai/flux/schnell` (default), `fal-ai/flux/dev`, `google/nano-banana-2.1`, `openai/gpt-image-2`
   - Image editing: `google/nano-banana-2.1/edit`, `openai/gpt-image-2/edit`
3. **Protected live-link login gate** — HMAC-signed HTTP-only session cookie protecting the UI and every `/api/*` route using `DEMO_USERNAME` / `DEMO_PASSWORD` (no database needed).
4. **Rich media & progress cards** — images open in a lightbox with **Download** and **Refine this** (`fal.input_artifact`); active runs show a live progress card with an explicit **Cancel** button (`agent.responses.cancel()`).
5. **Human-in-the-loop questions & approvals** — renders `response.pending_inputs` inline (single/multi-select clarifications with optional free text, and Approve/Reject prompts) and resumes the same response via `agent.responses.answer()`.
6. **Reference attachments** — upload local reference images through `/api/upload` (`fal.storage.upload`, keeping `FAL_KEY` private) or attach an external `http(s)` image URL.
7. **Lightweight conversation history** — collapsible sidebar to start a new session, list past chats, and reopen them (`localStorage` + `agent.conversations.items.list()`).
8. **First-time UX, graceful failures & cost badge** — starter prompt chips, actionable error recovery hints, one-click **Retry**, partial artifacts kept on failure, and billed USD cost via `agent.conversations.generationSummary(conversationId)`.

## Version 2 — Planned (Priority Order)

1. **Video generation UX** — add video models and inline playback controls once video-enabled keys are available.
2. **Saved skills (one-click recipes)** — let repeat creators reuse brand/style workflows without re-prompting every time (`agent.skills`).
3. **OpenUI dynamic forms** — replace basic text/button prompts with richer structured inputs for complex creative briefs.
4. **User accounts + Postgres database** — sync conversations, media libraries, and per-user quotas across devices.
5. **Audio & 3D generation UX** — add dedicated audio waveforms/players and interactive 3D viewers.
6. **Per-user rate limiting & spend caps** — enforce strict per-session quotas on public deployments.

---

## Requirements

- **Node.js `22.22+`** (required by `@fal-ai/client@1.11.0-alpha.4`)
- **fal API key** with the **AGENT** permission preset ([fal.ai/dashboard/keys](https://fal.ai/dashboard/keys))

## Environment Variables

| Variable         | Required | Where | Description |
| ---------------- | -------- | ----- | ----------- |
| `FAL_KEY`        | Yes      | Server only (`.env.local` / Vercel env) | fal API key. Never exposed to the browser. |
| `DEMO_USERNAME`  | Recommended (required for live links) | Server only | Login ID for accessing the hosted studio and protected `/api/*` routes. |
| `DEMO_PASSWORD`  | Recommended (required for live links) | Server only | Password for accessing the hosted studio and protected `/api/*` routes. |
| `SESSION_SECRET` | Optional | Server only | Secret string used to HMAC-sign session cookies (defaults to a derived server-side hash if omitted). |

## Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure your server-side fal API key
cp .env.example .env.local
# Edit .env.local and set FAL_KEY=your_agent_key

# 3. (Optional) Run the standalone SDK smoke test first
npm run smoke-test

# 4. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Production Build

```bash
npm run build
npm start
```

## Live Deployment Notes

When deploying to Vercel (or another Node.js 22 host):
- Set `FAL_KEY` as a **server-side environment variable** (never prefix with `NEXT_PUBLIC_`).
- Ensure the runtime is set to **Node.js 22**.
- Because V1 has no authentication or rate limiting, consider setting a spend cap directly on your fal account when sharing a public demo link.

## Architecture Overview

```
src/
├── lib/
│   ├── fal.ts                 # Server-only fal client, snapshot serializer & NDJSON helper
│   ├── types.ts               # Shared TypeScript types for API <-> UI
│   ├── storage.ts             # localStorage helpers for conversation list
│   └── conversationMapper.ts  # Reconstructs chat turns from persisted SDK items
├── app/
│   ├── page.tsx               # Entry page rendering StudioApp
│   └── api/
│       ├── chat/route.ts             # POST: agent.stream() -> NDJSON snapshots
│       ├── chat/answer/route.ts      # POST: responses.answer() + resumed stream
│       ├── chat/cancel/route.ts      # POST: responses.cancel()
│       ├── upload/route.ts           # POST: validated server upload -> fal.storage
│       └── conversations/[id]/route.ts # GET: conversation items + cost summary
└── components/
    ├── StudioApp.tsx          # Main workspace state & NDJSON stream consumer
    ├── Sidebar.tsx            # Session list & New session button
    ├── ChatMessage.tsx        # User bubbles + assistant snapshot rendering
    ├── MediaCard.tsx          # Image lightbox / inline video / Download / Refine
    ├── ProgressCard.tsx       # Live operation progress & explicit Cancel button
    ├── PendingInputCard.tsx   # Inline clarification questions & approvals
    └── PromptComposer.tsx     # Prompt box, upload button, URL attach & refine chip
```

## Important SDK Notes

- **Snapshot replacement:** `agent.stream()` and `agent.responses.stream()` emit complete response snapshots, not token deltas. The UI replaces the turn's `snapshot` on every line.
- **Explicit server cancellation:** Aborting a `fetch` or closing a stream only stops local observation. Clicking **Cancel** calls `POST /api/chat/cancel`, which invokes `agent.responses.cancel(responseId)`.
- **Derived getters serialization:** `serializeSnapshot()` explicitly copies `output_text`, `artifacts`, `final_artifacts`, and `pending_inputs` before JSON-stringifying each NDJSON line so no derived getters are dropped.
- **API key preset troubleshooting:** If the fal dashboard does not list a standalone `AGENT` preset and a `Custom` key returns `403: This API key requires the AGENT preset permissions`, create a key with **`Full access`** and ensure your account has a positive credit balance (otherwise fal returns `403: Account is locked`).
- **Health check endpoint:** `GET /api/health` returns `{ ok, falKeyConfigured, nodeVersion }` without ever exposing your secret key.
