"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { type GlossSpec, getEngine, type Ink, type Paint } from "./engine";

const BLEED = 28;

/** Room round the host for shadow. A canvas is replaced, so inset alone will not size it. */
const bled = (b: number): React.CSSProperties => ({
  top: -b,
  left: -b,
  width: `calc(100% + ${b * 2}px)`,
  height: `calc(100% + ${b * 2}px)`,
});

/** Runs the varnish pass over `host` with `paint`, re-pressing on resize. */
function useVarnish(
  makeSpec: (host: HTMLElement, canvas: HTMLCanvasElement) => GlossSpec,
) {
  const host = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const make = useRef(makeSpec);
  make.current = makeSpec;

  useEffect(() => {
    const el = host.current;
    const cv = canvas.current;
    const engine = el && cv && getEngine();
    if (!el || !cv || !engine) return;
    let live = true;
    const press = () => live && engine.press(cv, make.current(el, cv));
    engine.add(cv, make.current(el, cv), () => el.setAttribute("data-lit", ""));
    const ro = new ResizeObserver(press);
    // Text must be measured in its real face, not the fallback.
    document.fonts.ready.then(() => {
      if (live) ro.observe(el);
    });
    return () => {
      live = false;
      ro.disconnect();
      engine.remove(cv);
      el.removeAttribute("data-lit");
    };
  }, []);

  return { host, canvas };
}

/** Varnish takes its colour from the board it sits on (.softtouch or .pine). */
const boardInk = (el: HTMLElement): Ink =>
  getComputedStyle(el).getPropertyValue("--gloss-ink").trim() === "bone"
    ? "bone"
    : "pine";

/** Redraws the element's own laid-out text, glyph by glyph, where the browser put it. */
const paintText =
  (host: HTMLElement): Paint =>
  (ctx) => {
    const label = host.querySelector<HTMLElement>("[data-gloss-text]");
    if (!label) return;
    const base = label.getBoundingClientRect();
    const ox = label.offsetLeft + BLEED - base.left;
    const oy = label.offsetTop + BLEED - base.top;
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    ctx.textBaseline = "alphabetic";
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent) continue;
      const cs = getComputedStyle(parent);
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const ascent = ctx.measureText("x").fontBoundingBoxAscent;
      const text = node.textContent ?? "";
      let at = 0;
      for (const ch of text) {
        range.setStart(node, at);
        at += ch.length;
        range.setEnd(node, at);
        if (!ch.trim()) continue;
        const r = range.getClientRects()[0];
        if (r) ctx.fillText(ch, r.left + ox, r.top + oy + ascent);
      }
    }
  };

/**
  Text set in raised spot gloss. Use only at display sizes: as on press, varnish needs
  a heavy stroke to hold a reflection. Small copy is printed matte instead.
*/
export function Gloss({
  as: Tag = "span",
  children,
  className,
  thickness = 1,
  id,
}: {
  as?: "span" | "h1" | "h2" | "div";
  children: React.ReactNode;
  className?: string;
  thickness?: number;
  id?: string;
}) {
  const { host, canvas } = useVarnish((el) => {
    const size = Number.parseFloat(getComputedStyle(el).fontSize);
    return {
      ink: boardInk(el),
      thickness,
      gauge: size * 0.13,
      maxDpr: 2,
      paint: paintText(el),
    };
  });
  return (
    <Tag
      // biome-ignore lint/suspicious/noExplicitAny: polymorphic ref
      ref={host as any}
      id={id}
      className={cn("gloss", Tag === "span" && "inline-block", className)}
    >
      <span data-gloss-text className="gloss-text">
        {children}
      </span>
      <canvas
        ref={canvas}
        aria-hidden
        className="gloss-canvas"
        style={bled(BLEED)}
      />
    </Tag>
  );
}

/**
  A varnished shape that fills its (positioned) parent: a button face, a frame, a blind
  pattern. The parent keeps its own content on top.
*/
export function GlossShape({
  paint,
  ink = "lime",
  thickness = 1,
  gauge = 16,
  bleed = BLEED,
  maxDpr = 2,
  className,
}: {
  paint: (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    host: HTMLElement,
  ) => void;
  ink?: Ink;
  thickness?: number;
  gauge?: number;
  bleed?: number;
  maxDpr?: number;
  className?: string;
}) {
  const { host, canvas } = useVarnish((el) => ({
    ink,
    thickness,
    gauge,
    maxDpr,
    paint: (ctx, w, h) => {
      ctx.translate(bleed, bleed);
      paint(ctx, w - bleed * 2, h - bleed * 2, el);
    },
  }));
  return (
    <span
      ref={host}
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 block", className)}
    >
      <canvas ref={canvas} className="gloss-canvas" style={bled(bleed)} />
    </span>
  );
}
