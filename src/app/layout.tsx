import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { OpinionProvider } from "@/context/OpinionContext";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ホンネ・キャンバス",
  description: "多様な意見をリアルタイムで共有・視覚化するアプリ",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" className={`h-full antialiased`}>
      <body className={`${inter.className} min-h-full flex flex-col bg-slate-50 text-slate-900`}>
        <OpinionProvider>
          {children}
        </OpinionProvider>
      </body>
    </html>
  );
}
