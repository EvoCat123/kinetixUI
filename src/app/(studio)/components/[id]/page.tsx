import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KIT_DEMOS } from "@/lib/kit";

type Params = Promise<{ id: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return KIT_DEMOS.map((d) => ({ id: d.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const id = (await params).id;
  const demo = KIT_DEMOS.find((d) => d.id === id);
  if (!demo) return {};
  return {
    title: `${demo.name} — kinetixUI`,
    description: `${demo.description} Change its colours, then copy a React component that works the moment you paste it.`,
  };
}

/** Drawn by the layout's AnimationStudio, which reads the component from the URL. */
export default async function KitComponentPage({ params }: { params: Params }) {
  const id = (await params).id;
  if (!KIT_DEMOS.some((d) => d.id === id)) notFound();
  return null;
}
