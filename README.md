# graphtree

![graphtree logo](public/graphtree.jpg)

[![Checks](https://github.com/devinvasavong/graphtree/actions/workflows/ci.yml/badge.svg?branch=graph-tree-v1)](https://github.com/devinvasavong/graphtree/actions/workflows/ci.yml)
[![Version](https://img.shields.io/github/package-json/v/devinvasavong/graphtree/graph-tree-v1)](CHANGELOG.md)
[![License: PolyForm Shield 1.0.0](https://img.shields.io/badge/license-PolyForm%20Shield%201.0.0-blue)](LICENSE)

Project planning as a dependency graph. A task stays blocked until everything that
blocks it is done. Graph, Board, List, Backlog and Timeline views share the same tasks.

![The graphtree graph view: the Mermaid flowchart beside the task cards it draws](.github/screenshot.png)

[Try it at graphtree.app](https://graphtree.app). Source-available and free to
self-host. If it helps you, you can [buy me a coffee](https://buymeacoffee.com/cdvasavong).

## Run it

Needs Node 22.13 or newer.

```bash
npm install
npm run dev                      # http://localhost:3000
npm run build && npm start       # production
npm test
```

## Free website

The website version needs no account and saves one project in your browser. Self-hosting
has every feature with no limits.

## Self-host with Docker

```bash
docker compose up -d --build     # http://localhost:3000
```

The board is kept in the `graph-tree-data` volume, so rebuilding or updating
keeps it. To update, pull the new code and run the same command.
`docker compose down` stops the app; adding `-v` also **deletes the board**.

By default only the machine running Docker can connect. Settings go in a `.env`
file next to `compose.yaml`:

| Setting | Use |
| --- | --- |
| `GRAPH_TREE_PASSWORD` | Ask for a password. Any user name works. |
| `GRAPH_TREE_ALLOWED_HOSTS` | Host names allowed besides `localhost`, comma-separated, without ports. |
| `GRAPH_TREE_PORT` | Port on your machine. Default `3000`. |

### Reaching it from other devices

1. Set a long, random `GRAPH_TREE_PASSWORD`.
2. Set `GRAPH_TREE_ALLOWED_HOSTS` to the name you will visit, such as `tasks.example.com`.
3. Put an HTTPS reverse proxy (Caddy, nginx, Traefik or a tunnel) in front of
   `127.0.0.1:3000`. It must pass the original `Host` header through.

Keep the port bound to `127.0.0.1`. Without HTTPS the password crosses the
network unprotected. There is no limit on password attempts, so add one in your
reverse proxy if the app is on the public internet. Everyone with the password
shares one board.

### Back up

```bash
docker compose stop
docker compose cp graph-tree:/data ./backup
docker compose start
```

### Restore

This replaces the current data with the backup. Check `./backup` holds your files first.
Copied files arrive owned by another user, so keep the `chown` step or nothing can be saved.

```bash
docker compose stop
docker compose run --rm --no-deps --user root graph-tree sh -c 'rm -f /data/graph-tree.db*'
docker compose cp ./backup/. graph-tree:/data
docker compose run --rm --no-deps --user root graph-tree chown -R node:node /data
docker compose start
```

## Your data

The board is stored in SQLite at `data/graph-tree.db`. Back up by stopping the
server and copying the `data` folder. Set `GRAPH_TREE_DB` to keep it elsewhere.

**There are no accounts.** By default the server only listens on your own
machine, and the API only answers `localhost`. Don't expose it to a network or
the internet without a password (`GRAPH_TREE_PASSWORD`) or your own sign-in in
front of it, and list the host name in `GRAPH_TREE_ALLOWED_HOSTS`.

A board saved by an earlier browser-only version is moved into the database the
first time you open the app in that browser, if the database is empty.

## Syntax

```
flowchart LR
    schema[Design the schema] --> api[Build the API]
    wire[Wireframes] --> ui[Build the UI]
    api & ui --> ship([Ship])
    class schema,wire done
```

- `flowchart LR`, `TD`, `RL` or `BT` sets the layout direction.
- `A --> B` means B needs A. `---`, `-.->`, `==>` and edge labels work too.
- `class a done` or `a:::done` marks a task done; `active` marks it in progress.
  The app rewrites these for you.
- `subgraph`, `style`, `classDef`, `linkStyle` and `click` lines are ignored.
- Only flowcharts are supported, not other Mermaid diagram types.

On the graph: double-click empty space to create a task, drag a card's link button
onto another card (or click it, then the card), and right-click for more. Drag to
pan, pinch or Cmd/Ctrl + scroll to zoom. From the keyboard, arrows pan or move the
focused task, `+` and `-` zoom, and `0` fits the graph.

Editing on the graph rewrites the Mermaid text. Only affected statements change,
though a changed chain such as `a --> b --> c` is split into one link per line.

### Backlog and sprints

The **Backlog** tab holds unfinished tasks that aren't in a sprint. Create a sprint,
drag tasks into it (or use each task's actions menu) and start it. One sprint runs at
a time, and the Board can show only that sprint. Completing it keeps finished tasks
with the sprint and returns the rest to the backlog. Sprints belong to a project and
are not written into the flowchart text.

### Timeline

The **Timeline** tab draws each task's start and due dates as a bar, grouped by task
group, with sprint dates along the top. Drag a bar to move it or its right edge to
change the end; with a bar focused, the arrow keys do the same (Shift for the end).
A warning marks a task scheduled to start before something that blocks it ends.

### Read-only links

**Share** makes a link that lets anyone view a project's graph and list without signing
in. They see tasks, statuses, descriptions, subtasks, assignees and dates, but not
comments, history or `%%` notes, and they can't change anything. **Stop sharing**
turns the link off. When self-hosting, viewers have to reach your server, and need
its password if you set one.

### Export and import

The project menu can export a project to a `.graphtree.json` file and import one as a
new project, here or on another install. The file holds everything in the project,
**including comments and history**, so share it with care.

### Groups

Mermaid `subgraph` blocks become labelled boxes, such as Frontend and Backend:

```
flowchart LR
    subgraph web["Frontend"]
        ui[Build the UI]
    end
    subgraph srv["Backend"]
        api[Build the API]
    end
    api --> ui
```

Or set **Group** in a task, or right-click a card to move it into an existing group.
The Board can use groups as swimlanes. A task belongs to one group. Link tasks, not
groups: an arrow to a group's id is read as a new task. Nested groups show only the
innermost one.

## Not built yet

Live sync between open windows, and editing together.

## Credits

Made by [Devin Vasavong](https://buymeacoffee.com/cdvasavong). Built with Next.js,
React, dagre, Hugeicons and Ringstem Text (a thickened
version of Questrial, SIL Open Font License). Interface patterns are inspired by Atlassian's
design system; this project is not affiliated with Atlassian.

## License

[PolyForm Shield 1.0.0](LICENSE). You can use, self-host, change and share graphtree,
including at work. You can’t provide a product that competes with it or with a service
its author runs using it, whether you charge for it or not. The license text is what
counts, not this summary.

Versions up to 0.2.0 were released under the MIT license and stay available under it.
The Ringstem Text font is under the [SIL Open Font License](app/fonts/OFL.txt).
