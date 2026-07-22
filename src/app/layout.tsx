import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import NavBar from "@/components/NavBar";
import VacationBackground from "@/components/VacationBackground";
import { BackgroundThemeProvider } from "@/lib/backgroundTheme";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Otel Fiyat Karşılaştırma",
  description: "Booking.com ve Google Hotels ile gerçek zamanlı otel fiyatlarını karşılaştırın.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="tr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased bg-slate-50 dark:bg-slate-950`}
    >
      <body className="min-h-full flex flex-col bg-transparent">
        <BackgroundThemeProvider>
          <VacationBackground />
          <NavBar />
          {children}
        </BackgroundThemeProvider>
      </body>
    </html>
  );
}
