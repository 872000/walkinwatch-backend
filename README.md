# Walk-In Watch Backend

Minimal service powering Walk-In Watch APIs.

## Prerequisites
- Node.js 20.x
- pnpm 8 or newer (`corepack enable` recommended)
- Running MongoDB instance (local or remote)

## Install
1. Copy `.env.template` to `.env` and adjust secrets.
2. Install dependencies with `pnpm install`.

## Run
- Ensure MongoDB is reachable at the host/port defined in `.env`.
- `pnpm dev` starts the TypeScript server with hot reload on http://localhost:3000.
- `pnpm build && pnpm start` compiles to `dist/` and runs the production server.

## LLM Configuration
The LLM gateway supports Gemini, OpenAI, and local Ollama providers. Add the following variables to `.env` (values shown are safe defaults for development):

```
LLM_PROVIDER=local             # gemini | openai | local
LLM_ALLOW_FALLBACK=true        # allow automatic provider fallback
LLM_DEFAULT_PROFILE=default

GEMINI_API_KEY=                # required when using Gemini
LLM_GEMINI_MODEL=gemini-2.5-flash-lite

OPENAI_API_KEY=                # required when using OpenAI
OPENAI_BASE_URL=https://api.openai.com/v1
LLM_OPENAI_MODEL=gpt-5-nano

LLM_LOCAL_BASE_URL=http://127.0.0.1:11434
LLM_LOCAL_MODEL=llama3.1:8b
```

Run `ollama serve` locally to use the `local` provider. The `GET /api/llm/health` endpoint explains remediation steps if the local model is unavailable.

## Email Confirmations
Appointment confirmation emails are sent via SMTP when the following variables are configured in `.env`:

```
EMAIL_ENABLED=true
EMAIL_HOST=smtp.your-provider.com
EMAIL_PORT=587
EMAIL_SECURE=false            # set to true for port 465 / TLS
EMAIL_USERNAME=apikey-or-username
EMAIL_PASSWORD=super-secret
EMAIL_FROM_ADDRESS=no-reply@walkinwatch.com
EMAIL_FROM_NAME="Walk-In Watch"
```

Leave `EMAIL_ENABLED=false` for local development if you do not have credentials. Booking will still succeed; the email dispatch is simply skipped.

## Local Ollama Setup (macOS)
1. Install the runtime: `brew install ollama`.
2. Start the background service: `brew services start ollama`.
3. Download the default model: `ollama pull llama3.1:8b`.
4. Confirm the daemon is reachable (times out automatically if it hangs): `timeout 10 curl http://127.0.0.1:11434/api/tags`.
5. Configure `.env` with `LLM_PROVIDER=local`, ensure `LLM_LOCAL_BASE_URL=http://127.0.0.1:11434`, and set `LLM_LOCAL_MODEL=llama3.1:8b`.
6. Restart the backend with `pnpm dev`, then smoke-test the integration: `timeout 10 curl http://localhost:3000/api/llm/health`.

## Swagger + Devtools Session
- Open `http://localhost:3000/swagger` once the server is running.
- Run `POST /api/devtools/session` (no body needed) to mint a local session; Swagger stores the issued cookie and bearer token.
- Subsequent protected calls (e.g. `GET /api/llm/models`, `POST /api/llm/chat`) reuse that session automatically. Repeat the devtools call if you clear cookies or restart your browser.

## Test & Seed
- `pnpm test` executes the Jest suite.
- `pnpm seed` populates MongoDB with sample data; add `--clear` to wipe and reseed.

Swagger docs are available at `/swagger` when the server is running.
