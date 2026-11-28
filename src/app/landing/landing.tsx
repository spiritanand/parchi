import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Header } from "@/components/nav";
import { Preview } from "./preview";

const bleed = "-mx-(--rail-pad)";
const cell = "px-(--rail-pad)";
const band = "section sm:py-24";

const JOBS = [
  {
    title: "Takes the order as written",
    body: "“2 kilo aata, ek amul butter, aadha kilo pyaaz” becomes three lines in a cart. Hinglish, Hindi or English.",
  },
  {
    title: "Checks stock and offers a substitute",
    body: "If Maggi is out, the customer sees the noodles you do have, with prices, and picks one.",
  },
  {
    title: "Asks once instead of guessing",
    body: "“Doodh” when you stock three milks gets one question with three choices.",
  },
  {
    title: "Adds up the bill in code",
    body: "Every price comes from your catalog and code does the total. Once the customer confirms, the order is on your board.",
  },
];

const MODEL_LINES = [
  { said: "2 kilo aata", sku: "atta-loose", qty: "2" },
  { said: "ek amul butter", sku: "butter-amul-100", qty: "1" },
  { said: "aadha kilo pyaaz", sku: "onion", qty: "0.5" },
];

const CODE_STEPS = [
  "Matches each id against the catalog",
  "Checks stock and finds substitutes",
  "Prices every line and adds the total",
  "Writes the order to the shop board",
];

const AGENT_STEPS = [
  "Send a phone number and the order in plain words.",
  "Ask for the bill. It comes back with a total and a confirm token.",
  "Send the token to place the order. It lands on the shop board.",
];

const API_SAMPLE = `→ { "phone": "9876543210",
    "message": "2 kilo aata aur ek Amul butter" }
← { "reply": "Ho gaya. Atta (loose) 2 kg aur Amul Butter…",
    "cart": { "total": 150 } }

→ { "phone": "9876543210", "message": "bill bana do" }
← { "bill": { "total": 150, "confirm_token": 2 } }

→ { "phone": "9876543210", "confirm": 2 }
← { "order": { "id": "R6Y9Q", "total": 150 } }`;

const FACTS = [
  { term: "Model", detail: "openai/gpt-oss-120b", mono: true },
  { term: "Licence", detail: "Apache 2.0, open weights" },
  { term: "Host", detail: "OpenRouter, on Cerebras with Groq as backup" },
  { term: "Calls", detail: "One per message, reasoning set to low" },
  {
    term: "Tested",
    detail:
      "36 real kirana messages, run twice: 72 of 72 read correctly, median 0.8 seconds",
  },
  {
    term: "Backup",
    detail: "Gemma 4 31B takes the message if the first model is slow",
  },
  {
    term: "Cost",
    detail: "About 50 paise an order, estimated at current hosted prices",
  },
];

function TryOrder() {
  return (
    <Link href="/order" className="group btn h-11 px-5">
      Try an order
      <ArrowRight
        size={16}
        strokeWidth={1.75}
        aria-hidden
        className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
      />
    </Link>
  );
}

function StepLabel({ name, last }: { name: string; last?: boolean }) {
  return (
    <div className="flex items-center justify-between text-meta font-medium text-muted">
      {name}
      {!last && (
        <ArrowRight
          size={16}
          strokeWidth={1.75}
          aria-hidden
          className="hidden text-line-strong lg:block"
        />
      )}
    </div>
  );
}

