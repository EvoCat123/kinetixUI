import type { Metadata } from "next";
import { BlankPage } from "@/components/BlankPage";

export const metadata: Metadata = {
  title: "TapeDeck — kinetixUI",
};

export default function TapeDeckPage() {
  return <BlankPage current="tape-deck" />;
}
