import { DM_Sans, Montserrat } from "next/font/google";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { WhatsappFloat } from "@/components/site/WhatsappFloat";
import { formatLocalPhone, site } from "@/config/site";

const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], display: "swap" });
const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"], display: "swap" });

/** Datos del negocio para Google (búsquedas locales). */
function localBusinessJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FurnitureStore",
    name: site.name,
    slogan: site.slogan,
    url: site.url,
    logo: `${site.url}/brand/logo.png`,
    image: `${site.url}/brand/logo.png`,
    telephone: site.whatsapp ? `+593 ${formatLocalPhone(site.whatsapp).slice(1)}` : undefined,
    email: site.email ?? undefined,
    address: { "@type": "PostalAddress", addressLocality: site.city, addressRegion: site.province, addressCountry: "EC" },
    areaServed: [site.city, site.province],
    sameAs: site.instagram ? [`https://instagram.com/${site.instagram}`] : undefined,
  };
}

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessJsonLd()) }} />
      <div className={`site ${montserrat.variable} ${dmSans.variable} flex flex-1 flex-col`}>
        <SiteHeader />
        <div className="flex flex-1 flex-col">{children}</div>
        <SiteFooter />
      </div>
      <WhatsappFloat />
    </>
  );
}
