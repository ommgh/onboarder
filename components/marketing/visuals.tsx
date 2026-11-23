import { Check, MessageCircle, ShoppingBag, Store, Truck } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import {
  BlindPattern,
  GlossCorners,
  GlossFace,
} from "@/components/marketing/gloss/shapes";
import { cn } from "@/lib/utils";

const BARCODE_BARS = Array.from({ length: 28 }, (_, n) => ({
  id: `bar-${n}`,
  width: [1, 2, 1, 3][n % 4],
}));

/** Scan queue filling up, with channels lighting up beneath. */
export function ScanQueueVisual({ className }: { className?: string }) {
  const rows = [
    {
      name: "Tata Salt Iodised",
      size: "1 kg",
      price: "₹28",
      stock: 40,
      tone: "bg-[#E6EEF5] text-[#1E3A5F]",
      code: "8904043901015",
    },
    {
      name: "Parle-G Gold Biscuits",
      size: "1 kg",
      price: "₹140",
      stock: 12,
      tone: "bg-[#FFF4CC] text-[#7A5A00]",
      code: "8901719104046",
    },
    {
      name: "Aashirvaad Atta",
      size: "5 kg",
      price: "₹289",
      stock: 8,
      tone: "bg-[#F4EBDD] text-[#7A3E12]",
      code: "8901725121203",
    },
    {
      name: "Toor Dal",
      size: "500 g · 1 kg · 5 kg",
      price: "₹80+",
      stock: null,
      tone: "bg-[#E8F0E3] text-[#2F5D2B]",
      code: "loose",
    },
  ];
  return (
    <div className={cn("insert overflow-hidden rounded-2xl", className)}>
      <div className="relative h-36 overflow-hidden bg-forest">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_40%,#335a46_0,transparent_70%)]" />
        <div className="absolute top-1/2 left-1/2 flex h-20 w-56 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-lg border-2 border-white/70">
          <div className="flex gap-[3px]">
            {BARCODE_BARS.map((bar) => (
              <span
                key={bar.id}
                className="h-10 bg-white/85"
                style={{ width: bar.width }}
              />
            ))}
          </div>
          <span className="absolute inset-x-2 top-1 h-0.5 animate-scan bg-lime [--scan-distance:72px]" />
        </div>
        <span className="absolute bottom-2 left-3 rounded bg-black/40 px-2 py-0.5 font-mono text-[10px] text-white/75">
          scanning shelf 3 · Biscuits
        </span>
      </div>
      <ul className="divide-y">
        {rows.map((r, i) => (
          <li
            key={r.name}
            className="flex items-center gap-3 px-4 py-2.5"
            style={{ animation: `fade-in 0.5s ${0.3 + i * 0.35}s both` }}
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-md text-xs font-semibold",
                r.tone,
              )}
            >
              {r.name
                .split(" ")
                .slice(0, 2)
                .map((w) => w[0])
                .join("")}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{r.name}</div>
              <div className="truncate font-mono text-[11px] text-muted-foreground">
                {r.code === "loose" ? "loose · 3 pack sizes" : r.code} ·{" "}
                {r.size}
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-semibold tabular">{r.price}</div>
              <div className="text-[11px] text-muted-foreground">
                {r.stock === null ? "by weight" : `${r.stock} in stock`}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-1.5 border-t bg-muted/60 px-4 py-3 text-[11px]">
        <span className="mr-1 text-muted-foreground">Live on</span>
        {["ONDC", "Storefront", "Shopify", "Amazon.in"].map((c, i) => (
          <span
            key={c}
            className="inline-flex items-center gap-1 rounded-full border border-sage/60 bg-secondary px-2 py-0.5 font-medium text-secondary-foreground"
            style={{ animation: `fade-in 0.4s ${1.8 + i * 0.2}s both` }}
          >
            <Check className="size-3" /> {c}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- Hero ---------- */

/** The mark at work: the scanner frame over a packet, and where it goes next. */
export function HeroScan({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "pine flex flex-col gap-8 rounded-3xl p-6 sm:p-9",
        className,
      )}
    >
      <BlindPattern className="max-sm:hidden" />
      <div
        data-clear
        className="flex items-center justify-between gap-4 text-[15px]"
      >
        <span>Shelf 3, Salt &amp; spices</span>
        <span className="rounded-full bg-lime px-3 py-1 text-sm font-medium text-lime-foreground">
          Scanning
        </span>
      </div>
      <div data-clear className="mx-auto w-full max-w-[19rem]">
        <div className="relative p-6 sm:p-7">
          <GlossCorners />
          <div className="insert rounded-2xl px-5 pt-5 pb-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-lg leading-tight font-medium tracking-tight">
                  Tata Salt Iodised
                </div>
                <div className="mt-0.5 text-sm text-muted-foreground">1 kg</div>
              </div>
              <div className="text-lg font-medium tracking-tight tabular">
                ₹28
              </div>
            </div>
            <div className="relative mt-5 flex h-20 gap-[3px]">
              {BARCODE_BARS.map((bar) => (
                <span
                  key={bar.id}
                  className="bg-foreground"
                  style={{ flexGrow: bar.width }}
                />
              ))}
              <span className="absolute -inset-x-3 top-0 h-[3px] animate-scan rounded-full bg-lime shadow-[0_0_0_1px_#213f30] [--scan-distance:77px]" />
            </div>
            <div className="mt-2 text-center font-mono text-xs tracking-[0.18em] text-muted-foreground">
              8904043901015
            </div>
          </div>
        </div>
      </div>
      <div data-clear>
        <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[15px]">
          {["ONDC", "Storefront", "Shopify", "Amazon.in"].map((c) => (
            <li key={c} className="flex items-center gap-1.5">
              <Check className="size-4 text-lime" strokeWidth={2.5} /> {c}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ---------- Lanes ---------- */

const STAPLES = [
  ["Toor Dal", "तूर दाल", "₹160", true],
  ["Basmati Rice", "बासमती चावल", "₹120", true],
  ["Chana Dal", "चना दाल", "₹110", true],
  ["Sugar", "चीनी", "₹46", true],
  ["Jeera", "जीरा", "₹640", false],
  ["Haldi Powder", "हल्दी", "₹280", false],
] as const;

export function LooseVisual() {
  return (
    <div className="insert overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="text-sm font-semibold">Loose staples</div>
        <span className="text-xs text-muted-foreground">4 of 112 selected</span>
      </div>
      <ul className="divide-y">
        {STAPLES.map(([en, hi, rate, on], i) => (
          <li
            key={en}
            className="flex items-center gap-3 px-4 py-2.5"
            style={{ animation: `fade-in 0.4s ${0.1 + i * 0.08}s both` }}
          >
            <span
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-md border",
                on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card",
              )}
            >
              {on ? <Check className="size-3" strokeWidth={3} /> : null}
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <span className="font-medium">{en}</span>{" "}
              <span lang="hi" className="text-muted-foreground">
                {hi}
              </span>
            </div>
            <span
              className={cn(
                "rounded-md border px-2 py-0.5 text-xs tabular",
                on ? "bg-card" : "border-dashed text-muted-foreground",
              )}
            >
              {rate} / kg
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-1.5 border-t bg-muted/60 px-4 py-3 text-xs">
        <span className="mr-1 text-muted-foreground">Pack sizes</span>
        {["250 g", "500 g", "1 kg", "5 kg"].map((s) => (
          <span
            key={s}
            className="rounded-full border border-sage/60 bg-secondary px-2 py-0.5 font-medium text-secondary-foreground"
          >
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}

/** A block-printed kurta, drawn once and shot twice. */
function Kurta({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 140" className={className} aria-hidden="true">
      <defs>
        <pattern
          id="block-print"
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
        >
          <path d="M6 2.5 8 6 6 9.5 4 6Z" fill="#f3d9b1" />
          <circle cx="0" cy="0" r="1" fill="#f3d9b1" />
          <circle cx="12" cy="0" r="1" fill="#f3d9b1" />
          <circle cx="0" cy="12" r="1" fill="#f3d9b1" />
          <circle cx="12" cy="12" r="1" fill="#f3d9b1" />
        </pattern>
        <path
          id="kurta-cut"
          d="M44 8 L30 14 L4 62 L20 72 L34 50 L28 134 L92 134 L86 50 L100 72 L116 62 L90 14 L76 8 C72 18 48 18 44 8Z"
        />
      </defs>
      <use href="#kurta-cut" fill="#8b3a2b" />
      <use href="#kurta-cut" fill="url(#block-print)" opacity="0.75" />
      <path
        d="M44 8C48 18 72 18 76 8M60 16v34M29 124h62M8 57l15 9M112 57l-15 9"
        fill="none"
        stroke="#f3d9b1"
        strokeWidth="2"
      />
    </svg>
  );
}

export function HandmadeVisual() {
  return (
    <div className="insert overflow-hidden rounded-2xl p-4">
      <div className="grid grid-cols-2 gap-3">
        <figure>
          <div className="relative grid aspect-[4/5] place-items-center overflow-hidden rounded-xl bg-[repeating-linear-gradient(92deg,#b99f7c_0,#b99f7c_14px,#b0956f_14px,#b0956f_15px)]">
            <Kurta className="w-[74%] -rotate-6 brightness-[0.82] saturate-[0.8]" />
          </div>
          <figcaption className="mt-2 text-xs text-muted-foreground">
            Your phone photo
          </figcaption>
        </figure>
        <figure>
          <div className="relative grid aspect-[4/5] place-items-center overflow-hidden rounded-xl bg-[#e9e2d5]">
            <Kurta className="w-[78%] drop-shadow-[0_10px_10px_rgb(60_40_20/0.28)]" />
          </div>
          <figcaption className="mt-2 text-xs text-muted-foreground">
            Studio shot
          </figcaption>
        </figure>
      </div>
      <div className="mt-4 rounded-xl border bg-muted/50 p-3 text-sm">
        <div className="font-semibold">Hand Block-Printed Cotton Kurta</div>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Breathable cotton, printed by hand in Sanganer with natural dyes.
          Relaxed fit, three-quarter sleeves.
        </p>
        <div className="mt-2 flex gap-1.5 text-[11px]">
          {["Women · Kurtas", "Cotton", "₹1,450"].map((t) => (
            <span key={t} className="rounded-md border bg-card px-1.5 py-0.5">
              {t}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Channel hub ---------- */

const HUB = [
  { icon: Store, label: "ONDC", angle: -90 },
  { icon: MessageCircle, label: "WhatsApp", angle: -18 },
  { icon: ShoppingBag, label: "Shopify", angle: 54 },
  { icon: Truck, label: "Amazon.in", angle: 126 },
  { icon: Truck, label: "Flipkart", angle: 198 },
];

/** One catalog in the middle, channels pressed into the board around it. */
export function ChannelHub({ className }: { className?: string }) {
  const R = 42; // percent of half-size
  return (
    <div
      className={cn(
        "relative mx-auto aspect-square w-full max-w-md",
        className,
      )}
    >
      <div className="deboss absolute inset-[8%] rounded-full" />
      <svg
        viewBox="-50 -50 100 100"
        className="absolute inset-0 size-full"
        aria-hidden="true"
      >
        {HUB.map((h) => {
          const a = (h.angle * Math.PI) / 180;
          return (
            <line
              key={h.label}
              x1={Math.cos(a) * 13}
              y1={Math.sin(a) * 13}
              x2={Math.cos(a) * (R - 15)}
              y2={Math.sin(a) * (R - 15)}
              stroke="var(--lime)"
              strokeOpacity="0.7"
              strokeWidth="0.5"
              strokeDasharray="2 2"
              className="animate-dash"
            />
          );
        })}
      </svg>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="relative isolate grid size-24 place-items-center rounded-[1.75rem] text-primary-foreground">
          <GlossFace />
          <LogoMark className="size-11 [&_.fill-primary]:fill-primary-foreground [&_.stroke-primary]:stroke-primary-foreground" />
        </div>
      </div>
      {HUB.map((h) => {
        const a = (h.angle * Math.PI) / 180;
        return (
          <div
            key={h.label}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2"
            style={{
              left: `${50 + Math.cos(a) * R}%`,
              top: `${50 + Math.sin(a) * R}%`,
            }}
          >
            <span className="emboss grid size-14 place-items-center rounded-full">
              <h.icon className="size-5 text-primary" />
            </span>
            <span className="text-[13px] font-medium whitespace-nowrap">
              {h.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- ONDC checklist ---------- */

export function OndcChecklistVisual() {
  const items = [
    "Shop address & map pin",
    "GSTIN",
    "FSSAI licence",
    "Customer care contact",
    "212 products categorised",
  ];
  return (
    <div className="insert rounded-2xl p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="text-lg font-medium">Ready for ONDC</div>
        <span className="rounded-full bg-lime px-3 py-1 text-sm font-medium whitespace-nowrap text-lime-foreground">
          Live in Bengaluru
        </span>
      </div>
      <ul className="mt-3">
        {items.map((label, i) => (
          <li
            key={label}
            className={cn(
              "flex items-center gap-3 py-3 text-[15px]",
              i > 0 && "crease",
            )}
          >
            <Check className="size-4 text-primary" strokeWidth={3} />
            {label}
          </li>
        ))}
      </ul>
      <div className="deboss mt-4 rounded-xl p-4 font-mono text-xs leading-relaxed text-muted-foreground [--well:#ebe6dc]">
        <div>
          <span className="text-primary">on_search</span> → buyer app · 212
          items
        </div>
        <div>
          <span className="text-primary">on_confirm</span> → order OB-7K3QX9 ·
          ₹396
        </div>
        <div>
          <span className="text-primary">on_status</span> → Out for delivery
        </div>
      </div>
    </div>
  );
}
