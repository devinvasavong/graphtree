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
  metadataBase: new URL("https://graphtree.app"),
  title: {
    default: "Graph Tree — Visual Project Planning",
    template: "%s | Graph Tree",
  },
  description:
    "Plan projects visually with dependency graphs, Kanban boards, task timelines, and sprint backlogs. Graph Tree keeps every task and prerequisite in sync.",
  applicationName: "Graph Tree",
  keywords: [
    "project planning",
    "dependency graph",
    "task management",
    "Kanban board",
    "timeline",
    "sprint backlog",
    "visual planning",
  ],
  authors: [{ name: "Devin Vasavong" }],
  creator: "Devin Vasavong",
  publisher: "Devin Vasavong",
  category: "productivity",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Graph Tree",
    title: "Graph Tree — Visual Project Planning",
    description:
      "Plan projects with dependency graphs, Kanban boards, timelines, and sprints.",
    images: [
      {
        url: "/graphtree.jpg",
        width: 1200,
        height: 630,
        alt: "graphtree",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Graph Tree — Visual Project Planning",
    description:
      "Plan projects with dependency graphs, Kanban boards, timelines, and sprints.",
    images: ["/graphtree.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="dark" className={sans.variable} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
