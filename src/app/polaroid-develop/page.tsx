import type { Metadata } from "next";
import { BlankPage } from "@/components/BlankPage";

export const metadata: Metadata = {
  title: "PolaroidDevelop — kinetixUI",
};

export default function PolaroidDevelopPage() {
  return <BlankPage current="polaroid-develop" />;
}
