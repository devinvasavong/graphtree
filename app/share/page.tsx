import type { Metadata } from "next";
import { SharedBoard } from "@/components/SharedBoard";

// The token is in the address's #fragment, which browsers never send to a server.
export const metadata: Metadata = { title: "Shared project · Graph Tree", robots: { index: false, follow: false } };

export default function SharePage() {
  return <SharedBoard />;
}
