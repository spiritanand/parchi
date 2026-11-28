import type { Metadata } from "next";
import { Landing } from "./landing/landing";

export const metadata: Metadata = {
  title: "Parchi — kirana orders on chat",
  description:
    "An order desk for a kirana shop that works on chat. Customers write the order in Hinglish, Hindi or English. Parchi builds the cart, checks stock, totals the bill and puts the order on the shopkeeper's board.",
};

export default function Home() {
  return <Landing />;
}
