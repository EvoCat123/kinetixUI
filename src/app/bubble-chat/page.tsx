import type { Metadata } from "next";
import { KitCard, KitPage } from "@/components/KitPage";
import { GooeyMessenger } from "@/components/kit/GooeyMessenger";
import { ComicBalloons } from "@/components/kit/ComicBalloons";
import { kitPage } from "@/lib/kit";

const page = kitPage("bubble-chat");

export const metadata: Metadata = {
  title: "BubbleChat — kinetixUI",
  description: `${page.blurb} ${page.demos.map((d) => d.name).join(" and ")}: live React components to copy.`,
};

export default function BubbleChatPage() {
  return (
    <KitPage id="bubble-chat">
      <KitCard id="gooey-messenger">
        <GooeyMessenger />
      </KitCard>
      <KitCard id="comic-balloons">
        <ComicBalloons />
      </KitCard>
    </KitPage>
  );
}
