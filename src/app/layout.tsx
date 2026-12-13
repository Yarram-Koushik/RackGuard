import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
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
      className={`${jakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#f8fafc] text-[#0f172a] font-sans selection:bg-emerald-200 selection:text-emerald-950">
        {children}
      </body>
    </html>
  );
}
