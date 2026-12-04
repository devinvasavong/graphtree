import { Board } from "@/components/Board";
import { version } from "@/package.json";

export default function Home() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Graph Tree",
    url: "https://graphtree.app",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description:
      "Visual project planning with dependency graphs, Kanban boards, task timelines, and sprint backlogs.",
    softwareVersion: version,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <Board version={version} />
    </>
  );
}
