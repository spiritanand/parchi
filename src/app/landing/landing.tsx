import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import {
  MotionProvider,
  Press,
  Reveal,
  Stagger,
  StaggerItem,
} from "@/components/motion";
import { Header } from "@/components/nav";
import { ApiPanel } from "./api-panel";
import { Footer } from "./footer";
import { Preview } from "./preview";

const bleed = "-mx-(--rail-pad)";
const cell = "px-(--rail-pad)";
const band = "section sm:py-24";

const JOBS = [
  {
    title: "Your customer writes it their way",
    body: "They type “2 kilo aata, ek Amul butter, aadha kilo pyaaz”. Parchi puts all three in the order with the right quantity.",
  },
  {
    title: "Offers another item when one is out",
    body: "Maggi khatam? Your customer sees the other noodles you have, with prices, and picks one.",
  },
  {
    title: "Asks when it is not sure",
    body: "Your customer writes only “doodh” and you keep three kinds of milk. Parchi shows all three and asks which one.",
  },
  {
    title: "Makes the bill from your prices",
    body: "Every price comes from your price list and the total always adds up. When your customer says yes, the order is on your shop board.",
  },
];

const MODEL_LINES = [
  { said: "2 kilo aata", sku: "atta-loose", qty: "2" },
  { said: "ek amul butter", sku: "butter-amul-100", qty: "1" },
  { said: "aadha kilo pyaaz", sku: "onion", qty: "0.5" },
];

const SHOP_STEPS = [
  "Finds each item in your price list",
  "Checks stock and offers another item if one is out",
  "Puts your price on every line and adds the total",
  "Sends the order to your shop board",
];

const AGENT_STEPS = [
  "Send a phone number and the order in plain words.",
  "Ask for the bill. It comes back with a total and a confirm token.",
  "Send the token to place the order. It lands on the shop board.",
];

const AGENT_LINKS = [
  { href: "/llms.txt", detail: "Instructions an agent can read" },
  { href: "/api/v1/catalog", detail: "Items and stock as JSON" },
];

