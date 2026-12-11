import type { Metadata } from "next";
import { KitCard, KitPage } from "@/components/KitPage";
import { ApertureIris } from "@/components/kit/ApertureIris";
import { LouvreBlinds } from "@/components/kit/LouvreBlinds";
import { kitPage } from "@/lib/kit";

const page = kitPage("shutter-card");

export const metadata: Metadata = {
  title: "ShutterCard — kinetixUI",
  description: `${page.blurb} ${page.demos.map((d) => d.name).join(" and ")}: live React components to copy.`,
};

export default function ShutterCardPage() {
  return (
    <KitPage id="shutter-card">
      <KitCard id="aperture-iris">
        <ApertureIris />
      </KitCard>
      <KitCard id="louvre-blinds">
        <LouvreBlinds />
      </KitCard>
    </KitPage>
  );
}
