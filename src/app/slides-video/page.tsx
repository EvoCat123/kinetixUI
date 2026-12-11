import type { Metadata } from "next";
import { ComingSoonPage } from "@/components/ComingSoonPage";

export const metadata: Metadata = {
  title: "Slides & Video — kinetixUI",
  description: "kinetixUI animations sized for slide decks and video.",
};

export default function SlidesVideoPage() {
  return (
    <ComingSoonPage
      current="slides-video"
      title="Slides & Video"
      description="Animated backgrounds sized for slide decks and video, ready to sit behind your content."
    />
  );
}
