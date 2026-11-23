import { Check, IndianRupee, Lightbulb, TrendingUp } from "lucide-react";
import Link from "next/link";
import { FAQS } from "@/components/marketing/faq-data";
import { Gloss } from "@/components/marketing/gloss/gloss";
import { BlindPattern, GlossButton } from "@/components/marketing/gloss/shapes";
import { LogoStrip } from "@/components/marketing/logo-strip";
import { PricingCards } from "@/components/marketing/pricing";
import { SectionHeading } from "@/components/marketing/primitives";
import { Reveal } from "@/components/marketing/reveal";
import { SalesPreview } from "@/components/marketing/sales-preview";
import {
  ChannelHub,
  HandmadeVisual,
  HeroScan,
  LooseVisual,
  OndcChecklistVisual,
  ScanQueueVisual,
} from "@/components/marketing/visuals";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

const TEXT_LINK =
  "rounded-sm py-2 font-medium underline decoration-foreground/25 decoration-1 underline-offset-[6px] outline-none transition-colors hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring";

const LANES = [
  {
    title: "Scan the packets",
    body: "Name, brand, size and photo fill themselves in. Scan again to count stock.",
    stat: "~5 sec an item",
    visual: <ScanQueueVisual />,
    stock: "pine",
  },
  {
    title: "Tick the loose staples",
    body: "Over 100 items listed in English and Hindi. Set your rate per kg.",
    stat: "40 in 10 min",
    visual: <LooseVisual />,
    stock: "bone",
  },
  {
    title: "Photograph the handmade",
    body: "AI writes the listing and turns your photo into a studio shot.",
    stat: "~1 min each",
    visual: <HandmadeVisual />,
    stock: "pine",
  },
] as const;

const CHANNELS = [
  ["ONDC network", "Every buyer app, for shoppers near you.", "Free"],
  ["Your storefront", "Your own web shop, with orders on WhatsApp.", "Free"],
  ["Shopify", "Created and kept in sync with one click.", "Sync"],
  [
    "Amazon & Flipkart",
    "Barcode-matched offers and ready-filled sheets.",
    "Match & list",
  ],
] as const;

const ADVICE = [
  {
    icon: TrendingUp,
    text: "Aashirvaad Atta 5 kg is selling fast and running low. Restock before Saturday.",
  },
  {
    icon: Lightbulb,
    text: "18 listings have no photo. Products with photos sell far more.",
  },
  {
    icon: IndianRupee,
    text: "Most orders arrive 7–8pm. Keep the shop phone close.",
  },
];

