import type { Metadata } from "next";
import { BlankPage } from "@/components/BlankPage";

export const metadata: Metadata = {
  title: "XRayLens — kinetixUI",
};

export default function XRayLensPage() {
  return <BlankPage current="x-ray-lens" />;
}
