import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import { site } from "@/config/site";
import { brandColors } from "@/config/brand";
import "./globals.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], display: "swap" });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} | Muebles modulares y a medida en Manta`,
    template: `%s | ${site.name}`,
  },
  description:
    "Diseño y fabricación de muebles modulares y personalizados en Manta, Manabí: cocinas, closets, home office y mobiliario comercial.",
  applicationName: site.name,
  twitter: { card: "summary_large_image" },
  openGraph: {
    type: "website",
    locale: "es_EC",
    siteName: site.name,
    images: [{ url: "/brand/compartir.jpg", width: 1200, height: 630, alt: "CreativeModularEC: muebles a medida, de la idea a la instalación" }],
  },
};

export const viewport: Viewport = {
  themeColor: brandColors.deep,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${manrope.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
