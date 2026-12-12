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

export const metadata: Metadata = {
  title: "jackson ye",
  description: "Jackson Ye: software engineer, founder of refern, and artist.",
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
