# DIM-Nu AI Feature Explorations

> Working notes for adding AI-powered weapon roll review to DIM.
> Goal: stop drowning in duplicate weapons with slightly different perks.

---

## The Problem

You have 8 versions of the Austringer. They have different barrels, magazines, perk columns 3+4, masterworks, and origin traits. Knowing which combo is god-roll vs trash requires:
- Checking blueberries.gg for community-rated perk tiers
- Watching YouTube breakdowns
- Reading Reddit meta posts
- Cross-referencing with your playstyle

This is tedious. AI can do the research synthesis. DIM already has the tagging system (`favorite / keep / junk / infuse / archive`) and the data model to act on it.

---

## Running DIM Locally

### Prerequisites
- Node.js v18+
- `corepack enable` (activates pnpm)
- A Bungie API application (free at https://www.bungie.net/en/Application)

### Steps
```bash
# 1. Install dependencies (already cloned)
pnpm install

# 2. Start dev server
pnpm start
# → https://localhost:8080

# 3. On first load, DIM will prompt for your Bungie API Key + OAuth credentials
#    Create an app at bungie.net/en/Application with:
#    - OAuth Client Type: Confidential
#    - Redirect URL: https://localhost:8080/return.html
```

### What works locally
- Full Bungie SSO auth flow
- Pulls your actual inventory from Bungie API
- All DIM features (tagging, compare, loadout builder, search)
- The only thing that won't work is DIM's cloud sync (dim.gg API) — but tags/loadouts can still work via local storage

### Key dev commands
```bash
pnpm start          # Dev server with hot reload
pnpm typecheck      # TypeScript check
pnpm test           # Jest tests
pnpm lint           # ESLint
```

---

## Architecture Snapshot

```
Bungie API (OAuth + REST)
    ↓
bungie-api/destiny2-api.ts          ← getStores() fetches full profile
    ↓
inventory/store/d2-item-factory.ts  ← processItems() → DimItem[]
    ↓
Redux store (inventory slice)
    ↓
React UI components
```

### Key types for weapons

**`DimItem`** (`src/app/inventory/item-types.ts`)
- `sockets: DimSockets | null` — all the perks/barrels/mags/mods
- `masterwork: boolean` + `masterworkInfo: DimMasterwork` — MW type/tier
- `crafted: 'crafted' | 'enhanced' | false`
- `stats: DimStat[]` — range, stability, handling, etc.
- `adept: boolean`, `holofoil: boolean`

**`DimSocket`** — one socket slot (barrel, mag, perk col 3, perk col 4, origin trait, etc.)
- `plugged: DimPlug` — what's currently in the slot
- `plugOptions: DimPlug[]` — what _could_ be in the slot (for random rolls: what rolled)
- `hasRandomizedPlugItems: boolean` — is this a random roll socket?

**`DimPlug`**
- `plugDef.displayProperties.name` — the perk name (e.g., "Headstone")
- `plugDef.hash` — numeric hash for lookups

### Tags

`src/app/inventory/dim-item-info.ts`:
```typescript
tagConfig = {
  favorite: ...,   // shift+1
  keep:     ...,   // shift+2
  junk:     ...,   // shift+3
  infuse:   ...,   // shift+4
  archive:  ...,   // shift+5
}
```

Tags are stored in the DIM API (cloud sync) or local storage. Actions:
- `setItemTag({ itemId, tag })` — single item
- `setItemTagsBulk({ itemIds, tag })` — bulk

---

## POC Strategy: Scrappy AI Recommendation Files

### Phase 1 — Generate weapon `.md` files with AI

For each weapon archetype, create a file like `weapon-recs/austringer.md`:

```markdown
# Austringer (Hand Cannon, 180rpm, Void)

## God Roll
- Barrel: Fluted Barrel / Hammer-Forged Rifling
- Magazine: Accurized Rounds / Flared Magwell
- Perk 3: Explosive Payload / Rangefinder
- Perk 4: Desperado / Explosive Payload
- Masterwork: Range
- Origin Trait: Any (Tex Mechanica for fun, irrelevant to meta)

## Good Roll (Keep)
- Perk 3: Any damage perk
- Perk 4: Desperado or Explosive Payload alone is fine

## Junk (dump these)
- No Desperado, no Explosive Payload in column 4
- Missing both top-tier column 3 perks

## Notes
- PvP vs PvE split: Rangefinder matters more for PvP, EP+Desperado is PvE
- Adept versions: worth keeping even mediocre rolls
```

**How to generate:** Use Claude (or GPT-4) with a prompt that:
1. Names the weapon and its archetype/stats
2. Asks for tiered perk recommendations with brief justification
3. References that you want PvE + PvP perspectives

### Phase 2 — Parse your inventory against the .md rules

Write a script (Node.js or Python) that:
1. Reads your DIM weapon inventory (exported as CSV or JSON from DIM, or fetched via Bungie API directly)
2. Reads the weapon `.md` files
3. For each weapon instance, checks its rolled perks against the rules
4. Outputs a tagging recommendation: `itemId → tag`

#### DIM export options
- **DIM CSV export:** DIM has a built-in export. Items tab → gear → export to CSV. Includes perk names.
- **DIM Wish List format:** DIM supports "wish lists" — community-maintained files that rate rolls. Could output in this format and just load it as a wish list! (See below.)

### Phase 3 — DIM Wish List integration (fastest path!)

**This is the most viable scrappy path.** DIM already has a wish list system:
- Format: one line per roll, using item hashes and perk hashes
- DIM highlights items that match wish list entries with a ⭐ or 🗑️
- No code changes needed — just generate the wish list file

```
// Example wish list format
dimwishlist:item=3700886224&perks=3523296417,3708227201#notes:God roll - EP+Desperado
dimwishlist:item=3700886224&perks=3523296417#notes:Good roll - EP only
```

**Workflow:**
1. AI generates perk hash combos for a weapon (using the manifest)
2. Output as wish list `.txt` file
3. Load into DIM via Settings → Wish List → paste URL or upload file
4. DIM auto-highlights god rolls in your inventory

### Phase 4 — Forked DIM UI integration

Once the logic is validated, integrate into the DIM fork:
- New panel: "AI Roll Advisor" — per-weapon, shows why a roll is rated
- Batch tag button: "Tag all items based on AI recommendations"
- Perk scoring overlay in the item popup

---

## Data Access Options for the Script

### Option A: DIM CSV Export
- Go to DIM → Inventory → Export to CSV
- Contains: item name, item hash, instance ID, perk names (not hashes)
- Easy to parse, no API needed
- Con: perk names are localized strings, fuzzy matching needed

### Option B: Bungie API Direct
- Call `getProfile` with `ItemSockets` + `ItemReusablePlugs` components
- Get full socket/plug data with hashes
- Can match against manifest for perk names
- More reliable, but requires OAuth setup in the script

### Option C: DIM API Export (dim.gg)
- DIM offers data export via its API
- Includes tags already applied
- Useful for reading back current state

---

## Key Files to Modify for Fork Integration

| What | File |
|------|------|
| Item popup (add AI panel) | `src/app/item-popup/ItemPopup.tsx` |
| Item actions (bulk tag button) | `src/app/item-actions/ItemActionsDropdown.tsx` |
| Tag definitions | `src/app/inventory/dim-item-info.ts` |
| Bulk tag action | `src/app/inventory/actions.ts` (setItemTagsBulk) |
| Wish list integration | `src/app/wishlists/` |
| Compare page | `src/app/compare/Compare.tsx` |

---

## Next Steps

- [ ] Run `pnpm install` and get the dev server up
- [ ] Export your current inventory as CSV from DIM
- [ ] Pick 3-5 weapons you have lots of duplicates of
- [ ] Generate `.md` recommendation files for those weapons using Claude
- [ ] Write a simple Node.js script to parse inventory CSV + .md files → output wish list format
- [ ] Load wish list into DIM and validate the recommendations look right
- [ ] Iterate on the .md format and script before considering UI integration

---

## Resources

- DIM Wish List format docs: https://github.com/DestinyItemManager/DIM/blob/master/docs/WISHLISTS.md
- Bungie API docs: https://bungie-net.github.io/multi/
- Destiny 2 manifest (perk hashes): https://data.destinysets.com/
- blueberries.gg (perk tier lists): https://www.blueberries.gg/
- Clarity (community perk database): https://d2clarity.page.link/websitePC
