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
  description: "أتمتة مستندات الجمعيات العامة غير العادية وفق قانون الشركات رقم 159 لسنة 1981 (المعدّل بالقانون 4 لسنة 2018) وقانون الاستثمار رقم 72 لسنة 2017.",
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
