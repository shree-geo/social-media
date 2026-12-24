import "@fontsource-variable/anek-devanagari/wdth.css";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/500.css";
import "@fontsource/mukta/600.css";
import "@fontsource/mukta/700.css";
import type { Metadata, Viewport } from "next";

import { brand } from "@/config/brand";

import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: brand.name,
  description: brand.statement,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f9f8" },
    { media: "(prefers-color-scheme: dark)", color: "#021414" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
