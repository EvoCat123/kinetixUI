import type { Metadata } from "next";
import { BlankPage } from "@/components/BlankPage";

export const metadata: Metadata = {
  title: "ShutterCard — kinetixUI",
};

export default function ShutterCardPage() {
  return <BlankPage current="shutter-card" />;
}
