"use client";

import { cn } from "@/lib/utils";
import { Gloss, GlossShape } from "./gloss";

/* Code 39: each character is nine elements, bar first, w(ide) or n(arrow). */
const CODE39: Record<string, string> = {
  "*": "nwnnwnwnn",
  A: "wnnnnwnnw",
  B: "nnwnnwnnw",
  D: "nnnnwwnnw",
  E: "wnnnwwnnn",
  N: "nnnnwnnww",
  O: "wnnnwnnwn",
  R: "wnnnnnwwn",
};

const NAME = "ONBOARDER";
/** Start and stop symbols flank the name, so the bars run past the word on both sides. */
const SYMBOLS = [..."*ONBOARDER*"];
const WIDE = 2.5;
/** Six narrow and three wide elements, plus the gap before the next symbol. */
const PITCH = 6 + 3 * WIDE + 1;

const BARS = SYMBOLS.flatMap((ch, s) => {
  let x = s * PITCH + 0.5;
  return [...CODE39[ch]].flatMap((t, i) => {
    const w = t === "w" ? WIDE : 1;
    const bar = i % 2 === 0 ? [{ x, w }] : [];
    x += w;
    return bar;
  });
});

function paintBars(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const unit = w / (SYMBOLS.length * PITCH);
  for (const b of BARS) ctx.fillRect(b.x * unit, 0, b.w * unit, h);
}

/**
  The brand at full width: the name as a barcode in blind varnish, each letter standing
  under its own symbol. Sized in container units so it scales as one piece of artwork.
*/
export function BrandBarcode({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("@container select-none", className)}>
      <div className="relative h-[34cqw] sm:h-[20cqw]">
        <GlossShape
          paint={paintBars}
          ink="blind-deep"
          gauge={13}
          bleed={8}
          thickness={1.1}
        />
      </div>
      <Gloss as="div" className="mt-[-3.9cqw] text-[10.9cqw] leading-none">
        <span
          className="grid"
          style={{
            gridTemplateColumns: `repeat(${SYMBOLS.length}, 1fr)`,
            letterSpacing: 0,
          }}
        >
          {[...NAME].map((ch, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed word
              key={i}
              className="flex justify-center"
              style={{ gridColumn: i + 2 }}
            >
              {ch}
            </span>
          ))}
        </span>
      </Gloss>
    </div>
  );
}
