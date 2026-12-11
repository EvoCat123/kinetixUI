import type { Metadata } from "next";
import { KitCard, KitPage } from "@/components/KitPage";
import { ThermalCamera } from "@/components/kit/ThermalCamera";
import { LiquidCrystal } from "@/components/kit/LiquidCrystal";
import { kitPage } from "@/lib/kit";

const page = kitPage("heat-touch");

export const metadata: Metadata = {
  title: "HeatTouch — kinetixUI",
  description: `${page.blurb} ${page.demos.map((d) => d.name).join(" and ")}: live React components to copy.`,
};

export default function HeatTouchPage() {
  return (
    <KitPage id="heat-touch">
      <KitCard id="thermal-camera">
        <ThermalCamera />
      </KitCard>
      <KitCard id="liquid-crystal">
        <LiquidCrystal />
      </KitCard>
    </KitPage>
  );
}
