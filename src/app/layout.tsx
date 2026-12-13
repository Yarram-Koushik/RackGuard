import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RackGuard — Enterprise Infrastructure & DPDP Compliance Intelligence",
  description:
    "India-first FinOps, latency, and DPDP Act 2023 compliance intelligence platform for cloud engineering teams.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#f5f6f8] text-[#0f172a] font-sans selection:bg-emerald-100 selection:text-emerald-950">
        {children}
      </body>
    </html>
  );
}
