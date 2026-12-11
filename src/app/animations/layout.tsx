import type { ReactNode } from "react";
import { AnimationStudio } from "@/components/studio/AnimationStudio";

/**
 * The gallery (/animations/) and each animation's editor (/animations/<id>/) are one client component that lives
 * here, so moving between them keeps what was tuned and the live canvases. The pages only add metadata.
 */
export default function AnimationsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AnimationStudio />
      {children}
    </>
  );
}
