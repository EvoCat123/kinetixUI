import type { Metadata } from "next";
import { BlankPage } from "@/components/BlankPage";

export const metadata: Metadata = {
  title: "HeatTouch — kinetixUI",
};

export default function HeatTouchPage() {
  return <BlankPage current="heat-touch" />;
}
