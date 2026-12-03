/** The one SQLite connection of local mode. Server only. */
import { join } from "node:path";
import { openStore } from "./db.ts";

let store: ReturnType<typeof openStore> | undefined;
export const localStore = () =>
  (store ??= openStore(process.env.GRAPH_TREE_DB ?? join(process.cwd(), "data", "graph-tree.db")));
