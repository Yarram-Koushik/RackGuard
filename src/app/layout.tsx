import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RackGuard — India Cloud FinOps, Latency & DPDP Act 2023 Workbench",
  description:
    "Static analyzer + Adaption AI architect for Indian cloud startups: detect DPDP Act 2023 PII/residency leaks, USD-to-INR egress traps, and India latency bottlenecks.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full dark antialiased`}
    >
      <body className="min-h-full bg-[#09090b] text-[#fafafa] font-sans selection:bg-emerald-500/30">
        {children}
      </body>
    </html>
  );
}
