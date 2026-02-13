# aristo-bot

GitHub App service that dispatches GitHub Actions workflows across repositories using scope-based policies.

## What this solves

- One bot, many repositories.
- Centralized dispatch endpoint for release operations.
- Scope-based controls so each request can run only allowed repositories/workflows/refs.

## Architecture

- Runtime: Node.js + TypeScript + Express
- Auth to GitHub: GitHub App installation tokens
- Auth to this service: static bearer token (`BOT_API_TOKEN`)
- Policy: `config/scopes.yml`

## 1) Create GitHub App

In GitHub: `Settings -> Developer settings -> GitHub Apps -> New GitHub App`

Set:

- Webhook URL: `https://your-bot.example.com/webhook` (placeholder for now)
- Webhook secret: same as `GITHUB_WEBHOOK_SECRET`
- Permissions:
  - Actions: `Read and write`
  - Metadata: `Read-only`
- Subscribe to events: optional for this MVP (dispatch works without incoming events)

After creating app:

- Note `App ID`
- Generate a private key (download `.pem`)
- Install app to required org/repositories

## 2) Configure env

```bash
cp .env.example .env
```

Set values in `.env`:

- `GITHUB_APP_ID`
- `GITHUB_APP_PRIVATE_KEY` as one-line string with `\\n` for line breaks
- `GITHUB_WEBHOOK_SECRET`
- `BOT_API_TOKEN`
- Optional: `PORT`, `DRY_RUN`, `SCOPES_CONFIG_PATH`

To convert pem into one line:

```bash
awk 'NF {sub(/\r/, ""); printf "%s\\n",$0;}' private-key.pem
```

## 3) Configure scopes

Edit `config/scopes.yml`.

Each scope defines allowed:

- repositories (`owner/repo`)
- workflows (`release.yml` or workflow ID)
- refs (`refs/heads/main`, wildcards supported)

## 4) Run

```bash
npm install
npm run dev
```

Health check:

```bash
curl http://localhost:3000/healthz
```

## 5) Dispatch workflow

```bash
curl -X POST http://localhost:3000/dispatch \
  -H "Authorization: Bearer $BOT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "scope": "release",
    "repository": "your-org/service-a",
    "workflow": "release.yml",
    "ref": "refs/heads/main",
    "inputs": {
      "version": "1.2.3"
    }
  }'
```

Expected response: `202 Accepted`

## Quality tooling

Configured:

- ESLint (`eslint.config.mjs`)
- Prettier (`.prettierrc.json`)
- lint-staged (in `package.json`)
- Husky hooks (`.husky/pre-commit`, `.husky/commit-msg`)
- commitlint (`commitlint.config.cjs`)

Install and enable (choose one package manager):

```bash
npm run install:quality:npm
npm run setup:hooks
```

```bash
yarn install:quality:yarn
yarn setup:hooks
```

Useful checks:

```bash
npm run lint
npm run lint:fix
npm run format:check
npm run check
```

## Notes

- `DRY_RUN=true` validates scope and resolves installation without dispatching workflow.
- Keep scope policies tight to avoid accidental broad access.
