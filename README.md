# Meal Prep

Local meal prep planner. Claude Desktop generates weekly plans and pushes them into the app via an MCP connector.

## Run it as an app (`meal-prep` command)

Install once, then launch the whole app with a single command — it builds the client, starts the server (which serves the client on one port), and opens it in your browser.

```bash
# From the project root, one-time install + build + register the command:
npm run setup        # installs deps for server/client/mcp-server and builds
npm link             # registers the global `meal-prep` command (no sudo on a user-owned npm prefix)

# From then on, anywhere:
meal-prep
```

`meal-prep` opens **http://localhost:3001** in your default browser and keeps running until you press **Ctrl+C**. If the app is already running it just opens the browser.

Flags:
- `meal-prep --rebuild` — force a fresh client + server build (run this after pulling code changes).
- `meal-prep --no-open` — start without opening a browser.
- `MEAL_PREP_LAN=1 meal-prep` — also expose the app on your Wi-Fi so you can open it on your phone (Settings → Phone shows a QR code). Off by default; non-loopback requests need the access token. The app is installable as a PWA and keeps your grocery list viewable offline.

> The first run builds the client and server (~10–40s); later runs start in ~1s.
> To remove the global command later: `npm unlink -g meal-prep`.

### Double-clickable macOS app

Prefer a Dock icon over the terminal? Build a native `.app` bundle:

```bash
npm run setup            # if you haven't already (installs + builds)
npm run make-app         # creates "Meal Prep.app" in the project root
# or: npm run make-app -- --install   # also copies it to /Applications
```

Then **double-click "Meal Prep.app"** (or drag it to your Dock). It boots the server and opens the app in your browser; **Quit** (or Force Quit) stops the server. Re-run `npm run make-app` after moving the repo or switching Node versions (the bundle bakes in their absolute paths). Optional: drop a 1024×1024 PNG at `bin/app-icon.png` before building to get a custom icon.

> The bundle is generated locally, so Gatekeeper won't block it. If macOS ever warns about an "unidentified developer", right-click the app → **Open** once.

This single-process mode is for everyday use. For active development (hot reload), use the two-terminal dev setup below.

## Setup (development)

### 1. Install dependencies

```bash
cd server && npm install
cd ../client && npm install
cd ../mcp-server && npm install
```

### 2. Set up the database

```bash
cd server
npm run db:migrate
```

### 3. Build the MCP server

```bash
cd mcp-server && npm run build
```

### 4. Start the app

In two terminals:

```bash
# Terminal 1 — backend
cd server && npm run dev

# Terminal 2 — frontend
cd client && npm run dev
```

Open http://localhost:3000

## Claude Desktop Setup

Add to your Claude Desktop `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "meal-prep": {
      "command": "node",
      "args": ["/Users/anhson/Projects/meal-prep/mcp-server/dist/index.js"]
    }
  }
}
```

Replace `/absolute/path/to/meal-prep` with the actual path on your machine (e.g. `/Users/anhson/Projects/meal-prep`).

Restart Claude Desktop after editing. You can then ask Claude to:

- **Check your pantry:** "What's in my pantry?" → calls `mealprep_get_pantry_items`
- **Generate and push a plan:** "Generate a 2-week meal plan for $180 budget at Coles and Woolworths, then push it to the app" → calls `mealprep_generate_meal_plan`

📖 **For the full day-to-day workflow** (dietary profile, generating plans, shopping, cooking, editing recipes with Claude, history & insights), see [USAGE.md](USAGE.md).

## Project Structure

```
meal-prep/
├── bin/             # `meal-prep` launcher CLI
├── server/          # Express + Prisma REST API (port 3001); also serves the built client in app mode
├── client/          # React + Vite frontend (dev: port 3000)
└── mcp-server/      # MCP connector for Claude Desktop
```

**Two ways to run:**
- **App mode** (`meal-prep`): the server serves the built client, so everything is one process on **http://localhost:3001**.
- **Dev mode** (two terminals): Vite serves the client on **http://localhost:3000** with hot reload, talking to the backend on 3001.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/meal-plan` | Push a generated plan |
| GET | `/api/meal-plans` | List all plans |
| GET | `/api/meal-plans/:id` | Get plan with days and groceries |
| GET | `/api/pantry` | List pantry items |
| POST | `/api/pantry` | Add pantry item |
| PUT | `/api/pantry/:id` | Update pantry item |
| DELETE | `/api/pantry/:id` | Delete pantry item |
| GET | `/api/recipes` | List recipes |
| GET | `/api/recipes/:id` | Get recipe with ingredients |

## Roadmap

The app is local-first and single-user today. A hosted **multi-user SaaS**
migration (Postgres, real auth, per-user data, containerized deploy) is planned —
see [`docs/superpowers/specs/2026-07-01-multi-user-saas-migration-design.md`](docs/superpowers/specs/2026-07-01-multi-user-saas-migration-design.md)
for the architecture and phased roadmap.
