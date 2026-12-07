import type { Metadata } from "next";
import { Figtree, Spectral, Martian_Mono } from "next/font/google";
import { ThemeKeeper, themeInitScript } from "@/components/kit/theme-toggle";
import "./globals.css";

const sans = Figtree({ variable: "--font-sans-src", subsets: ["latin"] });
const mono = Martian_Mono({ variable: "--font-mono-src", subsets: ["latin"] });
const serif = Spectral({ variable: "--font-serif-src", subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "ClauseCheck AI: contract clause risk review with exact quotes",
  description: "Demo project: review contracts clause by clause against an editable playbook, with exact quoted evidence, suggested fallback wording and a reviewer sign-off. Not legal advice.",
  icons: { icon: "/icon.svg" },
  openGraph: { title: "ClauseCheck AI", description: "Clause risk review where every flag quotes the contract and a person signs off. Demo project by Akshay Kumar. Not legal advice.", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        {/* Keep this in <body>: a hand-written <head> here made React hydrate <body> from inside <head> on some loads (#418). */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <ThemeKeeper />
        {children}
      </body>
    </html>
  );
}
