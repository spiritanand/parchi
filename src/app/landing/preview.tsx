import { Check } from "lucide-react";

const BILL = [
  { name: "Atta (loose)", qty: "2 kg", amount: "₹90" },
  { name: "Amul Butter 100 g", qty: "× 1", amount: "₹60" },
  { name: "Pyaaz", qty: "500 g", amount: "₹20" },
  { name: "Sunfeast Yippee Noodles", qty: "× 1", amount: "₹14" },
];

const SUBSTITUTES = [
  { label: "Sunfeast Yippee Noodles · ₹14", picked: true },
  { label: "Top Ramen Noodles · ₹12", picked: false },
];

const MOTION = `
@keyframes parchi-land {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
.parchi-land { animation: parchi-land 560ms cubic-bezier(0.16, 1, 0.3, 1) 450ms both; }
@media (prefers-reduced-motion: reduce) {
  .parchi-land { animation: none; }
}
`;

function Customer({ children }: { children: string }) {
  return (
    <p className="ml-auto max-w-[80%] rounded-lg border border-line bg-raise px-3 py-2 text-meta text-ink">
      {children}
    </p>
  );
}

function Shop({ children }: { children: string }) {
  return <p className="max-w-[88%] text-meta text-ink-2">{children}</p>;
}

function Slip() {
  return (
    <div className="parchi w-[276px] max-w-full px-3.5 pt-3.5 text-ink">
      <div className="text-meta font-medium">Sharma Kirana Store</div>
      <div className="text-xs text-muted">Parchi</div>
      <ul className="mt-2.5 space-y-1 border-t border-dashed border-line-strong pt-2.5 font-mono text-xs">
        {BILL.map((line) => (
          <li key={line.name} className="flex items-baseline gap-1.5">
            <span className="min-w-0">{line.name}</span>
            <span className="parchi-leader min-w-2" />
            <span className="shrink-0 text-muted">{line.qty}</span>
            <span className="w-8 shrink-0 text-right tabular-nums">
              {line.amount}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-2.5 flex items-baseline justify-between border-t border-ink pt-2">
        <span className="text-meta font-medium">Kul</span>
        <span className="font-mono text-sm font-medium tabular-nums">₹184</span>
      </div>
    </div>
  );
}

function Ticket() {
  return (
    <div className="parchi-land sm:absolute sm:right-0 sm:bottom-5 sm:w-[188px]">
      <div className="parchi px-3.5 pt-3.5 text-ink">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-mono text-base leading-tight font-medium tracking-[0.04em]">
              K7R2M
            </div>
            <div className="text-xs text-muted">Shop board</div>
          </div>
          <span className="chip-warn">
            <span className="dot" />
            New
          </span>
        </div>
        <p className="mt-2.5 border-t border-dashed border-line-strong pt-2.5 text-xs leading-relaxed text-ink-2">
          Atta 2 kg, Amul Butter, Pyaaz 500 g, Yippee Noodles
        </p>
        <div className="mt-2.5 flex items-baseline justify-between border-t border-ink pt-2">
          <span className="text-xs font-medium">Total</span>
          <span className="font-mono text-sm font-medium tabular-nums">
            ₹184
          </span>
        </div>
        <div className="mt-2.5 flex h-7 items-center justify-center rounded-md border border-line-strong text-xs font-medium">
          Mark packed
        </div>
      </div>
    </div>
  );
}

export function Preview() {
  return (
    <div className="w-full max-w-[372px] sm:max-w-[496px]">
      <style href="parchi-landing-motion" precedence="default">
        {MOTION}
      </style>
      <p className="sr-only">
        Example order. A customer writes "bhaiya 2 kilo aata, ek amul butter aur
        aadha kilo pyaaz bhej do", then asks for Maggi. Maggi Noodles is out of
        stock, so Parchi offers Sunfeast Yippee Noodles at ₹14 or Top Ramen
        Noodles at ₹12. The customer picks Yippee. The bill from Sharma Kirana
        Store lists Atta (loose) 2 kg ₹90, Amul Butter 100 g ₹60, Pyaaz 500 g
        ₹20 and Sunfeast Yippee Noodles ₹14, total ₹184. The same order shows on
        the shop board as New.
      </p>
      <div aria-hidden className="relative flex flex-col gap-3">
        <div className="rounded-lg border border-line bg-paper sm:w-[372px]">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <span className="text-meta font-medium text-ink">
              Sharma Kirana Store
            </span>
            <span className="text-xs text-muted">Order chat</span>
          </div>
          <div className="flex flex-col gap-3 p-4">
            <Customer>
              bhaiya 2 kilo aata, ek amul butter aur aadha kilo pyaaz bhej do
            </Customer>
            <Shop>3 cheezein cart mein daal di hain.</Shop>
            <Customer>ek maggi bhi</Customer>
            <div>
              <Shop>
                Maggi Noodles abhi khatam hai. Iski jagah yeh le sakte hain:
              </Shop>
              <div className="mt-2 flex flex-col items-start gap-1.5">
                {SUBSTITUTES.map((s) => (
                  <span
                    key={s.label}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-meta font-medium ${
                      s.picked
                        ? "border-brand text-brand"
                        : "border-line-strong text-ink-2"
                    }`}
                  >
                    {s.picked && <Check size={14} strokeWidth={2} />}
                    {s.label}
                  </span>
                ))}
              </div>
            </div>
            <div className="pt-1">
              <Slip />
            </div>
            <span className="chip-ok self-start">
              <span className="dot" />
              Order placed
            </span>
          </div>
        </div>
        <Ticket />
      </div>
    </div>
  );
}
