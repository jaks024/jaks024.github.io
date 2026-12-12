import type { Metadata } from "next";
import { Caveat, Inter } from "next/font/google";
import "./globals.css";

const sans = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Only for my name, handwritten on the note floating in the pond.
const hand = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  preload: false, // two words on a note: not worth delaying the page for
});

// Link previews show the pond and the name, with no description under it. There is no
// page description either: previews fall back to it when Open Graph has none.
const preview = { url: "/og.jpg", width: 1200, height: 630, alt: "jackson ye: a watercolor pond seen from above" };

export const metadata: Metadata = {
  metadataBase: new URL("https://jacksony.me"),
  title: "jackson ye",
  openGraph: {
    type: "website",
    url: "/",
    siteName: "jackson ye",
    title: "jackson ye",
    images: [preview],
  },
  twitter: {
    card: "summary_large_image",
    title: "jackson ye",
    images: [preview],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${hand.variable} h-full antialiased`}>
      <body className="h-full overflow-hidden">
        {children}
        <div className="grain" aria-hidden />
      </body>
    </html>
  );
}
