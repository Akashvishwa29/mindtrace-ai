# MindTrace AI — Socratic Binary Search Learning Companion

> **Teach, Don't Tell.** Built for PromptWars × PW IOI.

MindTrace AI is an interactive AI learning companion that guides learners to discover how Binary Search works through Socratic questioning, misconception detection, and progressive hints—rather than giving away answers.

## Key Features

- **Thinking Canvas:** Interactive Binary Search array `[3, 8, 12, 17, 23, 31, 38, 42, 56]` (target `31`) with learner-controlled `low`, `mid`, and `high` predictions per iteration and zero premature correctness feedback. Written explanations work standalone.
- **Misconception Engine:** Uses Gemini free-tier structured JSON output to diagnose specific reasoning errors (e.g., linear scan confusion, missing boundary updates) and generate targeted Socratic hints.
- **Application-Enforced Tutoring Flow:** Strictly enforces 3 learner turns, 2 progressive hints max, 1 neutral clarification max (Turn 1 only; caps hints to 1 if used), official labels (`Demonstrated Understanding`, `Developing`, `Getting Started`), and immediate `Start New Run` reset.
- **Reasoning DNA:** Completed-run evidence map across 5 Binary Search checkpoints (`Demonstrated`, `Incorrect`, `Missing`) with evidence-based feedback and one personalized next step.
- **Reasoning Replay:** Animated timeline of learner attempts and guidance, plus an official animated Binary Search trace unlocked only when authorized.
- **Multilingual Support:** Supports English, हिन्दी (Hindi), and Hinglish.

## Tech Stack

- **Framework:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, Framer Motion
- **AI:** Google Gemini Free-Tier API (`gemini-3.5-flash-lite` with `gemini-3.8-flash` fallback) via server-side `fetch` + Zod validation
- **Testing:** Vitest

## Setup Instructions

```bash
npm install
```

Create `.env.local` in the project root:

```env
GEMINI_API_KEY=your_gemini_free_tier_api_key
```

Run development server or tests:

```bash
npm run dev     # http://localhost:3000
npm test        # Run Vitest suite
npm run build   # Production build
```

## AI Architecture & Prompt Design

- **Single Structured Request per Turn:** Each valid learner attempt makes one server-side call to Gemini with `responseMimeType: "application/json"` and a strict `responseSchema` returning `assessment`, `misconceptions`, `evidence`, `tutorMessage`, `summaryExplanation`, `nextStep`, and `checkpoints`.
- **Compact Grounded Context:** Only the Binary Search Concept Card, current turn/hint/clarification state, language preference, and compact turn history are sent.
- **Application Control:** The server state machine (`src/lib/tutor-engine.ts`) owns turn counters, hint caps, clarification rules, label assignment, and solution reveal—never trusting the model to enforce limits.
- **Resilient Fallback:** Bounded retry (1 retry on transient error) with a clearly labelled rule-based fallback (`Rule-Based Fallback (Provider Unavailable)`) only if Gemini is unavailable.

## Security & Privacy

- **Server-Side Secrets:** `GEMINI_API_KEY` is read exclusively in server code (`src/lib/gemini.ts`).
- **Tamper-Proof Session State:** Session state is signed with HMAC-SHA256 (`src/lib/security.ts`), preventing client-side counter or state manipulation on stateless serverless functions.
- **Prompt-Injection & Answer-Leakage Guards:** Injection attempts are detected before solution-request matching, consume a turn, and receive neutral redirects. Hints and clarifications are checked against answer-leakage patterns before returning to the client.
- **Duplicate & 4th-Turn Prevention:** Idempotency `requestId` tracking prevents duplicate turn consumption; runs lock after 3 turns or completion.
- **Zero Personal Data:** No login, database, or PII collection.

## Testing

`npm test` executes 12 automated Vitest scenarios covering correct Turn 1, hint progression, partial answers, Turn 1 clarification, Turn 3 solution reveal, Show Solution, empty/off-topic inputs, prompt injection, provider failure/invalid JSON fallback, duplicate submission, 4th-turn blocking, and complete reset.

## Known Limitations

- Idempotency cache is per-instance in-memory, while session state itself is HMAC-signed and stateless across serverless invocations.
- Scope is intentionally restricted to the official Binary Search Concept Card (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`).
