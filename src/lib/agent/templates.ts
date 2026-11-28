import { priceLabel, qtyLabel, SHOP, type Sku, type Unit } from "@/lib/catalog";
import type { Lang } from "./types";

export type Templates = {
  added: (items: string[]) => string;
  which: (said: string) => string;
  outOfStockWithSubs: (name: string) => string;
  outOfStock: (name: string) => string;
  notFound: (said: string[]) => string;
  badQty: (name: string, unit: Unit) => string;
  removed: (names: string[]) => string;
  updated: (items: string[]) => string;
  notInCart: (said: string[]) => string;
  notUnderstood: string;
  info: (name: string, price: string, inStock: boolean) => string;
  billReady: string;
  emptyCart: string;
  placed: string;
  cancelled: string;
  changeBill: string;
  canDo: string;
  modelFailed: string;
  tooLong: string;
  dbFailed: string;
  stockChanged: (names: string[]) => string;
  cartTitle: string;
  billTitle: string;
  placedTitle: string;
  total: string;
  getBill: string;
  confirm: string;
  change: string;
  placedNote: string;
  qty: (unit: Unit, qty: number) => string;
  price: (sku: Sku) => string;
};

function joinWith(items: string[], and: string): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${and} ${items[items.length - 1]}`;
}

const quoted = (items: string[]) => items.map((s) => `"${s}"`);

// An empty entry is an item the model named in words the customer did not use; it is never echoed.
function named(
  said: string[],
  list: (items: string[]) => string,
  fallback: string,
): string {
  const shown = said.filter(Boolean);
  return shown.length ? list(shown) : fallback;
}

const hinglish: Templates = {
  added: (items) => `Ho gaya. Cart mein daal diya: ${joinWith(items, "aur")}.`,
  which: (said) =>
    said ? `${said} mein kaun sa chahiye?` : "Kaun sa chahiye?",
  outOfStockWithSubs: (name) =>
    `${name} abhi khatam hai. Iski jagah yeh le sakte hain:`,
  outOfStock: (name) => `${name} abhi khatam hai. Kuch aur chahiye to bataiye.`,
  notFound: (said) =>
    named(
      said,
      (s) =>
        `${joinWith(quoted(s), "aur")} hamare paas nahi ${s.length > 1 ? "hain" : "hai"}.`,
      "Yeh hamare paas nahi hai.",
    ),
  badQty: (name, unit) =>
    unit === "kg"
      ? `${name} ki itni quantity nahi mil sakti. 250 g se 25 kg tak, paav kilo ke hisaab se bataiye.`
      : `${name} ki itni quantity nahi mil sakti. 1 se 24 tak ka poora number bataiye.`,
  removed: (names) => `Cart se hata diya: ${joinWith(names, "aur")}.`,
  updated: (items) => `Theek hai, ab cart mein: ${joinWith(items, "aur")}.`,
  notInCart: (said) =>
    named(
      said,
      (s) =>
        `${joinWith(quoted(s), "aur")} abhi cart mein nahi ${s.length > 1 ? "hain" : "hai"}.`,
      "Yeh abhi cart mein nahi hai.",
    ),
  notUnderstood: "Yeh theek se samajh nahi aaya. Ek baar phir bataiye.",
  info: (name, price, inStock) =>
    inStock
      ? `Haan, ${name} hai. ${price}.`
      : `${name} abhi khatam hai. ${price}.`,
  billReady: "Yeh raha aapka bill. Order laga dein?",
  emptyCart: "Cart abhi khaali hai. Bataiye kya bhejna hai.",
  placed: "Order lag gaya. Dukaan ko aapki parchi mil gayi.",
  cancelled: "Theek hai, order cancel kar diya. Cart ab khaali hai.",
  changeBill: "Theek hai, bataiye kya badalna hai. Cart yeh raha.",
  canDo: `Main sirf ${SHOP.name} ka order le sakta hoon. Bataiye kya bhejna hai, jaise "2 kilo aata aur ek Amul butter".`,
  modelFailed:
    "Yeh samajh nahi aaya, aur kuch badla nahi hai. Ek baar phir likhiye.",
  tooLong: "Message bahut lamba hai. 500 akshar se chhota likhiye.",
  dbFailed:
    "Abhi system mein dikkat aa gayi, aur kuch badla nahi hai. Thodi der mein phir likhiye.",
  stockChanged: (names) =>
    `Maaf kijiye, ${joinWith(names, "aur")} ka stock abhi abhi khatam ho gaya, isliye ${names.length > 1 ? "inhe" : "ise"} cart se hata diya.`,
  cartTitle: "Cart",
  billTitle: "Parchi",
  placedTitle: "Order lag gaya",
  total: "Total",
  getBill: "Bill banao",
  confirm: "Order confirm karo",
  change: "Kuch badalna hai",
  placedNote: "Dukaan aapka order pack karke bhej degi.",
  qty: qtyLabel,
  price: priceLabel,
};

const hindi: Templates = {
  added: (items) => `हो गया। कार्ट में डाल दिया: ${joinWith(items, "और")}।`,
  which: (said) => (said ? `${said} में कौन सा चाहिए?` : "कौन सा चाहिए?"),
  outOfStockWithSubs: (name) => `${name} अभी खत्म है। इसकी जगह ये ले सकते हैं:`,
  outOfStock: (name) => `${name} अभी खत्म है। कुछ और चाहिए तो बताइए।`,
  notFound: (said) =>
    named(
      said,
      (s) =>
        `${joinWith(quoted(s), "और")} हमारे पास नहीं ${s.length > 1 ? "हैं" : "है"}।`,
      "यह हमारे पास नहीं है।",
    ),
  badQty: (name, unit) =>
    unit === "kg"
      ? `${name} की इतनी मात्रा नहीं मिल सकती। 250 ग्राम से 25 किलो तक, पाव किलो के हिसाब से बताइए।`
      : `${name} की इतनी मात्रा नहीं मिल सकती। 1 से 24 तक की पूरी संख्या बताइए।`,
  removed: (names) => `कार्ट से हटा दिया: ${joinWith(names, "और")}।`,
  updated: (items) => `ठीक है, अब कार्ट में: ${joinWith(items, "और")}।`,
  notInCart: (said) =>
    named(
      said,
      (s) =>
        `${joinWith(quoted(s), "और")} अभी कार्ट में नहीं ${s.length > 1 ? "हैं" : "है"}।`,
      "यह अभी कार्ट में नहीं है।",
    ),
  notUnderstood: "यह ठीक से समझ नहीं आया। एक बार फिर बताइए।",
  info: (name, price, inStock) =>
    inStock ? `हाँ, ${name} है। ${price}।` : `${name} अभी खत्म है। ${price}।`,
  billReady: "यह रहा आपका बिल। ऑर्डर लगा दें?",
  emptyCart: "कार्ट अभी खाली है। बताइए क्या भेजना है।",
  placed: "ऑर्डर लग गया। दुकान को आपकी पर्ची मिल गई।",
  cancelled: "ठीक है, ऑर्डर कैंसल कर दिया। कार्ट अब खाली है।",
  changeBill: "ठीक है, बताइए क्या बदलना है। कार्ट यह रहा।",
  canDo: `मैं सिर्फ़ ${SHOP.name} का ऑर्डर ले सकता हूँ। बताइए क्या भेजना है, जैसे "2 किलो आटा और एक अमूल बटर"।`,
  modelFailed: "यह समझ नहीं आया, और कुछ बदला नहीं है। एक बार फिर लिखिए।",
  tooLong: "संदेश बहुत लंबा है। 500 अक्षर से छोटा लिखिए।",
  dbFailed: "अभी सिस्टम में दिक्कत आ गई, और कुछ बदला नहीं है। थोड़ी देर में फिर लिखिए।",
  stockChanged: (names) =>
    `माफ़ कीजिए, ${joinWith(names, "और")} का स्टॉक अभी-अभी खत्म हो गया, इसलिए ${names.length > 1 ? "इन्हें" : "इसे"} कार्ट से हटा दिया।`,
  cartTitle: "कार्ट",
  billTitle: "पर्ची",
  placedTitle: "ऑर्डर लग गया",
  total: "कुल",
  getBill: "बिल बनाएँ",
  confirm: "ऑर्डर कन्फ़र्म करें",
  change: "कुछ बदलना है",
  placedNote: "दुकान आपका ऑर्डर पैक करके भेज देगी।",
  qty: (unit, qty) =>
    unit === "pc" ? `× ${qty}` : qty < 1 ? `${qty * 1000} ग्राम` : `${qty} किलो`,
  price: (s) => (s.unit === "kg" ? `₹${s.price}/किलो` : `₹${s.price}`),
};

const english: Templates = {
  added: (items) => `Done. Added ${joinWith(items, "and")} to your cart.`,
  which: (said) =>
    said ? `Which ${said} would you like?` : "Which one would you like?",
  outOfStockWithSubs: (name) =>
    `${name} is out of stock right now. You could take one of these instead:`,
  outOfStock: (name) =>
    `${name} is out of stock right now. Tell me if you need anything else.`,
  notFound: (said) =>
    named(
      said,
      (s) => `We don't stock ${joinWith(quoted(s), "or")}.`,
      "We don't stock that.",
    ),
  badQty: (name, unit) =>
    unit === "kg"
      ? `${name} can't be ordered in that amount. Choose 250 g to 25 kg, in steps of 250 g.`
      : `${name} can't be ordered in that amount. Choose a whole number from 1 to 24.`,
  removed: (names) => `Removed ${joinWith(names, "and")} from your cart.`,
  updated: (items) => `Done. Your cart now has ${joinWith(items, "and")}.`,
  notInCart: (said) =>
    named(
      said,
      (s) =>
        `${joinWith(quoted(s), "and")} ${s.length > 1 ? "are" : "is"} not in your cart.`,
      "That is not in your cart.",
    ),
  notUnderstood: "I didn't quite get that. Please say it once more.",
  info: (name, price, inStock) =>
    inStock
      ? `Yes, we have ${name}. ${price}.`
      : `${name} is out of stock right now. ${price}.`,
  billReady: "Here is your bill. Shall I place the order?",
  emptyCart: "Your cart is empty. Tell me what to send.",
  placed: "Order placed. The shop has your parchi.",
  cancelled: "Okay, order cancelled. Your cart is empty now.",
  changeBill: "Sure, tell me what to change. Here is your cart.",
  canDo: `I can only take orders for ${SHOP.name}. Tell me what to send, like "2 kg atta and one Amul butter".`,
  modelFailed:
    "I didn't understand that, and nothing has changed. Please write it once more.",
  tooLong: "That message is too long. Please keep it under 500 characters.",
  dbFailed:
    "Something went wrong on our side, and nothing has changed. Please try again in a moment.",
  stockChanged: (names) =>
    `Sorry, ${joinWith(names, "and")} just went out of stock, so I took ${names.length > 1 ? "them" : "it"} out of your cart.`,
  cartTitle: "Cart",
  billTitle: "Your bill",
  placedTitle: "Order placed",
  total: "Total",
  getBill: "Get the bill",
  confirm: "Confirm order",
  change: "Change something",
  placedNote: "The shop will pack your order and send it over.",
  qty: qtyLabel,
  price: priceLabel,
};

const BY_LANG: Record<Lang, Templates> = { hinglish, hindi, english };

export function templates(lang: Lang): Templates {
  return BY_LANG[lang] ?? hinglish;
}