const FACTS = [
  { term: "Model", detail: "openai/gpt-oss-120b", mono: true },
  { term: "Licence", detail: "Apache 2.0, open weights" },
  { term: "Host", detail: "OpenRouter, on Cerebras with Groq as backup" },
  { term: "Calls", detail: "One per message, reasoning set to low" },
  {
    term: "Tested",
    detail:
      "38 kirana messages, each run twice: 74 of 76 read correctly, median 0.8 seconds",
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

const enter = (order: number) => ({ "--enter": order }) as CSSProperties;

function TryOrder() {
  return (
    <Press>
      <Link href="/order" className="group btn h-11 px-5">
        Try an order
        <ArrowRight
          size={16}
          strokeWidth={1.75}
          aria-hidden
          className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </Link>
    </Press>
  );
}

function StepLabel({ step, name }: { step: number; name: string }) {
  return (
    <div className="flex items-center gap-2.5 text-meta font-medium text-muted">
      <span
        aria-hidden
        className="inline-flex size-5 shrink-0 items-center justify-center rounded-sm border border-line-strong font-mono text-[11px] text-ink-2 tabular-nums"
      >
        {step}
      </span>
      <span>
        <span className="sr-only">Step {step}: </span>
        {name}
      </span>
    </div>
  );
}

export function Landing() {
  return (
    <MotionProvider>
      <Header />

      <main className="rails flex-1">
        <section className={`${bleed} grid lg:grid-cols-[1fr_1.12fr]`}>
          <div
            className={`${cell} flex flex-col justify-center py-14 sm:py-20`}
          >
            <h1 className="enter max-w-xl text-display text-ink">
              Your customer sends a parchi.{" "}
              <span className="text-muted">
                You get the order with the bill done.
              </span>
            </h1>
            <p
              className="enter mt-5 max-w-md text-lg leading-relaxed text-pretty text-ink-2"
              style={enter(1)}
            >
              Your customer types their list the way they say it at your
              counter, in Hindi, English or Hinglish. Parchi checks your stock,
              makes the bill and sends you the order. You keep serving.
            </p>
            <div
              className="enter mt-8 flex flex-wrap items-center gap-3"
              style={enter(2)}
            >
              <TryOrder />
              <Link href="/shop" className="btn-ghost h-11 px-5">
                See the shop board
              </Link>
            </div>
          </div>
          <div className="stage flex items-center justify-center px-5 py-10 lg:px-4 lg:py-9">
            <Preview />
          </div>
        </section>

        <section className={band}>
          <Reveal as="h2" className="text-display text-ink">
            You serve the counter.{" "}
            <span className="text-muted lg:block">Parchi takes the order.</span>
          </Reveal>
          <div className="mt-10 grid gap-8 lg:mt-12 lg:grid-cols-[1fr_1.12fr] lg:gap-0">
            <Reveal
              as="p"
              className="max-w-md text-lg leading-relaxed text-ink-2 lg:pr-12"
            >
              Right now the order comes on a phone call or WhatsApp while you
              are weighing dal. You write it down and make the bill later.
              Parchi does both for you.
            </Reveal>
            <Stagger
              as="dl"
              className="divide-y divide-line border-y border-line"
            >
              {JOBS.map((job) => (
                <StaggerItem
                  key={job.title}
                  className="py-5 lg:pl-(--rail-pad)"
                >
                  <dt className="text-heading text-ink">{job.title}</dt>
                  <dd className="mt-1.5 max-w-prose text-base leading-relaxed text-ink-2">
                    {job.body}
                  </dd>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>

        <section className={band}>
          <Reveal as="h2" className="text-display text-ink">
            The AI only reads the message.{" "}
            <span className="text-muted lg:block">
              Your price list decides every price.
            </span>
          </Reveal>
          <Reveal
            as="p"
            delay={0.06}
            className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-2"
          >
            The AI never writes a price, so it cannot make one up. It only works
            out which items your customer wants and how many. You can watch each
            step next to the order chat.
          </Reveal>

          <Stagger
            as="ol"
            gap={0.09}
            className={`${bleed} mt-12 grid divide-y divide-line border-y border-line lg:grid-cols-3 lg:divide-x lg:divide-y-0`}
          >
            <StaggerItem as="li" className={`${cell} py-8`}>
              <StepLabel step={1} name="Customer writes" />
              <p className="mt-4 text-base leading-relaxed text-ink">
                “bhaiya 2 kilo aata, ek amul butter aur aadha kilo pyaaz bhej
                do”
              </p>
              <p className="mt-3 text-meta text-muted">
                Exactly what your customer typed.
              </p>
            </StaggerItem>
            <StaggerItem as="li" className={`${cell} py-8`}>
              <StepLabel step={2} name="AI reads" />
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
                This is all the AI gives back: what the customer wants to do and
                which of your items. It never gives a price.
              </p>
            </StaggerItem>
            <StaggerItem as="li" className={`${cell} py-8`}>
              <StepLabel step={3} name="Your price list and stock decide" />
              <ul className="mt-4 space-y-1.5 text-base text-ink">
                {SHOP_STEPS.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
              <p className="mt-3 text-meta text-muted">
                The replies your customer sees are written in advance. The AI
                does not write them.
              </p>
            </StaggerItem>
          </Stagger>

          <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1.12fr] lg:gap-0">
            <Reveal className="lg:pr-12">
              <p className="label">For the technically minded</p>
              <h3 className="mt-1.5 text-heading text-ink">Under the hood</h3>
              <p className="mt-2 max-w-md text-base leading-relaxed text-ink-2">
                We tried three open-weight models on the same order messages.
                gpt-oss-120b was the fastest, under a second for a typical
                message, and the mistakes that changed an order were fixed in
                the prompt. Parchi runs on the web today, text only. WhatsApp
                comes next.
              </p>
            </Reveal>
            <Stagger
              as="dl"
              gap={0.04}
              className="divide-y divide-line border-y border-line"
            >
              {FACTS.map((fact) => (
                <StaggerItem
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
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>

        <section id="order-api" className={band}>
          <Reveal as="h2" className="text-display text-ink">
            Their AI assistant can send the parchi too.{" "}
            <span className="text-muted lg:block">
              For you it is one more order on the board.
            </span>
          </Reveal>
          <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1.12fr] lg:gap-0">
            <div className="lg:pr-(--rail-pad)">
              <Reveal
                as="p"
                className="max-w-md text-lg leading-relaxed text-ink-2"
              >
                Some customers will let an AI assistant do their shopping. It
                orders from your shop the same way a person does, and you get
                the same bill on the same board.
              </Reveal>
              <p className="label mt-8">
                For developers: one open endpoint and a phone number.
              </p>
              <Stagger
                as="ol"
                className="mt-3 divide-y divide-line border-y border-line"
              >
                {AGENT_STEPS.map((step, index) => (
                  <StaggerItem
                    as="li"
                    key={step}
                    className="grid grid-cols-[2rem_1fr] gap-3 py-3"
                  >
                    <span className="pt-0.5 font-mono text-meta text-muted">
                      {index + 1}
                    </span>
                    <span className="text-base text-ink">{step}</span>
                  </StaggerItem>
                ))}
              </Stagger>
              <ul className="mt-8 flex flex-col gap-1">
                {AGENT_LINKS.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      className="group -mx-2 flex min-h-10 items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-wash"
                    >
                      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-0.5">
                        <span className="font-mono text-meta whitespace-nowrap text-ink">
                          <span className="text-brand">GET</span> {link.href}
                        </span>
                        <span className="text-sm text-muted">
                          {link.detail}
                        </span>
                      </span>
                      <ArrowUpRight
                        size={14}
                        strokeWidth={1.75}
                        aria-hidden
                        className="shrink-0 text-muted transition-colors group-hover:text-brand"
                      />
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mt-6 max-w-md text-meta text-muted">
                The phone number is not verified yet. Phone verification is next
                on the roadmap.
              </p>
            </div>
            <Reveal className="min-w-0 self-start">
              <ApiPanel />
            </Reveal>
          </div>
        </section>

        <section className={`${band} bg-wash`}>
          <Reveal as="h2" className="text-display text-ink">
            Try it as your customer would.{" "}
            <span className="text-muted lg:block">
              Send Sharma Kirana Store an order, then see it on the shop board.
            </span>
          </Reveal>
          <Reveal delay={0.08} className="mt-10">
            <TryOrder />
          </Reveal>
        </section>
      </main>

      <Footer />
    </MotionProvider>
  );
}
