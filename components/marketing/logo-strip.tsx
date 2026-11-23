import type { CSSProperties } from "react";

/*
  Single-colour versions of each brand's own logo, kept as alpha masks in
  public/logos/mono so they print in pine ink. `h` is set by eye per logo, so that
  a tall mark and a wide wordmark carry the same weight.
  ONDC buyer apps are taken from ondc.org/pages/how-to-shop.html.
*/
const LOGOS = [
  { name: "ONDC", file: "ondc.png", ratio: 331 / 96, h: 27 },
  { name: "Paytm", file: "paytm.svg", ratio: 306 / 96, h: 23 },
  { name: "Shopify", file: "shopify.svg", ratio: 612 / 192, h: 30 },
  { name: "magicpin", file: "magicpin.png", ratio: 384 / 96, h: 24 },
  { name: "Amazon", file: "amazon.svg", ratio: 603 / 182, h: 28 },
  { name: "Snapdeal", file: "snapdeal.svg", ratio: 120 / 24, h: 23 },
  { name: "Flipkart", file: "flipkart.png", ratio: 363 / 96, h: 29 },
  { name: "DigiHaat", file: "digihaat.svg", ratio: 100 / 44, h: 35 },
  { name: "WhatsApp", file: "whatsapp.svg", ratio: 360 / 362, h: 31 },
  { name: "Mystore", file: "mystore.png", ratio: 262 / 96, h: 32 },
] as const;

function Row({ hidden }: { hidden?: boolean }) {
  return (
    <ul
      aria-hidden={hidden}
      className="flex shrink-0 items-center gap-14 pr-14 sm:gap-[4.5rem] sm:pr-[4.5rem]"
    >
      {LOGOS.map((l) => {
        const url = `url(/logos/mono/${l.file})`;
        return (
          <li key={l.name} className="shrink-0">
            <span className="sr-only">{l.name}</span>
            <span
              aria-hidden
              className="block bg-primary"
              style={
                {
                  height: l.h,
                  width: Math.round(l.h * l.ratio),
                  mask: `${url} center / contain no-repeat`,
                  WebkitMask: `${url} center / contain no-repeat`,
                } as CSSProperties
              }
            />
          </li>
        );
      })}
    </ul>
  );
}

export function LogoStrip() {
  return (
    <div className="crease flex flex-col gap-6 py-8 sm:flex-row sm:items-center sm:gap-10">
      <p className="shrink-0 font-medium">Sell on</p>
      <div className="logo-strip group">
        <div
          className="flex w-max animate-marquee group-hover:[animation-play-state:paused]"
          style={{ "--marquee-duration": "45s" } as CSSProperties}
        >
          <Row />
          <Row hidden />
        </div>
        <span aria-hidden className="logo-strip-edge" />
        <span aria-hidden className="logo-strip-edge logo-strip-edge-end" />
      </div>
    </div>
  );
}
