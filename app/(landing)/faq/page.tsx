import type { Metadata } from "next";
import Link from "next/link";
import { FAQS } from "@/components/marketing/faq-data";
import { Gloss } from "@/components/marketing/gloss/gloss";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export const metadata: Metadata = { title: "FAQ" };

export default function FaqPage() {
  return (
    <div className="container max-w-3xl py-20">
      <Gloss
        as="h1"
        className="text-[2.75rem] leading-none text-balance sm:text-6xl"
      >
        Questions
      </Gloss>
      <p className="mt-4 text-lg text-muted-foreground">
        Can't find your answer?{" "}
        <Link
          href="/contact"
          className="text-primary underline-offset-4 hover:underline"
        >
          Write to us
        </Link>
        .
      </p>
      <Accordion type="multiple" className="mt-10">
        {FAQS.map((f) => (
          <AccordionItem key={f.q} value={f.q}>
            <AccordionTrigger className="text-left text-base">
              {f.q}
            </AccordionTrigger>
            <AccordionContent className="text-base text-muted-foreground">
              {f.a}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
