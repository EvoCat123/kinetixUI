import type { Metadata } from "next";
import { KitCard, KitPage } from "@/components/KitPage";
import { LuggageScan } from "@/components/kit/LuggageScan";
import { WatchMovement } from "@/components/kit/WatchMovement";
import { kitPage } from "@/lib/kit";

const page = kitPage("x-ray-lens");

export const metadata: Metadata = {
  title: "XRayLens — kinetixUI",
  description: `${page.blurb} ${page.demos.map((d) => d.name).join(" and ")}: live React components to copy.`,
};

export default function XRayLensPage() {
  return (
    <KitPage id="x-ray-lens">
      <KitCard id="luggage-scan">
        <LuggageScan />
      </KitCard>
      <KitCard id="watch-movement">
        <WatchMovement />
      </KitCard>
    </KitPage>
  );
}
