
import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://toolios101.vercel.app"),

  title: {
    default: "Toolio — Free Online PDF, Image and Text Tools",
    template: "%s | Toolio",
  },

  description:
    "Use free online tools to merge and split PDFs, compress and resize images, generate QR codes, count words and more. Simple tools that work in your browser.",

  applicationName: "Toolio",

  keywords: [
    "free online tools",
    "PDF tools",
    "merge PDF",
    "split PDF",
    "image compressor",
    "image resizer",
    "QR code generator",
    "word counter",
    "text case converter",
    "password generator",
    "online utilities",
  ],

  alternates: {
    canonical: "/",
  },

  openGraph: {
    title: "Toolio — Free Online Tools",
    description:
      "Free online tools for PDFs, images, text and everyday tasks.",
    url: "https://toolios101.vercel.app",
    siteName: "Toolio",
    locale: "en_US",
    type: "website",
  },

  robots: {
    index: true,
    follow: true,
  },

  other: {
    "google-adsense-account": "ca-pub-9283188151940862",
    "google-site-verification":
      "rXaFnUoB_jrXbnKvvwArVFMOn74-m_evFqC6ZuCM-aM",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="container header-inner">
            <Link href="/" className="brand" aria-label="Toolio homepage">
              toolio<span>.</span>
            </Link>

            <nav className="nav" aria-label="Main navigation">
              <Link href="/#tools">All tools</Link>
              <Link href="/#how-it-works">How it works</Link>
            </nav>
          </div>
        </header>

        {children}

        <footer className="footer">
          <div
            className="container"
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <span>© {new Date().getFullYear()} Toolio</span>

            <span>
              Useful tools. Files stay on your device where supported.
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
