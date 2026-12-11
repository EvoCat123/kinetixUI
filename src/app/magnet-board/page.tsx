import type { Metadata } from "next";
import { BlankPage } from "@/components/BlankPage";

export const metadata: Metadata = {
  title: "MagnetBoard — kinetixUI",
};

export default function MagnetBoardPage() {
  return <BlankPage current="magnet-board" />;
}
