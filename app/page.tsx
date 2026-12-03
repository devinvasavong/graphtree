import { Board } from "@/components/Board";
import { version } from "@/package.json";

export default function Home() {
  return <Board version={version} />;
}
