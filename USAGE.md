# Using Meal Prep with Claude Desktop

A practical, copy-paste guide to running your weekly meal prep with Claude Desktop and this app together.

> **First time?** Do the one-time install and Claude Desktop config in [README.md](README.md) → *Setup* and *Claude Desktop Setup*. This guide assumes the app is running (`http://localhost:3000`) and Claude Desktop has the `meal-prep` MCP server connected.

---

## How the two halves fit together

- **The app** (browser) is where you *view and manage* everything: the active plan, grocery list, pantry, recipes, history, and insights.
- **Claude Desktop** is where you *generate and edit* things in natural language. It talks to the app through the MCP connector — Claude calls tools, the app's data changes, and you see it appear in the browser (refresh if needed).

You never type budgets or recipes into the app's UI to generate a plan — you ask Claude, and the result shows up in the app.

---

## The tools Claude can use

| Tool | What it does |
|---|---|
| **`mealprep_plan_week`** ⭐ | **The all-in-one.** Reads your kitchen, shops a Coles/Woolies grocery list within your budget for N weeks, builds the recipes + daily schedule, and pushes everything into the app (archiving the previous plan). Folds in your dietary profile and uses up leftovers first. |
| `mealprep_get_pantry_items` | Reads your pantry (name, quantity, **leftover**, expiry, category). |
| `mealprep_get_profile` | Reads your dietary profile (daily calorie/protein/fiber/carb targets, preferences, allergies). |
| `mealprep_get_recipes` | Lists every saved recipe with full details. |
| `mealprep_generate_meal_plan` | Lower-level variant of `plan_week` where you pass the pantry item names yourself. |
| `mealprep_push_meal_plan` | Pushes a plan you've already fully specified (does **not** archive the current plan). |
| `mealprep_generate_recipe` | Creates one new recipe from a description and saves it. |
| `mealprep_edit_recipe` | Edits an existing recipe by id — including servings, rating, notes, and photo. |

> For everyday planning, just one tool — `mealprep_plan_week` — does the whole flow. The others are there for finer-grained control.

You don't need to name the tools; Claude picks them. The examples below are just things to say.

---

## 1. Set up your dietary profile (once)

This makes every generated plan better, so do it first.

**In the app:** click the **gear icon** (bottom-left) → **Dietary Profile** tab → set daily targets (e.g. 2200 kcal, 170g protein, 35g fiber, 250g carbs), plus free-text **preferences** ("high protein, budget-friendly") and **allergies**. Save.

Claude reads this automatically when generating. You can check it anytime:

> *"What are my current dietary targets?"*

---

## 2. Tell Claude what's already in your kitchen

Before generating, make sure your pantry is current so Claude doesn't buy things you already have.

**In the app** (Pantry page): add staples and mark the ones you always keep as **"always stocked"**. For half-used items, fill in the **Leftover** field (e.g. "0.5kg") — Claude will plan to use those up first.

Then, in Claude Desktop:

> *"What's in my pantry right now?"*

---

## 3. Generate a meal plan

The main event — now a single tool (`mealprep_plan_week`). Just name the budget and weeks:

> *"Plan my meals for 2 weeks on a $180 budget at Coles and Woolworths."*

What happens (all in one call):
1. Claude reads your kitchen (pantry + leftovers) and dietary profile.
2. It shops a store-grouped grocery list within budget, and builds the recipes + daily lunch/dinner schedule.
3. Your **current active plan is moved to History**, and the new one becomes active.

Refresh the app — the new plan is on the **Meal Plan** page. Set a **start date** (top bar) so today's row highlights and the week auto-opens.

**Variations you can ask for:**
> *"…high protein, no pork, and keep dinners under 30 minutes."*
> *"Make it a 1-week plan for $90, Coles only."*
> *"Use up the chicken and rice I have left first."*

---

## 4. Shop the grocery list

On the **Meal Plan** page, the left panel is your grocery list grouped by store, with quantities and a running total vs. budget.

- **Check off items as you buy them** — checking an item also adds it to your **Pantry** (and unchecking removes it). State is saved, so you can close the tab and come back.
- **Check all / Uncheck all** for bulk toggling.
- **Print** (printer icon) opens a clean, store-grouped checklist for your phone or paper.
- Click the budget pill to edit the budget; add/edit/delete items inline with the **+**.

---

## 5. Cook through the week

On the meal table:
- Each meal links to its **recipe**.
- Hover a meal and click the **pot icon** to mark it **cooked** — this decrements the matching pantry stock automatically.
- **Drag a meal** onto another lunch/dinner slot to swap them.
- The footer shows your **daily-average nutrition vs. targets** and a **habit checklist** (water, oats, protein) you can tick each day.
- **Export** (top bar) downloads the week's meals as a calendar (`.ics`) file.

---

## 6. Manage recipes with Claude

**Create a recipe from a description:**
> *"Create a quick high-protein chicken and chickpea bowl under 25 minutes and save it."*

**Find and edit recipes** (Claude looks up the id for you):
> *"List my recipes."*
> *"Give the Tuna Pasta recipe 5 stars and add a note: 'double the kidney beans next time.'"*
> *"Set the photo on Salmon Rice Bowl to <image URL> and bump its servings to 2."*
> *"Edit Egg Fried Rice — raise the protein to 38g and add a 'meal-prep' tag."*

You can also do all of this manually in the app's **Recipes** page (New Recipe, edit/delete, star rating, servings scaler, notes, image URL).

---

## 7. Plan history & insights

- **History tab** (Meal Plan page): every generated plan is archived here. **Restore as active** swaps it back in (the current active plan moves to history, so there's only ever one active). **Delete** removes an archived plan for good.
- **Insights page** (sidebar): budget vs. estimated vs. actual spend across all your plans. Click **Actual** on any plan to log what you really spent.

---

## Tips & troubleshooting

- **Nothing changed in the app after asking Claude?** Refresh the browser. The app polls periodically, but a manual refresh is instant.
- **Claude says it can't reach the tools.** Make sure both the **backend** (`server`, port 3001) and the app are running, and that you **restarted Claude Desktop** after editing `claude_desktop_config.json`.
- **Generated plan ignored my preferences.** Confirm they're saved under **Settings → Dietary Profile**, or state them directly in the prompt.
- **Want to keep the current plan?** `generate_meal_plan` always archives it to History first — nothing is lost; you can restore it anytime.
- **Reduce waste:** keep the pantry **Leftover** fields up to date — Claude is told to use those items up before they expire.

---

## A typical week, end to end

1. **Sunday:** update pantry leftovers → *"Generate a 1-week plan for $100, high protein, using up what's left in my pantry."*
2. Print the grocery list, shop, and check items off (they flow into your pantry).
3. **Each day:** open the app, cook the highlighted day's meals, hit the pot icon to decrement stock, tick your habits.
4. **Mid-week:** *"Add a fast vegetarian dinner recipe and swap it into Thursday."*
5. **End of week:** log actual spend on the **Insights** page to track your budget over time.
