export type Lang = "hinglish" | "hindi" | "english";

export type CartLine = { skuId: string; qty: number };

export type Ask = {
  kind: "which" | "sub";
  subject: string;
  qty: number;
  options: string[];
};

export type PendingBill = {
  createdTurn: number;
  createdAt: number;
  total: number;
};

export type SessionState = {
  turn: number;
  lang: Lang;
  cart: CartLine[];
  asks: Ask[];
  pending: PendingBill | null;
  lastOrderId: string | null;
};

export const emptyState = (): SessionState => ({
  turn: 0,
  lang: "hinglish",
  cart: [],
  asks: [],
  pending: null,
  lastOrderId: null,
});

export type Tap =
  | { kind: "add"; skuId: string; qty: number }
  | { kind: "checkout" }
  | { kind: "confirm"; token: number }
  | { kind: "change" };

export type TurnInput =
  | { type: "text"; text: string }
  | { type: "tap"; tap: Tap };

export type LineView = { name: string; qty: string; amount: number };

export type Block =
  | { type: "text"; text: string }
  | {
      type: "options";
      options: Array<{ skuId: string; qty: number; label: string }>;
    }
  | {
      type: "cart";
      title: string;
      lines: LineView[];
      total: number;
      totalLabel: string;
      billLabel: string;
    }
  | {
      type: "bill";
      title: string;
      shop: string;
      lines: LineView[];
      total: number;
      totalLabel: string;
      confirmLabel: string;
      changeLabel: string;
      token: number;
    }
  | {
      type: "placed";
      title: string;
      shop: string;
      orderId: string;
      lines: LineView[];
      total: number;
      totalLabel: string;
      note: string;
    };

export type StepStatus = "info" | "ok" | "blocked" | "error";
export type Step = {
  kind: "input" | "model" | "guard" | "tool" | "state";
  label: string;
  detail: string;
  status: StepStatus;
};

export type TurnRecord = {
  id: number;
  input: TurnInput;
  reply: Block[];
  steps: Step[];
  createdAt: number;
};
