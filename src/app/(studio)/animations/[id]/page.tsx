import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ANIMATIONS, ANIMATION_MAP } from "@/lib/animations";

type Params = Promise<{ id: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return ANIMATIONS.map((a) => ({ id: a.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const anim = ANIMATION_MAP[(await params).id];
  if (!anim) return {};
  return {
    title: `${anim.name} — kinetixUI`,
    description: `${anim.description} Tune every colour and the motion, then copy a component that works the moment you paste it.`,
  };
}

/** Drawn by the layout's AnimationStudio, which reads the animation from the URL. */
export default async function AnimationPage({ params }: { params: Params }) {
  if (!ANIMATION_MAP[(await params).id]) notFound();
  return null;
}
