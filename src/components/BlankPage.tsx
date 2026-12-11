import { SiteHeader } from "@/components/SiteHeader";
import type { NavId } from "@/lib/nav";
import { THEME_MAP } from "@/lib/themes";

/** A header section with nothing on its page yet: just the header. */
export function BlankPage({ current }: { current: NavId }) {
  return (
    <div className="relative min-h-screen bg-[#120F16] text-zinc-100">
      <SiteHeader current={current} accent={THEME_MAP.halos.colors[1]} wide />
      <main />
    </div>
  );
}
