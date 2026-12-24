import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { BrowserErrorReporter } from "@/components/monitoring/browser-error-reporter";
import { ReportProblemButton } from "@/components/monitoring/report-problem-button";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ventra Food · Point of Sale",
  description: "Restaurant point of sale dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <Providers>
          {children}
          <BrowserErrorReporter />
          <ReportProblemButton />
        </Providers>
      </body>
    </html>
  );
}
