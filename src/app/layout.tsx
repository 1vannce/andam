import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { InkStamp } from "@/components/ink-stamp";
import { LANGUAGE_SCRIPT } from "@/lib/language";
import { LOADED_PATH_SCRIPT } from "@/lib/loaded-path";
import { LOOK_SCRIPT } from "@/lib/look";
import "./globals.css";

const typeface = Schibsted_Grotesk({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Andam", template: "%s | Andam" },
  description: "A private study and work app.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // The first two scripts change <html> before React starts, so React must accept the difference.
  return (
    <html
      lang="en"
      className={`${typeface.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOOK_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: LANGUAGE_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: LOADED_PATH_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        {children}
        <InkStamp />
      </body>
    </html>
  );
}
