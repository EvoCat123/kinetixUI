import type { Metadata } from "next";
import { BlankPage } from "@/components/BlankPage";

export const metadata: Metadata = {
  title: "ScratchCard — kinetixUI",
};

export default function ScratchCardPage() {
  return <BlankPage current="scratch-card" />;
}
