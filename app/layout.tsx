import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tekoto · Your van. More possibilities.",
  icons: { icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/icons/tekoto-48.png", sizes: "48x48", type: "image/png" }, { url: "/icons/tekoto-96.png", sizes: "96x96", type: "image/png" }, { url: "/icons/tekoto-192.png", sizes: "192x192", type: "image/png" }], apple: "/icons/apple-touch-icon.png" },
  description: "Explore the Tekoto removable camper system. Check your van and reserve a queue place for £99. Allow about 90 days from the start of batch production to UK port arrival; handover follows clearance.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en-GB"><head>
    <link rel="stylesheet" href="/campaign.css?v=20261124-three-pages" />
    <link rel="stylesheet" href="/catalogue.css?v=2" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" />
    <link rel="preload" as="script" href="/model.js" />
    <link rel="preload" as="script" href="/vans.js" />
    <link rel="preload" as="script" href="/van-fit.js" />
    <link rel="preload" as="script" href="/app.js" />
    <link rel="preload" as="script" href="/launch-overrides.js?v=20261124-batch" />
    <link rel="stylesheet" href="/styles.css" />
    <link rel="stylesheet" href="/cookie-choices.css?v=20261116-mobile-landscape" />
    <script src="/privacy-choice.js?v=20261109" />
    <script src="/tracking.js?v=20261230-noauto" defer />
  </head><body>{children}</body></html>;
}
