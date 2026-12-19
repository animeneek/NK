import type { Metadata, Viewport } from "next";
import { Inter, Roboto_Condensed } from "next/font/google";
import { StoreProvider } from "@/lib/store";
import { AppFrame } from "@/components/Shell";
import { PWARegister } from "@/components/PWARegister";
import "@/styles/globals.css";

const display = Roboto_Condensed({ subsets: ["latin"], weight: ["700"], variable: "--font-display", display: "swap" });
const body = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });

const appBasePath = process.env.NEXT_PUBLIC_NK_DESKTOP === "1" ? "" : "/NK";

export const metadata: Metadata = {
  title: { default: "NK — Find Your World. Live Every Story.", template: "%s · NK" },
  description: "NK is a premium discovery platform for movies, TV series and anime.",
    manifest: `${appBasePath}/manifest.webmanifest`,
    icons: {
      icon: [
        { url: `${appBasePath}/icons/icon-192.png`, sizes: "192x192", type: "image/png" },
        { url: `${appBasePath}/icons/icon-512.png`, sizes: "512x512", type: "image/png" }
      ],
      apple: `${appBasePath}/icons/icon-192.png`
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: "NK"
    },
};

export const viewport: Viewport = {
  themeColor: "#193b35",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mode="movies" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <body>
          <PWARegister />
        <a href="#main" className="sr-only">
          Skip to content
        </a>
        <StoreProvider>
          <AppFrame>{children}</AppFrame>
        </StoreProvider>
      </body>
    </html>
  );
}
