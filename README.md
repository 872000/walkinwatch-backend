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

## Test & Seed
- `pnpm test` executes the Jest suite.
- `pnpm seed` populates MongoDB with sample data; add `--clear` to wipe and reseed.

Swagger docs are available at `/swagger` when the server is running.
