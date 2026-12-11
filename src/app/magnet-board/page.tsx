import type { Metadata } from "next";
import { KitCard, KitPage } from "@/components/KitPage";
import { FridgePoetry } from "@/components/kit/FridgePoetry";
import { IronFilings } from "@/components/kit/IronFilings";
import { kitPage } from "@/lib/kit";

const page = kitPage("magnet-board");

export const metadata: Metadata = {
  title: "MagnetBoard — kinetixUI",
  description: `${page.blurb} ${page.demos.map((d) => d.name).join(" and ")}: live React components to copy.`,
};

export default function MagnetBoardPage() {
  return (
    <KitPage id="magnet-board">
      <KitCard id="fridge-poetry">
        <FridgePoetry />
      </KitCard>
      <KitCard id="iron-filings">
        <IronFilings />
      </KitCard>
    </KitPage>
  );
}
