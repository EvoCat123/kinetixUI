import type { Metadata } from "next";
import { KitCard, KitPage } from "@/components/KitPage";
import { GoldFoilTicket } from "@/components/kit/GoldFoilTicket";
import { HoloCoupon } from "@/components/kit/HoloCoupon";
import { kitPage } from "@/lib/kit";

const page = kitPage("scratch-card");

export const metadata: Metadata = {
  title: "ScratchCard — kinetixUI",
  description: `${page.blurb} ${page.demos.map((d) => d.name).join(" and ")}: live React components to copy.`,
};

export default function ScratchCardPage() {
  return (
    <KitPage id="scratch-card">
      <KitCard id="gold-foil-ticket">
        <GoldFoilTicket />
      </KitCard>
      <KitCard id="holo-coupon">
        <HoloCoupon />
      </KitCard>
    </KitPage>
  );
}
