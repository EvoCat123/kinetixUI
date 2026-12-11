import type { Metadata } from "next";
import { BlankPage } from "@/components/BlankPage";

export const metadata: Metadata = {
  title: "BubbleChat — kinetixUI",
};

export default function BubbleChatPage() {
  return <BlankPage current="bubble-chat" />;
}
