# Meal Prep

Local meal prep planner. Claude Desktop generates weekly plans and pushes them into the app via an MCP connector.

## Setup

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
├── server/          # Express + Prisma REST API (port 3001)
├── client/          # React + Vite frontend (port 3000)
└── mcp-server/      # MCP connector for Claude Desktop
```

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