export default function Home() {
  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="container grid items-center gap-x-16 gap-y-12 pt-10 pb-14 sm:pt-14 lg:grid-cols-[1fr_1.08fr] lg:pb-20">
        <div>
          <Gloss
            as="h1"
            className="text-[2.75rem] leading-[0.98] sm:text-6xl lg:text-[4rem]"
          >
            Your whole shop,
            <br />
            online by evening.
          </Gloss>
          <p className="mt-6 max-w-[38ch] text-lg leading-relaxed text-muted-foreground text-pretty">
            Scan the shelf with your phone. Sell it on ONDC, Amazon, Shopify and
            WhatsApp.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <GlossButton href="/auth/register">Start free</GlossButton>
            <Link href="#how" className={TEXT_LINK}>
              See how it works
            </Link>
          </div>
          <p className="mt-8 text-sm text-muted-foreground">
            100 products free. No card. We take no commission.
          </p>
        </div>
        <HeroScan />
      </section>

      <div className="container">
        <LogoStrip />
      </div>

      {/* ---------- Three lanes ---------- */}
      <section id="how" className="scroll-mt-20">
        <div className="container py-20 sm:py-24">
          <SectionHeading
            title="Three fast ways to list your stock"
            body="Already on Excel, Tally, Vyapar or Marg? Import the whole list at once."
          />
          <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-3">
            {LANES.map((l, i) => (
              <Reveal key={l.title} delay={i * 80}>
                <article
                  className={cn(
                    "flex h-full flex-col rounded-3xl px-6 pt-7 lg:h-[34rem]",
                    l.stock === "pine" ? "pine" : "emboss overflow-hidden",
                  )}
                >
                  <h3 className="text-xl font-medium">{l.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground text-pretty">
                    {l.body}
                  </p>
                  <span
                    className={cn(
                      "mt-4 w-fit rounded-full px-3 py-1 text-sm font-medium",
                      l.stock === "pine"
                        ? "bg-lime text-lime-foreground"
                        : "bg-primary text-primary-foreground",
                    )}
                  >
                    {l.stat}
                  </span>
                  <div className="mt-7 flex-1 max-lg:pb-6 lg:min-h-0">
                    {l.visual}
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Channels ---------- */}
      <section className="container grid items-center gap-x-16 gap-y-12 pb-20 sm:pb-24 lg:grid-cols-2">
        <div>
          <SectionHeading
            title="One catalog, in step everywhere"
            body="Change a price or a count once. Every channel you switch on follows."
          />
          <ul className="mt-8">
            {CHANNELS.map(([name, body, tag]) => (
              <li
                key={name}
                className="crease grid grid-cols-[1fr_auto] gap-x-6 gap-y-0.5 py-4"
              >
                <span className="font-medium">{name}</span>
                <span className="text-sm font-medium text-primary">{tag}</span>
                <p className="col-span-2 text-[15px] text-muted-foreground">
                  {body}
                </p>
              </li>
            ))}
          </ul>
        </div>
        <div className="pine rounded-3xl px-4 py-8 sm:p-10">
          <ChannelHub />
        </div>
      </section>

      {/* ---------- ONDC ---------- */}
      <section id="ondc" className="container scroll-mt-24 pb-20 sm:pb-24">
        <div className="pine grid items-center gap-x-14 gap-y-10 rounded-3xl px-6 py-12 sm:p-14 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <SectionHeading
              title="One listing, every ONDC app"
              body="Your shop joins India's open commerce network, so shoppers nearby find it on Snapdeal, DigiHaat, Mystore and the rest."
            />
            <ul className="mt-7 space-y-3 text-[15px] text-foreground/90">
              {[
                "We handle the protocol, signing and compliance.",
                "We check your GSTIN, FSSAI and every product first.",
                "Orders land in your dashboard. No commission to us, ever.",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <Check className="mt-0.5 size-4 shrink-0 text-lime" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <OndcChecklistVisual />
        </div>
      </section>

      {/* ---------- Advice ---------- */}
      <section className="container grid items-center gap-x-16 gap-y-12 pb-20 sm:pb-24 lg:grid-cols-[1.1fr_1fr]">
        <div className="deboss rounded-[2rem] p-2.5 lg:order-first">
          <div className="emboss rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-sm font-medium">Sales</div>
                <div className="text-xs text-muted-foreground">
                  Sharma General Store, last 14 days
                </div>
              </div>
              <div className="flex gap-4 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-chart-1" /> Online
                </span>
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <span className="size-2 rounded-full bg-chart-2" /> Counter
                </span>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2.5">
              <span className="text-3xl font-medium tracking-tight tabular">
                ₹48,960
              </span>
              <span className="rounded-full bg-lime px-2.5 py-0.5 text-xs font-medium text-lime-foreground">
                +31% since ONDC
              </span>
            </div>
            <div className="mt-5">
              <SalesPreview />
            </div>
          </div>
        </div>
        <div>
          <SectionHeading
            title="It tells you what to fix next"
            body="Online or at the counter, every sale lands in one view. Weak listings get rewritten in a tap."
          />
          <ul className="mt-8">
            {ADVICE.map((a) => (
              <li key={a.text} className="crease flex gap-3.5 py-4">
                <a.icon className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="text-[15px] leading-relaxed text-muted-foreground">
                  {a.text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- Pricing ---------- */}
      <section id="pricing" className="container scroll-mt-24 pb-20 sm:pb-24">
        <SectionHeading
          align="center"
          title="Simple plans, no commission"
          body="Start free. Upgrade when you sell every day."
        />
        <div className="mt-14">
          <PricingCards />
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="container grid gap-x-20 gap-y-8 pb-20 sm:pb-24 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <SectionHeading title="Questions shopkeepers ask" />
          <Link href="/faq" className={cn(TEXT_LINK, "mt-4 inline-block")}>
            All questions
          </Link>
        </div>
        <Accordion type="single" collapsible defaultValue={FAQS[0]?.q}>
          {FAQS.slice(0, 5).map((f) => (
            <AccordionItem key={f.q} value={f.q} className="crease border-0">
              <AccordionTrigger className="py-5 text-left text-base font-medium hover:no-underline">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="max-w-[62ch] pb-6 text-[15px] leading-relaxed text-muted-foreground">
                {f.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="container pb-16 sm:pb-20">
        <div className="pine flex flex-col gap-6 rounded-3xl px-6 py-9 sm:flex-row sm:items-center sm:justify-between sm:px-12">
          <BlindPattern className="max-sm:hidden" />
          <div data-clear>
            <div>
              <Gloss as="h2" className="text-3xl leading-[1.05] sm:text-4xl">
                Start with one shelf.
              </Gloss>
              <p className="mt-2 text-[15px] text-muted-foreground">
                Your first 100 products are free.
              </p>
            </div>
          </div>
          <div data-clear className="shrink-0">
            <GlossButton href="/auth/register">Start free</GlossButton>
          </div>
        </div>
      </section>
    </>
  );
}
