"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { GlossShape } from "./gloss";

type Ctx = CanvasRenderingContext2D;

const radiusOf = (host: HTMLElement) =>
  Number.parseFloat(
    getComputedStyle(host.parentElement ?? host).borderTopLeftRadius,
  ) || 0;

function paintFace(ctx: Ctx, w: number, h: number, host: HTMLElement) {
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, Math.min(radiusOf(host), h / 2));
  ctx.fill();
}

/** A solid varnished face behind its parent's content. Parent needs `relative isolate`. */
export function GlossFace({ className }: { className?: string }) {
  return (
    <GlossShape
      paint={paintFace}
      ink="lime"
      gauge={18}
      thickness={1.1}
      className={cn("-z-10", className)}
    />
  );
}

/** The page's main action, pressed in the same varnish as the headings. */
export function GlossButton({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("gloss-button group", className)}>
      <GlossFace />
      {children}
    </Link>
  );
}

function paintCorners(ctx: Ctx, w: number, h: number) {
  const t = Math.max(8, w * 0.028);
  const arm = Math.min(w, h) * 0.24;
  for (const [x, y, dx, dy] of [
    [0, 0, 1, 1],
    [w, 0, -1, 1],
    [0, h, 1, -1],
    [w, h, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + arm * dx, y);
    ctx.lineTo(x + arm * dx, y + t * dy);
    ctx.lineTo(x + t * dx, y + t * dy);
    ctx.lineTo(x + t * dx, y + arm * dy);
    ctx.lineTo(x, y + arm * dy);
    ctx.closePath();
    ctx.fill();
  }
}

/** The scanner frame from the mark, varnished round its parent. */
export function GlossCorners() {
  return <GlossShape paint={paintCorners} gauge={12} thickness={1.1} />;
}

/* ---------- Blind pattern ---------- */

/*
  Motifs come from the shop floor and the mark: scanner corners, the pointer, barcode
  bars, a coin, a split dal, a grain. Each is drawn in a 100-unit square.
*/
const MOTIFS: Array<(c: Ctx) => void> = [
  // scanner corner
  (c) => {
    c.moveTo(0, 0);
    c.lineTo(100, 0);
    c.lineTo(100, 30);
    c.lineTo(30, 30);
    c.lineTo(30, 100);
    c.lineTo(0, 100);
    c.closePath();
  },
  // barcode
  (c) => {
    for (const [x, w] of [
      [0, 20],
      [30, 8],
      [48, 14],
      [70, 8],
      [86, 14],
    ])
      c.rect(x, 0, w, 100);
  },
  // coin
  (c) => c.arc(50, 50, 50, 0, Math.PI * 2),
  // split dal
  (c) => {
    c.arc(46, 50, 46, Math.PI / 2, Math.PI * 1.5);
    c.closePath();
    c.moveTo(54, 4);
    c.arc(54, 50, 46, -Math.PI / 2, Math.PI / 2);
    c.closePath();
  },
  // pointer, from the mark
  (c) => {
    c.moveTo(0, 42);
    c.lineTo(100, 0);
    c.lineTo(58, 100);
    c.lineTo(46, 56);
    c.closePath();
  },
  // grain
  (c) => {
    c.moveTo(0, 100);
    c.bezierCurveTo(0, 30, 30, 0, 100, 0);
    c.bezierCurveTo(100, 70, 70, 100, 0, 100);
    c.closePath();
  },
];

/** Fixed shuffle: a 6-step walk per row keeps equal motifs from landing side by side. */
const pickAt = (i: number, j: number) =>
  (i * 5 + j * 2 + (j % 3) * (i % 2)) % 6;
const turnAt = (i: number, j: number) => (i * 3 + j * 7 + ((i * j) % 3)) % 4;

function paintPattern(ctx: Ctx, w: number, h: number, host: HTMLElement) {
  const pitch = w < 640 ? 56 : 68;
  const size = pitch * 0.68;
  const scope = host.parentElement ?? host;
  const at = host.getBoundingClientRect();
  // Keep the varnish off the copy: nothing is laid where text needs to be read.
  const clear = [...scope.querySelectorAll("[data-clear] > *")].map((el) => {
    const r = el.getBoundingClientRect();
    return {
      l: r.left - at.left - 12,
      t: r.top - at.top - 8,
      r: r.right - at.left + 12,
      b: r.bottom - at.top + 8,
    };
  });
  // Whole motifs only: a sliced one at the panel edge reads as a mistake.
  const cols = Math.floor(w / pitch);
  const rows = Math.floor(h / pitch);
  const x0 = (w - cols * pitch) / 2;
  const y0 = (h - rows * pitch) / 2;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = x0 + i * pitch + (pitch - size) / 2;
      const y = y0 + j * pitch + (pitch - size) / 2;
      if (
        clear.some(
          (c) => x + size > c.l && x < c.r && y + size > c.t && y < c.b,
        )
      )
        continue;
      const pick = MOTIFS[pickAt(i, j)];
      ctx.save();
      ctx.translate(x + size / 2, y + size / 2);
      ctx.rotate((turnAt(i, j) * Math.PI) / 2);
      ctx.scale(size / 100, size / 100);
      ctx.translate(-50, -50);
      ctx.beginPath();
      pick(ctx);
      ctx.fill();
      ctx.restore();
    }
  }
}

/** Clear varnish with no ink under it: there until you look, obvious once light crosses. */
export function BlindPattern({ className }: { className?: string }) {
  return (
    <GlossShape
      paint={paintPattern}
      ink="blind"
      gauge={14}
      bleed={0}
      maxDpr={1.5}
      className={cn("-z-10", className)}
    />
  );
}
