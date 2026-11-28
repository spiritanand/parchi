# Parchi

An order bot for a kirana (neighbourhood grocery) shop. The customer types an order in Hinglish, Hindi or English. An open-weight model on OpenRouter reads the message into one action plus catalog items; code does the rest: catalog match, stock check, substitutes, bill maths and the order write. Every reply the customer reads comes from templates, never from the model. The shopkeeper sees placed orders on a board.

## Run locally

```sh
pnpm install
cp .env.example .env.local   # then set OPENROUTER_API_KEY
pnpm db:push                 # creates the local SQLite file local.db
pnpm dev
```

## Routes

| Route | What it is |
|---|---|
| `/` | Landing page |
| `/order` | Customer chat |
| `/shop` | Shopkeeper board: orders, stock toggles, demo reset |
| `POST /api/turn` | One chat turn (typed message or a tap) |
| `GET /api/session`, `POST /api/session` | Read the current session, or start a new one |

## Checks

```sh
pnpm test        # engine rules with a stub model
pnpm typecheck
pnpm lint
pnpm tsx --env-file=.env.local scripts/probe-model.mts   # sample messages through the live model
```

## Configuration

| Variable | Default |
|---|---|
| `OPENROUTER_API_KEY` | required for typed messages |
| `PARCHI_MODEL` | `openai/gpt-oss-120b` |
| `PARCHI_PROVIDERS` | comma-separated OpenRouter provider order, optional |
| `PARCHI_REASONING` | reasoning effort, optional |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | unset uses `file:local.db` |
