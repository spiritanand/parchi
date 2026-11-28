# Parchi

Parchi is an order desk for a kirana (an Indian neighbourhood grocery shop): the customer types the order the way they would say it at the counter, and the shopkeeper gets it on a board with stock checked and the bill added up.

Live demo: https://parchi.zwala.dev

![The order chat. On the left a customer orders in Hinglish and gets a cart and two substitutes for Maggi, which is out of stock. On the right the agent steps panel lists the model's action and each check the code ran.](docs/screenshots/order-chat.jpeg)

A parchi is the handwritten list a household sends to the shop. Here the list arrives as a chat message in Hinglish (Hindi typed in Roman letters and mixed with English), Hindi or English. An open-weight model (a model whose weights are published, so anyone can run it) reads each message into one action and the catalog items it mentions. Code does the rest: it checks stock, offers substitutes, prices every line, totals the bill and writes the order. The model never writes text the customer reads and never states a price.

## What it does

**For the customer** (`/order`)

- Takes the order as written. "2 kilo aata, ek amul butter, aadha kilo pyaaz" becomes three lines in a cart.
- Checks stock. If an item is out, it offers up to three items the shop does have from the same group, with prices, as buttons.
- Asks once when a word fits several items. "Doodh" (milk) in a shop with three milks gets one question with three choices.
- Shows a bill and waits. The order is placed only after the customer confirms the bill in a later message or tap.
- Replies in the customer's language: Roman Hinglish, Hindi in Devanagari script, or English.

**For the shopkeeper** (`/shop`)

- Each confirmed order appears as a ticket with an order code, the time, the language, the lines, the total and a "Mark packed" button. Orders placed through the agent API also show the customer's phone number. The board refreshes every two seconds while it is open.
- Every catalog item has an in stock / out of stock switch. The order desk reads it on every message.
- "Reset demo data" clears orders and chats and restores the starting stock.

![The shop board with four order tickets, each showing an order code, the items, the total and a Mark packed button.](docs/screenshots/shop-board.jpeg)

### An example order

Maggi starts out of stock in the demo, so this order shows the substitute step. The replies are the real templates.

```text
Customer   bhaiya 2 kilo aata, ek amul butter aur ek maggi bhej do

Parchi     Ho gaya. Atta (loose) 2 kg aur Amul Butter 100 g × 1 cart mein daal diya.
           [cart]     Atta (loose) 2 kg ₹90 · Amul Butter 100 g × 1 ₹60 · Kul ₹150
           Maggi Noodles abhi khatam hai. Iski jagah yeh le sakte hain:
           [buttons]  Sunfeast Yippee Noodles · ₹14 | Top Ramen Noodles · ₹12

Customer   (taps Sunfeast Yippee Noodles)

Parchi     Ho gaya. Sunfeast Yippee Noodles × 1 cart mein daal diya.
           [cart]     three lines · Kul ₹164

Customer   bas bill bana do

Parchi     Yeh raha aapka bill. Order laga dein?
           [bill]     three lines · Kul ₹164
           [buttons]  Order confirm karo | Kuch badalna hai

Customer   haan

Parchi     Order lag gaya. Dukaan ko aapki parchi mil gayi.
           [placed]   order code · Kul ₹164 · Dukaan aapka order pack karke bhej degi.
```

In English: "send 2 kg flour, one Amul butter and one Maggi" / "Done, added to the cart. Maggi is out of stock, you could take one of these instead" / "that's all, make the bill" / "Here is your bill. Shall I place the order?" / "yes" / "Order placed. The shop has your parchi."

## How it works

The model proposes, code decides. One model call per typed message returns a small JSON object: one action from a closed list of seven (`add_items`, `set_qty`, `ask_item`, `checkout`, `confirm`, `cancel`, `none`), a language label, and for each item mentioned the customer's word for it, the matching catalog ids and a quantity. Everything after that is ordinary TypeScript.

```mermaid
flowchart TD
    M["Typed message"] --> L["Model: one action + catalog items"]
    L --> G["Guards: ids, language, action, quantity, bill rules"]
    B["Button tap, no model call"] --> G
    G --> T["Tools: match_catalog, check_stock, find_substitute, build_bill, place_order"]
    T --> R["Reply: template text or a card"]
    T -->|"place_order"| S["Shop board"]
```

The tool names are the labels shown in the agent steps panel. Each one is ordinary code that the engine runs for the action it has accepted. The model does not call them and cannot skip them.

| | The model proposes | Code decides |
|---|---|---|
| Intent | One of the seven actions | Corrects an action that does not fit the message. A "confirm" or "checkout" that names items becomes `add_items`. A "cancel" that names items removes only those items. |
| Items | Catalog ids for each item, up to three when a word fits several | Drops any id that is not in the catalog. One id goes to the cart. Several ids become one question with buttons. An item with no catalog match is named back ("\"PS5\" hamare paas nahi milta."). Typing the answer to one question keeps the other open questions. |
| Quantity | A number for each item | Loose items: 250 g to 25 kg in 250 g steps. Packed items: 1 to 24 whole pieces. Anything else is refused with a reason. |
| Stock | Nothing | Reads stock on every message, finds substitutes in the same group (a substitute sold in a different unit, such as a 5 kg pack for loose atta, is offered at quantity 1), and checks again when the bill is built and when it is confirmed. |
| Prices and totals | Nothing | Every price comes from the catalog and every total is computed in code. |
| Language | A label, which code does not use | A message with Devanagari letters is Hindi. A Roman-letter message with a common Hindi word ("ek", "aur", "bhej", "chahiye", "hai") is Hinglish, and one whose other words are English ("please", "add", "and", "of") is English. A message with neither, such as a bare item name, keeps the language of the conversation. |
| Placing the order | Can say "confirm" | A bill can be confirmed only on a later turn than the one that built it, within 10 minutes, and only if the total has not changed. A bill that is confirmed twice places one order. The emptied cart is saved before the order is written, so a confirm that overlaps another change to the same cart places nothing. |
| Reply text | Nothing | Every reply is a template (in three languages) or a card. |

The customer's message is sent to the model marked as untrusted data, and messages over 500 characters are not sent at all. If a message does talk the model into something, the most it can return is one of the seven actions and some catalog ids. There is no field for a price or a discount. The one text field, the customer's word for an item, is shown back only when it matches what the customer typed.

**Agent steps panel.** Beside the chat, each turn lists what happened in order: the input, the model's action with the model id, host and response time, each guard, each tool call and the resulting cart. Blocked steps are marked in red. It is the quickest way to see that the model only did the reading.

## Why this model

Parchi runs on `openai/gpt-oss-120b`, an open-weight model released under Apache 2.0. It was chosen by a bake-off: `scripts/probe-model.mts` sends kirana order messages written for the test to the live API with the same prompt and output schema as the app, and checks the action, the language label, the items and the quantities that come back.

First run: 32 messages, each sent twice to each model (64 runs per model).

| Model | Host | Correct | Median | p90 | Slowest |
|---|---|---|---|---|---|
| `openai/gpt-oss-120b` | Cerebras | 61/64 | 714 ms | 1,052 ms | 1,721 ms |
| `openai/gpt-oss-20b` | Groq | 55/64 | 1,188 ms | 3,490 ms | 12,007 ms (a timeout) |
| `google/gemma-4-31b-it` | OpenRouter default routing | 64/64 | 1,326 ms | 3,973 ms | 11,446 ms |

p90 is the time within which 90% of calls finished.

**What gpt-oss-120b got wrong.** The mistakes were real order errors, and each was fixed in the prompt:

- "a dozen eggs" became 12 packs of 12 eggs.
- "do thums up" read "do" as the English verb and lost the quantity of 2.
- "maggi hai kya?" (do you have Maggi?) returned the right action with no item.
- English messages were labelled Hinglish. This came back in live use, so the reply language is now decided in code (see the table above).

After the fixes, gpt-oss-120b was run again on its own, on what were by then 36 messages, each sent twice: 72/72 correct, median 834 ms, p90 1,172 ms, slowest 4,012 ms. The other two models were not re-run on the final prompt, so their rows above describe the first prompt only.

The prompt changed once more after a code review (a product the shop does not carry now comes back as a line with no item, so the customer is told it is not stocked). On the current prompt and 38 messages, each sent twice, gpt-oss-120b got 74/76: median 786 ms, p90 1,177 ms, slowest 1,931 ms. Both misses were the same message, "paav kilo jeera nahi, paav kilo besan chahiye", read as a quantity change instead of an add. The order still came out right: besan was added and jeera was not.

**The decision**

- **Primary: gpt-oss-120b.** It answers in under a second at the median, which matters in a chat, and its mistakes were fixable. It is called through OpenRouter (one API in front of many model hosts), routed to Cerebras with Groq as backup, at temperature 0 and reasoning effort "low" (gpt-oss cannot turn reasoning off). Each message is one call that must return JSON matching the schema, plus a second call only when the fallback below runs.
- **Fallback: Gemma 4 31B.** It was the most accurate out of the box, but nearly twice as slow at the median, with a tail of several seconds. If the primary call errors or takes over 6 seconds, the same message goes once to Gemma.
- **Not chosen: gpt-oss-20b.** It is the smallest of the three, but 9 of its 64 runs failed, one of them a timeout. That is too many when each failure is a wrong order or a customer left waiting.
- **Not tested: Sarvam's Indic models.** They were considered, but they are not served on OpenRouter.

**Cost (an estimate, not a measurement).** A message is about 2,500 input tokens and 300 output tokens, which is roughly $0.001 on Cerebras. A five-message order comes to about 50 paise (half a rupee).

**Rerun it.** The script needs `OPENROUTER_API_KEY` and makes paid API calls.

```sh
# all three models, each message sent twice
PROBE_RUNS=2 pnpm tsx --env-file=.env.local scripts/probe-model.mts

# one model
PROBE_RUNS=2 pnpm tsx --env-file=.env.local scripts/probe-model.mts openai/gpt-oss-120b
```

`PROBE_RUNS` defaults to 1. The script now holds 36 messages and the final prompt, so a rerun will not reproduce the first table.

## Order from your own agent

A customer's AI assistant can order through the same desk. There is one open endpoint, and the customer is identified by a 10-digit Indian mobile number.

> The phone number is not verified. There is no OTP (one-time passcode), no API key and no rate limit, so anyone who sends a number can read and change that number's open cart and place its order. This is a limitation of the MVP. It is acceptable for a demo with no payments and not for a real shop.

The examples use the live demo. For a local server, set `BASE=http://localhost:3000`.

```sh
BASE=https://parchi.zwala.dev

# 1. Send the order in plain words
curl -s $BASE/api/v1/message \
  -H 'content-type: application/json' \
  -d '{"phone": "9876543210", "message": "2 kilo aata aur ek Amul butter"}'

# 2. Ask for the bill
curl -s $BASE/api/v1/message \
  -H 'content-type: application/json' \
  -d '{"phone": "9876543210", "message": "bill bana do"}'

# 3. Place the order with bill.confirm_token from the step 2 response.
#    The token is the turn number of that bill, so it is 2 only when
#    these are the first two calls ever made for this number.
curl -s $BASE/api/v1/message \
  -H 'content-type: application/json' \
  -d '{"phone": "9876543210", "confirm": 2}'
```

Step 3 must be a separate call from step 2, and it does not go through the model. Every successful response has the same six fields. This is the response to step 1:

```json
{
  "reply": "Ho gaya. Atta (loose) 2 kg aur Amul Butter 100 g × 1 cart mein daal diya.",
  "options": [],
  "cart": {
    "lines": [
      { "name": "Atta (loose)", "qty": "2 kg", "amount": 90 },
      { "name": "Amul Butter 100 g", "qty": "× 1", "amount": 60 }
    ],
    "total": 150
  },
  "bill": null,
  "order": null,
  "next": "Send more items, or send a message asking for the bill."
}
```

| Field | Shape | When it is filled |
|---|---|---|
| `reply` | string | Always. The template text, in the language of the message. |
| `options` | array of `{ sku, qty, label }` | When an item is ambiguous or out of stock, or the message asked whether an item is available. Send another message naming the one you want. |
| `cart` | `{ lines, total }` or `null` | When the reply shows the cart, which it does after every change to it. |
| `bill` | `{ lines, total, confirm_token }` or `null` | When the reply shows a bill, which it does after you ask for one. |
| `order` | `{ id, lines, total }` or `null` | After a confirm that placed the order. |
| `next` | string | Always. A plain-English hint for the next call. |

Each line is `{ name, qty, amount }`. Amounts and totals are whole rupees. Errors come back as `{ "error": ... }`: `invalid_input` and `invalid_phone` with status 400, `busy_retry` with status 409 when two calls for the same number overlap, and with status 503 `model_unavailable` when the language model did not answer (nothing changed) or `server_error` when the database failed. On a 409 or 503, send the same call again.

Two more routes help an agent find its way:

- `GET /api/v1/catalog` returns every item with `sku`, `name`, `name_hi`, `sold` (per kg or per piece), `price` in rupees and `in_stock`.
- `GET /llms.txt` gives the ordering steps above and the quantity limits as plain text, written for an agent to read.

## Run it locally

You need Node.js 20.9 or newer (it was built on Node 24), pnpm 10 and an [OpenRouter](https://openrouter.ai) API key.

```sh
git clone https://github.com/spiritanand/parchi.git
cd parchi
pnpm install
cp .env.example .env.local   # then set OPENROUTER_API_KEY
pnpm db:push                 # creates the local SQLite file local.db
pnpm dev
```

Open http://localhost:3000. Maggi, brown bread and Coca-Cola start out of stock so you can see the substitute step. Without an API key the pages load and the shop board works, but the chat cannot read any message. It replies that it did not understand, and no cart is built.

| Command | What it does |
|---|---|
| `pnpm dev` | Start the dev server |
| `pnpm build` | Production build |
| `pnpm test` | Engine rules against a stub model and a temporary database. No API key needed. |
| `pnpm typecheck` | TypeScript, no emit |
| `pnpm lint` | Biome check |
| `pnpm db:push` | Create or update the database tables |
| `pnpm tsx --env-file=.env.local scripts/probe-model.mts` | The model bake-off. Makes paid API calls. |

### Environment variables

| Variable | Default | What it sets |
|---|---|---|
| `OPENROUTER_API_KEY` | none | Required to read typed messages |
| `PARCHI_MODEL` | `openai/gpt-oss-120b` | Any open-weight model id on OpenRouter. It must support structured output. |
| `PARCHI_PROVIDERS` | `cerebras,groq` for gpt-oss-120b | Comma-separated OpenRouter host order |
| `PARCHI_REASONING` | `low` for gpt-oss | Reasoning effort |
| `TURSO_DATABASE_URL` | `file:local.db` | Database URL. Leave unset to use the local file. |
| `TURSO_AUTH_TOKEN` | none | Token for a hosted Turso database |

## Deploy

Parchi runs on Vercel with Turso (hosted SQLite). `vercel.json` pins the functions to `bom1` (Mumbai).

1. Create a Turso database and get its URL and a token: `turso db create parchi`, `turso db show parchi --url`, `turso db tokens create parchi`.
2. Create the tables in it: `TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... pnpm db:push`.
3. Import the repository in Vercel and set `OPENROUTER_API_KEY`, `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
4. Deploy.

## Project layout

```text
src/
  app/
    page.tsx, landing/         landing page (/)
    order/                     customer chat (/order)
    shop/                      shop board and its actions: mark packed, stock, reset (/shop)
    api/turn/                  POST one chat turn from the web chat
    api/session/               GET the current chat, POST to start a new one
    api/v1/message/            open agent API
    api/v1/catalog/            catalog and stock as JSON
    llms.txt/                  instructions for agents
  components/
    chat.tsx, blocks.tsx       the chat and its cards (cart, bill, placed order)
    steps.tsx                  the agent steps panel
  lib/
    catalog.ts                 the shop, its items, prices and quantity rules
    orders.ts, stock.ts        order and stock queries
    agent/
      schema.ts                the closed list of actions and the model's output schema
      model.ts                 the prompt, the OpenRouter call and the fallback
      engine.ts                guards, tools and session state for one turn
      templates.ts             every reply, in three languages
      engine.test.ts           the engine's rules, tested with a stub model
  db/schema.ts                 tables: stock, orders, sessions, turns
scripts/probe-model.mts        the model bake-off
drizzle/                       database migrations, applied by the tests
```

## Limits today

- One hardcoded demo shop, Sharma Kirana Store, which is fictional. Its catalog of about 60 items lives in `src/lib/catalog.ts`, and the prices are sample data.
- Stock is in or out. Parchi does not track how many of an item are left.
- Text only. It cannot read voice notes or photos of a handwritten list.
- Web chat only. WhatsApp is not integrated.
- It takes no payments.
- There is no login anywhere, including the shop board. Anyone with the URL can see every order, including the phone numbers of customers who ordered through the agent API, mark orders packed, change stock, and reset the data, which deletes every order and chat.
- The agent API does not verify the phone number. Anyone can read or change the open cart of any number and place an order under it.
- Neither the agent API nor the web chat has a rate limit, and every typed message is a paid model call.
- Three languages: Hinglish, Hindi and English.

## Roadmap

<!-- roadmap:start -->
Each item is an open issue with the reasoning, the files it touches and what "done" means.

**Next**

- [#1](https://github.com/spiritanand/parchi/issues/1) Put the shop board behind a login so only the shopkeeper sees orders and changes stock.
- [#2](https://github.com/spiritanand/parchi/issues/2) Verify the phone number on the agent API with a one-time code, and add rate limits.
- [#3](https://github.com/spiritanand/parchi/issues/3) Run the model bake-off in CI on 200+ labelled messages so prompt changes cannot quietly break orders.
- [#4](https://github.com/spiritanand/parchi/issues/4) Integrate Meta's official WhatsApp Business API, so customers order on WhatsApp with the same engine, rules and bill confirmation as the web chat.
- [#13](https://github.com/spiritanand/parchi/issues/13) Work through the 39 smaller findings left over from the first full review.

**Soon**

- [#5](https://github.com/spiritanand/parchi/issues/5) Track stock as quantities that go down with each order, instead of an in or out toggle.
- [#6](https://github.com/spiritanand/parchi/issues/6) Add a UPI link and QR code with the exact amount to every placed order.
- [#7](https://github.com/spiritanand/parchi/issues/7) Accept voice notes, transcribed by an open-weight speech-to-text model, as orders.
- [#8](https://github.com/spiritanand/parchi/issues/8) Read a photo of a handwritten grocery list with an open-weight vision model and fill the cart.

**Later**

- [#9](https://github.com/spiritanand/parchi/issues/9) Give the model a search_catalog tool so catalogs of thousands of items fit.
- [#10](https://github.com/spiritanand/parchi/issues/10) Let more shops sign up and import their catalog from a CSV or a photo of the price list.
- [#11](https://github.com/spiritanand/parchi/issues/11) Add Tamil, Kannada, Bengali and Marathi, and test Indic open-weight models such as Sarvam's.
<!-- roadmap:end -->

## Built with

Built for Airtribe's "Ship with Open-Weight Models" hackathon. The model is `openai/gpt-oss-120b` through OpenRouter on Cerebras and Groq, with `google/gemma-4-31b-it` as the fallback. The app is Next.js 16, the Vercel AI SDK, Drizzle and Tailwind, hosted on Vercel with Turso.
