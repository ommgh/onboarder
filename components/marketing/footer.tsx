import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { BrandBarcode } from "@/components/marketing/gloss/brand-barcode";

const COLS = [
  {
    title: "Product",
    links: [
      ["How it works", "/#how"],
      ["Sell on ONDC", "/#ondc"],
      ["Pricing", "/pricing"],
      ["FAQ", "/faq"],
    ],
  },
  {
    title: "Company",
    links: [
      ["About", "/about"],
      ["Contact", "/contact"],
      ["Privacy", "/privacy"],
    ],
  },
  {
    title: "Follow",
    links: [
      ["X (Twitter)", "https://x.com/ommshx"],
      ["LinkedIn", "https://www.linkedin.com/in/ommlinkd/"],
      ["GitHub", "https://github.com/ommgh/onboarder"],
    ],
  },
];

/** Back of pack. */
export function Footer() {
  return (
    <footer className="crease">
      <div className="container grid grid-cols-3 gap-x-6 gap-y-10 py-12 md:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div className="col-span-3 max-w-xs md:col-span-1">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground text-pretty">
            Taking India's neighbourhood shops online, one shelf at a time.{" "}
            <span lang="hi">दुकान से ऑनलाइन।</span>
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <div className="text-sm font-medium">{c.title}</div>
            <ul className="mt-3 text-sm text-muted-foreground">
              {c.links.map(([label, href]) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="inline-block py-1.5 transition-colors hover:text-foreground"
                    {...(href.startsWith("http")
                      ? { target: "_blank", rel: "noreferrer" }
                      : {})}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="pine px-5 pt-12 pb-10 sm:px-8 sm:pt-16 sm:pb-12">
        <BrandBarcode />
      </div>
    </footer>
  );
}
