# How to Auto-Tag Your Weapons with AI Recommendations

A scrappy but effective workflow for culling duplicate rolls using Claude + DIM.

---

## The Big Picture

```
Your inventory (CSV export)
    ↓
AI research + your review → weapon-recs/WEAPON.md
    ↓
tag-from-recs.js (encodes decisions as instance ID → tag)
    ↓
dim-tags-patch.json
    ↓
DIM import → items tagged junk/keep/favorite
```

---

## Step 1 — Export Your Inventory from DIM

1. Open DIM in your browser
2. Go to **Inventory** tab
3. Click the **spreadsheet icon** (top-right of the item grid, or under the "..." menu)
4. Select **Export to CSV**
5. Save as `mystuff/destiny-weapon.csv` in this repo

> Tip: DIM exports all your characters + vault at once. Re-export whenever you acquire new rolls.

---

## Step 2 — Find Your Weapons in the CSV

The CSV is sorted alphabetically. To find all rolls of a weapon:
```bash
grep -n "Weapon Name" mystuff/destiny-weapon.csv
```

Note the row range. Each row is one item instance (one physical copy of the weapon in your vault/characters).

---

## Step 3 — Understand the Perk Columns

The CSV columns after the stats are:
```
Perks 0  = Frame/Archetype intrinsic (always *)
Perks 1  = Barrel option A (selected if *)
Perks 2  = Barrel option B (alternate)
Perks 3  = Magazine option A (selected if *)
Perks 4  = Magazine option B (alternate)
Perks 5  = Column 3 perk option A
Perks 6  = Column 3 perk option B
Perks 7  = Column 3 perk option C
Perks 8  = Column 4 perk option A
Perks 9  = Column 4 perk option B
Perks 10 = Column 4 perk option C
Perks 11 = Origin trait (usually Classy Contender for Guardian Games)
Perks 12 = Kill Tracker
Perks 13 = Masterwork tier/type
Perks 14 = Weapon-specific catalyst/trait
```

**Important:** The `*` marks which perk is currently equipped — but **all 3 options per column are always available** in-game. When evaluating a roll, consider the entire pool (all 3 options per column), not just the selected one.

---

## Step 4 — Generate an AI Recommendation File

For a new weapon, open Claude and paste this prompt (customize the weapon details):

```
I'm evaluating rolls of [WEAPON NAME] in Destiny 2 for PvE and PvP.

Weapon details:
- Type: [Fusion Rifle / Hand Cannon / Trace Rifle / etc.]
- Archetype: [Rapid-Fire Frame / Adaptive Frame / etc.]
- Element: [Solar / Arc / Void / Stasis / Strand]
- Source: [Guardian Games / Nightfall / etc.]

Column 3 options: [list all perks from Perks 5-7 in the CSV]
Column 4 options: [list all perks from Perks 8-10 in the CSV]

Please:
1. Rate each perk in col3 and col4 as S/A/B/C tier for PvE and PvP with a one-line reason
2. List the top 3 god roll combos
3. Note any special interactions unique to this weapon's archetype

Use sources like blueberries.gg, d2gunsmith, and community tier lists.
```

Then create `mystuff/weapon-recs/WEAPON-NAME.md` following the format of existing files in that folder.

---

## Step 5 — Review and Decide Each Roll

Open the weapon's `.md` file alongside the CSV rows. For each roll:

1. Look at the full perk pool (all 3 col3 options + all 3 col4 options)
2. Find the best available combo using the tier list
3. Compare masterwork types — for most weapons:
   - **Charge Time** (fusion rifles) = faster fire = better DPS
   - **Stability** (trace rifles, hand cannons) = less flinch = better sustained fire
   - **Range** = longer effective range
4. Flag duplicates — if two rolls have the same best perk combo, keep only the best masterwork version; junk the rest
5. Always keep the **best holofoil/shiny** for each weapon (different hash, `Holofoil: true` in CSV)

---

## Step 6 — Add Decisions to the Tagging Script

Open `mystuff/tag-from-recs.js` and add entries to the `TAG_DECISIONS` array:

```js
// ============================================================
// WEAPON NAME — see mystuff/weapon-recs/weapon-name.md
// [type, archetype, element]
// ============================================================
{ id: 'INSTANCE_ID', tag: 'favorite', notes: 'Weapon: perk combo — reason' },
{ id: 'INSTANCE_ID', tag: 'keep',     notes: 'Weapon: backup roll reason' },
{ id: 'INSTANCE_ID', tag: 'junk',     notes: 'Weapon: why this is weak' },
```

The **instance ID** is the number inside the triple-quotes in the CSV:
```
"Weapon Name",HASH,"""6917530176168301980""",  ← this number
```
Strip the triple-quotes — just use `6917530176168301980`.

Valid tags: `favorite` / `keep` / `junk` / `infuse` / `archive`

---

## Step 7 — Run the Script

```bash
node mystuff/tag-from-recs.js
```

This will:
1. Validate all instance IDs against the CSV (warns you if any are missing — e.g. you already discarded them)
2. Print a dry-run summary grouped by tag
3. Generate `mystuff/dim-tags-patch.json` (once you've set your platform membership ID)

---

## Step 8 — Set Your Platform Membership ID (one time only)

1. In DIM → **Settings** → **Backup & Restore** → **Export** → save the JSON
2. Open the JSON, find `"platformMembershipId"` in any tag or loadout entry
3. Copy that value
4. Edit `tag-from-recs.js`, find this line near the top:
   ```js
   const PLATFORM_MEMBERSHIP_ID = 'YOUR_PLATFORM_MEMBERSHIP_ID';
   ```
5. Replace `YOUR_PLATFORM_MEMBERSHIP_ID` with your actual ID
6. Re-run: `node mystuff/tag-from-recs.js`

This generates `mystuff/dim-tags-patch.json`.

---

## Step 9 — Import Tags into DIM

1. In DIM → **Settings** → **Backup & Restore**
2. Click **Import**
3. Select `mystuff/dim-tags-patch.json`
4. DIM will apply all the tags — items will show the junk/keep/favorite icons immediately

> **The import merges with your existing data** — it won't wipe loadouts or other tags. Only items listed in the JSON will have their tags changed.

---

## Iterating

- **New rolls drop?** Re-export CSV → check new instance IDs → add to `tag-from-recs.js` → re-run → re-import
- **Changed your mind on a perk?** Edit the `.md` file and the corresponding entry in `tag-from-recs.js` → re-run → re-import
- **Vault full of junk?** In DIM, search `tag:junk` to see everything marked for deletion, then dismantle in bulk using DIM's multi-select

---

## Weapons Reviewed So Far

| Weapon | Type | Rolls | Favorites | Keeps | Junk | File |
|--------|------|-------|-----------|-------|------|------|
| The Beacon | Solar Fusion Rifle (Rapid-Fire) | 33 | 5 | 5 | 23 | [the-beacon.md](weapon-recs/the-beacon.md) |
| Keraunios | Arc Trace Rifle (Adaptive) | 32 | 3 | 3 | 26 | [keraunios.md](weapon-recs/keraunios.md) |
| Triple Laureate | Stasis Hand Cannon (Spread Shot) | 26 | 3 | 5 | 18 | [triple-laureate.md](weapon-recs/triple-laureate.md) |
