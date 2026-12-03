# Graph Tree

Project planning as a dependency graph. A task stays blocked until everything that
blocks it is done. Graph, Board and List views share the same tasks.

Free and open source. If it helps you, you can
[buy me a coffee](https://buymeacoffee.com/cdvasavong).

## Run it

Needs Node 22.13 or newer.

```bash
npm install
npm run dev                      # http://localhost:3000
npm run build && npm start       # production
npm test
```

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

## Hosted mode (accounts)

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` and the app asks people to sign
in with an emailed code. Each person gets one private board, stored in Supabase.
Without them nothing changes: SQLite and no accounts. See `.env.example`.

Run it locally (needs Docker and the Supabase CLI; uses ports 553xx):

```bash
supabase start                   # prints the API URL and publishable key
npm run test:db                  # checks nobody can reach another person's board
SUPABASE_URL=http://127.0.0.1:55321 SUPABASE_PUBLISHABLE_KEY=<key> npm run dev
```

Sign-in emails are caught locally at <http://127.0.0.1:55324>. With the app running,
`APP_URL=http://127.0.0.1:3000 npm run test:hosted` signs in two test people.

Before a public launch: apply `supabase/migrations`, set up your own email
(SMTP) with the template in `supabase/templates`, set `GRAPH_TREE_ALLOWED_HOSTS`
to your domain, and turn on CAPTCHA and review rate limits. Codes are requested
from your server, so Supabase's per-address limits apply to all visitors together.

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

Sprints, backlog, timeline, multiple projects, sync and sharing.

## Credits

Made by [Devin Vasavong](https://buymeacoffee.com/cdvasavong). Built with Next.js,
React, dagre, Hugeicons and Ringstem Text (a thickened
version of Questrial, SIL Open Font License). Interface patterns are inspired by Atlassian's
design system; this project is not affiliated with Atlassian.

[MIT license](LICENSE).
