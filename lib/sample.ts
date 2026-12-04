/** The first board a new person sees: a short tutorial made of real tasks. */
import type { Details } from "./details.ts";
import { WEB } from "./mode.ts";

export const SAMPLE = `flowchart LR
    subgraph basics["Start here"]
        open([1. Open this task]) --> move[2. Start and finish a task]
    end
    subgraph build["Build your graph"]
        link[4. Link two tasks]
        add[3. Add a task]
    end
    move --> link
    move --> add
    add --> views[5. Try the other views]
    link --> views
    views --> yours([6. Make it yours])
`;

export const SAMPLE_DETAILS: Record<string, Details> = {
  open: {
    description:
      "Welcome. Each card is a task, and an arrow means the second task needs the first.\n\nYou opened a task: here you can add a description, subtasks, dates and comments. Close this, then press Start and Complete on the card.",
  },
  move: {
    description:
      "A task is Blocked until everything pointing to it is done.\n\nPress Start, then Complete, on this card and watch the next two unblock.",
  },
  add: {
    description:
      "Press Create at the top, or double-click empty space on the graph. Then complete this task.",
  },
  link: {
    description:
      "Press the link button on a card, then click another card: the second one now needs the first. You can also edit the Mermaid text in the side panel.",
  },
  views: {
    description:
      "Board shows tasks by status, List shows them in a table, Backlog plans sprints and Timeline shows dates. The tabs are at the top.",
  },
  yours: {
    description: WEB
      ? "Clear the Mermaid text in the side panel and write your own tasks, then rename the project from its name at the top. It is saved only in this browser, so use Export project to keep a copy."
      : "Open the project name at the top and choose New project to start your own. You can delete this tutorial afterwards, or keep it for reference.",
  },
};
