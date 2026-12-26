# ScriptShot — One-Page Product & Engineering Write-Up

**Author:** Shivam (Product Engineering Intern Assignment — GoStudio.ai)  
**Stack:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, `@fal-ai/client@1.11.0-alpha.4`, `localStorage`

---

## 1. User Problems Focused On

Creative generation tools often force first-time users to juggle model pickers, cryptic parameters, and blank prompt boxes before seeing a single result. ScriptShot focuses on four core user problems:

1. **Blank-page friction** — first-time users shouldn't have to guess what to ask or which model to pick.
2. **Opaque long-running tasks** — image and video jobs take seconds to minutes; users need clear live progress and a reliable way to stop a run they no longer want.
3. **Ambiguous creative briefs** — instead of burning credits on the wrong guess, the agent should ask quick clarifying questions or request approval right inside the thread.
4. **Iterative refinement** — creators rarely get the final shot on try #1; reusing a previous output (`fal.input_artifact`) or attaching a reference file should take one click.

---

## 2. What I Chose for Version 1 (and Why)

I intentionally scoped V1 to a lean, end-to-end working studio with zero database/auth overhead:

- **Snapshot-based streaming chat thread** — immediate feedback using `agent.stream()` over NDJSON.
- **Strict 6-model allowlist (image-only V1):** Enforced server-side in `src/lib/models.ts` and `POST /api/chat` (`fal-ai/flux/schnell`, `fal-ai/flux/dev`, `google/nano-banana-2.1`, `openai/gpt-image-2`, `google/nano-banana-2.1/edit`, `openai/gpt-image-2/edit`). Video generation is intentionally deferred to V2.
- **Zero-database login gate (`LoginScreen` + HMAC cookie):** Protects the live link and every `/api/*` route using `DEMO_USERNAME` / `DEMO_PASSWORD` with constant-time `crypto.timingSafeEqual` verification and an `HttpOnly`, `SameSite=Lax` signed cookie — keeping `FAL_KEY` credits safe without adding Postgres or auth SaaS overhead.
- **Media cards (Image) with Lightbox, Download & "Refine this"** — makes generated assets immediately usable and iterable via `fal.input_artifact`, automatically switching the composer to an authorized edit model.
- **Live progress card + explicit Cancel** — shows the active operation/activity label and calls `agent.responses.cancel()` so cancelling actually stops billed server work.
- **Inline questions & approvals (`pending_inputs`)** — renders both `clarification` (option chips + optional text) and `approval` (Approve/Reject) requests without leaving the chat flow.
- **Reference attachments (local upload + URL)** — `/api/upload` uploads local media through `fal.storage.upload` server-side so `FAL_KEY` never leaves the server.
- **Lightweight session history (`localStorage` + `conversation_id`)** — lets users revisit past sessions without requiring login or Postgres.
- **First-time UX, graceful failures & cost badge** — starter prompt chips, retry buttons, partial artifacts preserved even on failed runs, and a billed-cost badge via `generationSummary`.

---

## 3. What I Left for Version 2 (Priority Order)

1. **Model selection controls** — gives power users control over quality, speed, and cost per image/video task.
2. **Saved skills (one-click recipes)** — lets repeat creators run consistent brand/style workflows without re-prompting every time.
3. **OpenUI dynamic forms** — replaces simple text/button prompts with structured inputs for complex creative briefs.
4. **User login + Postgres database** — syncs conversations, media libraries, and usage limits across devices with per-user isolation.
5. **Audio & 3D generation UX** — adds dedicated audio players and interactive 3D viewers beyond image and video.
6. **Rate limiting & spend caps for public demos** — protects the owner's API credits on a publicly shared live URL.

---

## 4. What I Learned (Including fal Agent SDK Alpha Learnings)

Inspecting the actual TypeScript definitions in `@fal-ai/client@1.11.0-alpha.4` surfaced several important details that shaped the architecture:

- **Snapshots, not token deltas:** `agent.stream()` and `agent.responses.stream()` emit complete `AgentResponseView` snapshots. Appending `output_text` would duplicate text; replacing state on every snapshot is both simpler and bug-free.
- **Explicit serialization of derived views:** Fields like `output_text`, `artifacts`, `final_artifacts`, and `pending_inputs` are derived on `AgentResponseView`. Explicitly copying them inside `serializeSnapshot()` prevents `JSON.stringify` from dropping them over HTTP NDJSON.
- **Abort ≠ Cancel:** Aborting a `fetch` or closing an HTTP stream only stops local observation. A dedicated `POST /api/chat/cancel` route calling `agent.responses.cancel(responseId)` is mandatory to halt server execution.
- **Exact `answer()` signature:** `agent.responses.answer(id, { input_request_id, answer })` takes a discriminated union (`kind: "answers"` or `kind: "approval"`) and returns the updated snapshot; if `!isAgentStopped(answered)`, we immediately reconnect via `agent.responses.stream(id)`.
- **Partial results on failure:** A `failed` or `incomplete` response can still contain usable generated artifacts, so the UI renders `snapshot.artifacts` independently of `snapshot.error`.
- **Clean server/client boundary:** Creating the fal client lazily inside `getFalClient()` keeps `FAL_KEY` strictly server-side and allows production builds (`next build`) to succeed cleanly even when the key is only injected at runtime.
- **Dashboard preset mismatch (alpha quirk):** While the docs specify selecting an `AGENT` preset, the current fal dashboard UI does not show a standalone `AGENT` preset radio button — and selecting `Custom` with `AGENT → Grants: CREATE` still returned `403: This API key requires the AGENT preset permissions`. Switching to the `Full access` preset cleared the permission check immediately and surfaced `403: Account is locked` due to a `$0.00` balance. I added plain-language recovery hints for both errors directly in `ChatMessage.tsx`.
