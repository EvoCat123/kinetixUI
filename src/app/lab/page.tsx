import type { Metadata } from "next";
import { LabStudio } from "@/components/lab/LabStudio";
import { SHAPE_LIBRARY } from "@/lib/lab/scene";
import { LAB_TEMPLATES } from "@/lib/lab/templates";

export const metadata: Metadata = {
  title: "Lab — kinetixUI",
  description: `Build your own animated scene: ${LAB_TEMPLATES.length} templates, ${SHAPE_LIBRARY.length} shapes, a colour mixer and a colour changer, ready to copy as an animated SVG.`,
};

export default function LabPage() {
  return <LabStudio />;
}
