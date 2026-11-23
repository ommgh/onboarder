import type { Viewport } from "next";
import { Footer } from "@/components/marketing/footer";
import { Navbar } from "@/components/marketing/navbar";

export const viewport: Viewport = { themeColor: "#f1ede5" };

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="softtouch">
      <Navbar />
      <main>{children}</main>
      <Footer />
    </div>
  );
}
