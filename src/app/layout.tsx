import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ZEINI CANAL INFO — J'ai une nation qui m'attend",
  description:
    "ZEINI CANAL INFO : média d’information générale, reportages de proximité, débat citoyen et valorisation culturelle du Sahara & du Sahel. Direct TV 24/7, actualités, dossiers et grille des programmes.",
  applicationName: "ZEINI INFO",
  keywords: [
    "ZEINI CANAL INFO",
    "Sahara",
    "Sahel",
    "Tifinagh",
    "Tamasheq",
    "information",
    "diaspora",
  ],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/favicon.svg",
    apple: "/favicon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ZEINI INFO",
  },
};

export const viewport: Viewport = {
  themeColor: "#062A4E",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