export function Landing() {
  return (
    <>
      <Header />

      <main className="rails flex-1">
        <section className={`${bleed} grid lg:grid-cols-[1fr_1.12fr]`}>
          <div
            className={`${cell} flex flex-col justify-center py-14 sm:py-20`}
          >
            <h1 className="max-w-xl text-display text-ink">
              Your customer sends a parchi.{" "}
              <span className="text-muted">
                You get the order with the bill done.
              </span>
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-pretty text-ink-2">
              Customers order on chat the way they would say it at the counter,
              in Hinglish, Hindi or English. Parchi builds the cart, checks
              stock and totals the bill while you serve.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <TryOrder />
              <Link href="/shop" className="btn-ghost h-11 px-5">
                See the shop board
              </Link>
            </div>
            <p className="mt-8 max-w-sm text-meta text-muted">
              A parchi is the handwritten list a household sends to the kirana
              shop.
            </p>
          </div>
          <div
            className={`${cell} flex items-center justify-center border-t border-line bg-wash py-10 sm:py-12 lg:border-t-0 lg:border-l`}
          >
            <Preview />
          </div>
        </section>

        <section className={band}>
          <h2 className="text-display text-ink">
            You serve the counter.{" "}
            <span className="text-muted lg:block">Parchi takes the order.</span>
          </h2>
          <div className="mt-10 grid gap-8 lg:mt-12 lg:grid-cols-[1fr_1.12fr] lg:gap-0">
            <p className="max-w-md text-lg leading-relaxed text-ink-2 lg:pr-12">
              Today the order comes in on a phone call or a WhatsApp message
              while you are weighing dal, and you retype it into a bill later.
            </p>
            <dl className="divide-y divide-line border-y border-line">
              {JOBS.map((job) => (
                <div key={job.title} className="py-5 lg:pl-(--rail-pad)">
                  <dt className="text-heading text-ink">{job.title}</dt>
                  <dd className="mt-1.5 max-w-prose text-base leading-relaxed text-ink-2">
                    {job.body}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className={band}>
          <h2 className="text-display text-ink">
            The model reads the message.{" "}
            <span className="text-muted lg:block">
              Code decides everything else.
            </span>
          </h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-2">
            The model never writes a price or a reply, so it cannot invent one.
            Every step shows in the agent steps panel beside the chat.
          </p>

          <ol
            className={`${bleed} mt-12 grid divide-y divide-line border-y border-line lg:grid-cols-3 lg:divide-x lg:divide-y-0`}
          >
            <li className={`${cell} py-8`}>
              <StepLabel name="Message" />
              <p className="mt-4 text-base leading-relaxed text-ink">
                “bhaiya 2 kilo aata, ek amul butter aur aadha kilo pyaaz bhej
                do”
              </p>
              <p className="mt-3 text-meta text-muted">
                What the customer typed.
              </p>
            </li>
            <li className={`${cell} py-8`}>
              <StepLabel name="Model" />
              <div className="mt-4 overflow-x-auto font-mono text-meta leading-relaxed text-ink">
                <div>
                  <span className="text-muted">action</span> add_items
                </div>
                <div>
                  <span className="text-muted">lang</span> hinglish
                </div>
                {MODEL_LINES.map((line) => (
                  <div key={line.sku} className="whitespace-nowrap">
                    <span className="text-muted">line</span> {line.sku}{" "}
                    <span className="text-muted">qty</span> {line.qty}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-meta text-muted">
                One action from a closed list, plus the catalog items it heard.
              </p>
            </li>
            <li className={`${cell} py-8`}>
              <StepLabel name="Code" last />
              <ul className="mt-4 space-y-1.5 text-base text-ink">
                {CODE_STEPS.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
              <p className="mt-3 text-meta text-muted">
                Replies are templates and cards filled by code.
              </p>
            </li>
          </ol>

          <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1.12fr] lg:gap-0">
            <div className="lg:pr-12">
              <h3 className="text-heading text-ink">Why this model</h3>
              <p className="mt-2 max-w-md text-base leading-relaxed text-ink-2">
                It is the open-weight model with published Hindi results and
                reliable structured output on fast hosts. Parchi runs on the web
                today, text only, and the same agent can sit behind WhatsApp.
              </p>
            </div>
            <dl className="divide-y divide-line border-y border-line">
              {FACTS.map((fact) => (
                <div
                  key={fact.term}
                  className="grid gap-1 py-3 sm:grid-cols-[7rem_1fr] sm:gap-4 lg:pl-(--rail-pad)"
                >
                  <dt className="text-meta text-muted sm:pt-0.5">
                    {fact.term}
                  </dt>
                  <dd
                    className={`text-ink ${fact.mono ? "font-mono text-sm" : "text-base"}`}
                  >
                    {fact.detail}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className={band}>
          <h2 className="text-display text-ink">
            Their assistant can send the parchi too.{" "}
            <span className="text-muted lg:block">
              One open endpoint and a phone number.
            </span>
          </h2>
          <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1.12fr] lg:gap-0">
            <div className="lg:pr-(--rail-pad)">
              <p className="max-w-md text-lg leading-relaxed text-ink-2">
                Some customers will hand the shopping to an AI assistant. It
                orders through the same desk as a person does, so the stock
                check, the bill and the board work the same way.
              </p>
              <ol className="mt-8 divide-y divide-line border-y border-line">
                {AGENT_STEPS.map((step, index) => (
                  <li
                    key={step}
                    className="grid grid-cols-[2rem_1fr] gap-3 py-3"
                  >
                    <span className="pt-0.5 font-mono text-meta text-muted">
                      {index + 1}
                    </span>
                    <span className="text-base text-ink">{step}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <a className="link" href="/llms.txt">
                  Instructions an agent can read
                </a>
                <a className="link" href="/api/v1/catalog">
                  Catalog and stock as JSON
                </a>
              </p>
            </div>
            <div className="min-w-0 self-start rounded-lg border border-line bg-wash">
              <p className="border-b border-line px-4 py-2.5 font-mono text-meta text-muted">
                POST /api/v1/message
              </p>
              <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-ink">
                {API_SAMPLE}
              </pre>
            </div>
          </div>
        </section>

        <section className={`${band} bg-wash`}>
          <h2 className="text-display text-ink">
            Send Sharma Kirana Store an order.{" "}
            <span className="text-muted lg:block">
              Type it the way you would say it.
            </span>
          </h2>
          <div className="mt-10">
            <TryOrder />
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="rails flex flex-col gap-1 py-5 text-meta text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>Built at Ship with Open-Weight Models</span>
          <span>Demo shop, fictional data.</span>
        </div>
      </footer>
    </>
  );
}
