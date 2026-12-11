import type { Metadata } from "next";
import { KitCard, KitPage } from "@/components/KitPage";
import { DuneNight } from "@/components/kit/DuneNight";
import { TideClock } from "@/components/kit/TideClock";
import { kitPage } from "@/lib/kit";

const page = kitPage("wallpapers");

export const metadata: Metadata = {
  title: "Wallpapers — kinetixUI",
  description: `${page.blurb} ${page.demos.map((d) => d.name).join(" and ")}: live React components to copy.`,
};

export default function WallpapersPage() {
  return (
    <KitPage id="wallpapers">
      <KitCard id="dune-night">
        <DuneNight />
      </KitCard>
      <KitCard id="tide-clock">
        <TideClock />
      </KitCard>
    </KitPage>
  );
}
