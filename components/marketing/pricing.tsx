import { Check } from "lucide-react";
import Link from "next/link";
import { Gloss } from "@/components/marketing/gloss/gloss";
import { GlossButton } from "@/components/marketing/gloss/shapes";
import { Button } from "@/components/ui/button";
import { PLAN_LIMITS, PLAN_PRICES } from "@/lib/plans";
import { cn } from "@/lib/utils";

const n = (v: number) => new Intl.NumberFormat("en-IN").format(v);

const PLANS = [
  {
    id: "FREE" as const,
    blurb: "For a neighbourhood shop getting online for the first time.",
    extras: [
      "ONDC seller app",
      "Free WhatsApp storefront",
      "Barcode scanning & loose-item catalog",
      "Orders, stock & analytics",
    ],
    cta: "Start free",
    href: "/auth/register",
  },
  {
    id: "PRO" as const,
    blurb: "For shops selling every day across several channels.",
    extras: [
      "Everything in Free",
      "Shopify + Amazon + more",
      "AI listing rewrites at scale",
      "Virtual try-on for clothing",
    ],
    cta: "Upgrade to Pro",
    href: "/dashboard/settings#plan",
    featured: true,
  },
  {
    id: "ENTERPRISE" as const,
    blurb: "For supermarkets, distributors and multi-category sellers.",
    extras: [
      "Everything in Pro",
      "Brand kit & logo design",
      "Priority support",
      "Help importing large catalogs",
    ],
    cta: "Upgrade",
    href: "/dashboard/settings#plan",
  },
];

export function PricingCards() {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {PLANS.map((p) => {
        const l = PLAN_LIMITS[p.id];
        const price = PLAN_PRICES[p.id];
        return (
          <div
            key={p.id}
            className={cn(
              "relative flex flex-col rounded-3xl p-7",
              p.featured ? "pine lg:-my-4 lg:py-11" : "emboss",
            )}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="text-lg font-medium">{l.label}</div>
              {p.featured ? (
                <span className="rounded-full bg-lime px-3 py-1 text-sm font-medium text-lime-foreground">
                  Most popular
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{p.blurb}</p>
            <div className="mt-6 flex items-baseline gap-1.5">
              <Gloss className="text-5xl leading-none">{price.amount}</Gloss>
              <span className="text-sm text-muted-foreground">
                {price.period}
              </span>
            </div>
            <ul className="mt-7 mb-9 space-y-3 crease pt-7 text-[15px]">
              {[
                `${n(l.products)} products`,
                `${n(l.aiCredits)} AI credits a month`,
                `${l.channels} marketplace connection${l.channels === 1 ? "" : "s"}`,
                `${l.models} try-on models`,
                ...p.extras,
              ].map((f) => (
                <li key={f} className="flex gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                  {f}
                </li>
              ))}
            </ul>
            {p.featured ? (
              <GlossButton href={p.href} className="mt-auto">
                {p.cta}
              </GlossButton>
            ) : (
              <Button
                asChild
                className="mt-auto h-12 rounded-full text-base [box-shadow:none]"
              >
                <Link href={p.href}>{p.cta}</Link>
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
