# CogniFlow

An adaptive learning engine that detects missing prerequisites, suggests activities, and adjusts the learning path based on the student's answers.

It includes password-protected accounts, a diagnostic and learning path generated for each student's goal, a tutor with streaming replies, and progress saved to the account.

- Live app: https://cogniflow.server.caeher.com/
- Demo video: https://youtu.be/Gmxvn532c6s

## Quick start

```bash
npm install
npm run dev
```

Set an OpenAI or Claude key in `.env.local`, open http://localhost:3000, and create an account. By default, data is stored in `data/cogniflow.db`.

### Configuration

Copy `.env.example` to `.env.local`. To generate content, you need an OpenAI or Claude key and a database. SQLite works locally with no extra setup.

| Variable | Purpose | If missing |
|---|---|---|
| `DATABASE_URL` | PostgreSQL (`postgres://…`) | SQLite is used |
| `SQLITE_PATH` | SQLite file | `data/cogniflow.db` |
| `OPENAI_API_KEY` | OpenAI project key, used only on the server | Claude is used if configured |
| `OPENAI_MODEL` | OpenAI model that supports Responses, streaming, and structured output | `gpt-5.4-mini` |
| `OPENAI_REASONING_EFFORT` | Reasoning effort for the tutor. `gpt-5.4-mini` supports `none`, `low`, `medium`, `high`, and `xhigh` | The model's default is used |
| `ANTHROPIC_API_KEY` | Claude key. Previous alias: `LLM_API_KEY` | If there is no OpenAI key either, generation is disabled |
| `ANTHROPIC_MODEL` | Claude model that supports structured output. Previous alias: `LLM_MODEL` | `claude-opus-5-6` |
| `RESEND_API_KEY` | Resend key | Email recovery is disabled |
| `RESET_EMAIL_FROM` | Sender authorized in Resend, for example `CogniFlow <accounts@example.com>` | Email recovery is disabled |
| `APP_URL` | Public URL used in recovery links. For local development, use `http://localhost:3000` | Email recovery is disabled |
| `NEXT_PUBLIC_LEARNING_BACKEND` | `demo` shows sample profiles A and B and simulates sign-in | The real API and accounts are used |

Restart the server after changing any variable. The OpenAI integration uses Responses with structured JSON and `store: false`. Grading and mastery calculations run in CogniFlow. [OpenAI Responses](https://developers.openai.com/api/docs/guides/streaming-responses)

To set the effort for the whole tutor, add `OPENAI_REASONING_EFFORT=medium` to `.env.local` and restart the server. The available levels depend on the model. If OpenAI rejects a level as incompatible, the tutor requests the reply again with the model's default effort.

Sign-up and sign-in work without email verification. To show and enable password recovery for real accounts, set `RESEND_API_KEY`, `RESET_EMAIL_FROM`, and `APP_URL`. Links expire after 30 minutes and can be used once. Changing the password closes the account's open sessions.

When someone first creates a real account from a browser that has progress from the previous version, CogniFlow links that progress to the new account. Passwords from the simulated sign-in were only examples, so anyone who used it must sign up.

Tables are created when the first request arrives. If `DATABASE_URL` is set but PostgreSQL does not respond, the API returns an error. It does not switch to SQLite, which would split the data between two databases.

SQLite needs a persistent disk. On platforms without one, such as Vercel, use PostgreSQL.

| Command | Purpose |
|---|---|
| `npm test` | Tests. Server tests run on SQLite and on embedded PostgreSQL (PGlite with one connection) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Types |
| `npm run build` | Production build |

## Architecture

```text
Screens (src/app) and components (src/components)
  ├─ reads ───→ lib/client/server ─→ orchestrator  or  demo/fixtures
  └─ actions ─→ lib/client ─→ http-client ─→ /api/learning/*  (or demo-client)
                                             ├─→ auth ─→ accounts, sessions, and recovery email
                                             └─→ orchestrator
                                                   ├─ mastery, prerequisites, questions
                                                   ├─ ai/provider ─→ OpenAI Responses or Claude
                                                   └─ db ─→ PostgreSQL or SQLite
```

| Path | Contents |
|---|---|
| `src/components/learning` | Conversation, map, diagnostic, and `ActivityRenderer` |
| `src/components/activities` | Interactive activities |
| `src/components/markdown.tsx` | Streaming Markdown and formulas with Streamdown |
| `src/lib/genui` | v1 schema and block catalog |
| `src/lib/learning/contracts.ts` | API inputs and outputs |
| `src/lib/learning/{orchestrator,mastery,prerequisites}.ts` | Engine |
| `src/lib/learning/questions.ts` | Validation and storage of private questions and answers, with support for earlier activities |
| `src/lib/ai` | Prompt, output format, and LLM provider |
| `src/lib/db` | Connection and migrations |
| `src/app/api/learning` | `account`, `sessions`, `turns`, `events`, and `progress` |

### Generative UI

1. From the goal, declared level, language, and available time, the model generates a concept graph, an introduction, and three diagnostic questions. The server validates them and saves them together.
2. `ActivityRenderer` shows the diagnostic questions and saves each answer as the student moves forward. The path is recalculated from the recorded mastery, and the diagnostic can be resumed after a reload.
3. On each turn, the model receives the recommended concept, recent history, and evidence from that session. Streamdown displays the Markdown, and `ActivityRenderer` displays the validated interactive blocks.
4. The tutor offers a scored activity in every lesson and whenever the student asks for one in the chat. If the first assessment fails, the tutor tries to generate only the question again. The explanation and valid blocks are kept. The server stores the answer key and the feedback for each option, and publishes only the question and its options.

If the provider returns invalid output, the request is retried once. If generation fails, the student can retry from the same point. Saved sessions and turns remain available even when the provider is down.

### Tutor formulas and diagrams

- Math with LaTeX. Use `$x^2$` inline, or put `$$` on separate lines around the expression to display it as a block.
- Chemistry with KaTeX and `mhchem`. For example, `$\ce{2H2 + O2 -> 2H2O}$` displays the subscripts and the reaction arrow.
- Ask for a flowchart or concept map about the session's concept. Diagrams support branches, labeled arrows, zoom, and a text view of the connections. Demo Profile A includes an example about slope.

### Testing with another PostgreSQL server

`TEST_DATABASE_URL=postgres://… npm test` uses that server instead of PGlite. It must be an empty, disposable database.

## Limitations

- Generated content and answer keys can contain errors. Mastery is calculated from the stored key and measured per concept within each path.
- Estimated mastery follows a proposed heuristic that has not been psychometrically validated.
- Turns are rate-limited per account. A public deployment can also set a spending limit in the provider's project.
- The level a student declares guides the tutor. The path adjusts to scored answers.

## Credits

Components from [ues-ui](https://github.com/caeher/ues-ui) (MIT). CogniFlow is not endorsed by the University of El Salvador.
