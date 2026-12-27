import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-be-vietnam",
  display: "swap",
});

export const metadata: Metadata = {
  title: "S_Play — Nền tảng Quiz Tương Tác & Lật Ô Hình Ảnh",
  description:
    "Tạo và chơi trắc nghiệm trực tiếp theo mã PIN như Kahoot, tự luyện như Wayground với đa dạng loại câu hỏi độc đáo như Lật ô hình ảnh 3D.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={beVietnamPro.variable}>
      <body className="min-h-screen antialiased selection:bg-violet-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
