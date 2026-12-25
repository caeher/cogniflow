import { Markdown } from "@/components/markdown";
import type { BlockOf } from "@/lib/genui/schema";

export function Explanation({ block }: { block: BlockOf<"explanation"> }) {
  return <Markdown>{block.markdown}</Markdown>;
}
