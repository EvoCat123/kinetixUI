import type { Metadata } from "next";
import { KitCard, KitPage } from "@/components/KitPage";
import { InstantClassic } from "@/components/kit/InstantClassic";
import { DarkroomTray } from "@/components/kit/DarkroomTray";
import { kitPage } from "@/lib/kit";

const page = kitPage("polaroid-develop");

export const metadata: Metadata = {
  title: "PolaroidDevelop — kinetixUI",
  description: `${page.blurb} ${page.demos.map((d) => d.name).join(" and ")}: live React components to copy.`,
};

export default function PolaroidDevelopPage() {
  return (
    <KitPage id="polaroid-develop">
      <KitCard id="instant-classic">
        <InstantClassic />
      </KitCard>
      <KitCard id="darkroom-tray">
        <DarkroomTray />
      </KitCard>
    </KitPage>
  );
}
