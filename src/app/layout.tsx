import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { BrandChromeProvider } from "@/components/BrandChromeProvider";
import { SiteShell } from "@/components/SiteShell";
import { loadBrand } from "@/lib/brand-theme";
import { storefrontForHost } from "@/lib/storefront";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-montserrat",
  display: "swap",
});



export const runtime = "edge";

/** Brand Center identity for the storefront serving this host; the storefront name wins over the feed's. */
async function hostBrand() {
  const storefront = storefrontForHost(headers().get("host"));
  const { chrome } = await loadBrand(storefront.key);
  return { ...chrome, name: storefront.brandName, exitHref: storefront.salesUrl || chrome.bottomHref };
}

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await hostBrand();
  return {
    metadataBase: new URL("https://rtfct.net"),
    title: { default: name, template: `%s · ${name}` },
  };
}

export default async function RootLayout(props: { children: ReactNode }): Promise<JSX.Element> {
  const { exitHref, ...chrome } = await hostBrand();
  return (
    <html lang="en" className={montserrat.variable}>
      <head>
        <link rel="stylesheet" href="/api/brand-theme" />
      </head>
      <body className="flex min-h-screen w-full flex-col overflow-x-hidden font-sans antialiased">
        <BrandChromeProvider value={chrome}>
          <SiteShell exitHref={exitHref}>{props.children}</SiteShell>
        </BrandChromeProvider>
      </body>
    </html>
  );
}
