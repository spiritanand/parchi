import type { Metadata } from "next";
import { Chat } from "@/components/chat";

export const metadata: Metadata = {
  title: "Order — Parchi",
};

export default function Order() {
  return <Chat />;
}
