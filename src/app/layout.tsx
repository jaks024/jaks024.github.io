import type { Metadata } from "next";
import { Caveat, EB_Garamond, Instrument_Serif } from "next/font/google";
import "./globals.css";

const serif = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

const body = EB_Garamond({
  variable: "--font-garamond",
  subsets: ["latin"],
});

const hand = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Jackson Ye",
  description: "Jackson Ye: software engineer, founder of refern, and artist.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${serif.variable} ${body.variable} ${hand.variable} h-full antialiased`}>
      <body className="h-full overflow-hidden">
        {children}
        <div className="grain" aria-hidden />
      </body>
    </html>
  );
}
