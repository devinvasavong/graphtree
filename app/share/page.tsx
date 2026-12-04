import type { Metadata } from "next";
import { SharedBoard } from "@/components/SharedBoard";

// The token is in the address's #fragment, which browsers never send to a server.
export const metadata: Metadata = {
  title: "Shared project",
  description: "View a read-only Graph Tree project shared with you.",
  alternates: { canonical: "/share" },
  robots: {
    index: false,
    follow: false,
    noarchive: true,
  },
  openGraph: {
    title: "Shared project · Graph Tree",
    description: "View a read-only Graph Tree project shared with you.",
  },
};

export default function SharePage() {
  return <SharedBoard />;
}
