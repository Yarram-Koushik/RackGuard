import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RackGuard — India Cloud FinOps, Latency & DPDP Compliance Workbench",
  description:
    "Static analyzer + Adaption AI architect for Indian cloud startups: detect DPDP Act 2023 PII/residency leaks, USD-to-INR egress traps, and India latency bottlenecks.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full dark antialiased`}
    >
      <body className="min-h-full bg-[#070b14] text-slate-100 font-sans selection:bg-emerald-500/30">
        {children}
      </body>
    </html>
  );
}
