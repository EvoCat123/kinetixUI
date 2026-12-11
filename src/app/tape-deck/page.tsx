import type { Metadata } from "next";
import { KitCard, KitPage } from "@/components/KitPage";
import { CassetteDeck } from "@/components/kit/CassetteDeck";
import { ReelToReel } from "@/components/kit/ReelToReel";
import { kitPage } from "@/lib/kit";

const page = kitPage("tape-deck");

export const metadata: Metadata = {
  title: "TapeDeck — kinetixUI",
  description: `${page.blurb} ${page.demos.map((d) => d.name).join(" and ")}: live React components to copy.`,
};

export default function TapeDeckPage() {
  return (
    <KitPage id="tape-deck">
      <KitCard id="cassette-deck">
        <CassetteDeck />
      </KitCard>
      <KitCard id="reel-to-reel">
        <ReelToReel />
      </KitCard>
    </KitPage>
  );
}
