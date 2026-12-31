import type { StoreContent } from "@/config";

// Fewer texts than this would leave a gap at the end of the bar
const MIN_ITEMS = 5;

export function Marquee({ content }: { content: StoreContent["marquee"] }) {
  const { items } = content;
  const half = Array.from(
    { length: Math.ceil(MIN_ITEMS / items.length) },
    () => items,
  ).flat();
  const doubled = [...half, ...half];
  return (
    <section className="border-y border-hairline-soft bg-ink py-5 overflow-hidden">
      <div className="marquee-track flex whitespace-nowrap gap-12 text-canvas font-display text-2xl uppercase tracking-widest">
        {doubled.map((item, i) => (
          <span key={i} className="flex items-center gap-12">
            {item.text}
            <span className="text-sale text-3xl leading-none">✦</span>
          </span>
        ))}
      </div>
    </section>
  );
}
