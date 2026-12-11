import type { Metadata } from "next";
import { ComingSoonPage } from "@/components/ComingSoonPage";

export const metadata: Metadata = {
  title: "Wallpapers — kinetixUI",
  description: "Desktop and phone wallpapers made from kinetixUI animations.",
};

export default function WallpapersPage() {
  return (
    <ComingSoonPage
      current="wallpapers"
      title="Wallpapers"
      description="Desktop and phone wallpapers made from kinetixUI animations."
    />
  );
}
