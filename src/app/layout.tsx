import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import type { ReactNode } from "react";
import { SiteShell } from "@/components/SiteShell";
import { EXFCT_STOREFRONT } from "@/lib/storefront";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-montserrat",
  display: "swap",
});



export const metadata: Metadata = {
  metadataBase: new URL("https://rtfct.net"),
  title: {
    default: EXFCT_STOREFRONT.brandName,
    template: `%s · ${EXFCT_STOREFRONT.brandName}`,
  },
};

export default function RootLayout(props: { children: ReactNode }): JSX.Element {
  return (
    <html lang="en" className={montserrat.variable}>
      <body className="flex min-h-screen w-full flex-col overflow-x-hidden font-sans antialiased">
        <SiteShell>{props.children}</SiteShell>
      </body>
    </html>
  );
}
