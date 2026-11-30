import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-cairo",
});

export const metadata: Metadata = {
  title: "جمعياتي برو | المنصة القانونية الآمنة لأتمتة الجمعيات العامة في مصر",
  description: "أتمتة مستندات الجمعيات العامة غير العادية (ش.ذ.م.م وشخص واحد) وفق القانون 159/1981 (تعديلات نوفمبر 2026) وقانون الاستثمار 72/2017 بتشفير AES-256-GCM وذكاء اصطناعي محلي.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable}>
      <body className="font-sans antialiased min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
