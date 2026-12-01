import type { Metadata } from "next";
import { Figtree, Spectral, Martian_Mono } from "next/font/google";
import { AISettingsProvider } from "@/lib/ai-settings";
import { themeInitScript } from "@/components/kit/theme-toggle";
import "./globals.css";

const sans = Figtree({ variable: "--font-sans-src", subsets: ["latin"] });
const mono = Martian_Mono({ variable: "--font-mono-src", subsets: ["latin"] });
const serif = Spectral({ variable: "--font-serif-src", subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "ClauseCheck AI: contract clause risk review with exact quotes",
  description: "Demo project: review a sample vendor contract clause by clause against an editable playbook, with exact quoted evidence, suggested fallback wording and a reviewer sign-off. Not legal advice.",
  icons: { icon: "/icon.svg" },
  openGraph: { title: "ClauseCheck AI", description: "Clause risk review where every flag quotes the contract and a person signs off. Demo project by Akshay Kumar. Not legal advice.", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className={`${sans.variable} ${mono.variable} ${serif.variable} flex min-h-full flex-col`}><script dangerouslySetInnerHTML={{ __html: themeInitScript }} /><AISettingsProvider>{children}</AISettingsProvider></body>
    </html>
  );
}
