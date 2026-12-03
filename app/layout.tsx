import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Ringstem Text: Questrial with thickened strokes, SIL OFL (fonts/OFL.txt).
const sans = localFont({
  variable: "--font-sans-face",
  src: [
    { path: "./fonts/RingstemText-Regular.woff2", weight: "400" },
    { path: "./fonts/RingstemText-SemiBold.woff2", weight: "500 600" },
    { path: "./fonts/RingstemText-Bold.woff2", weight: "700" },
  ],
});

export const metadata: Metadata = {
  title: "Graph Tree",
  description: "Plan projects as a skill tree: tasks unlock when their prerequisites are done.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="dark" className={sans.variable} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
