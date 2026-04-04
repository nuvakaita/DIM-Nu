#!/usr/bin/env node
/**
 * tag-from-recs.js
 *
 * Reads weapon-recs/*.md files and your DIM CSV export, then outputs a
 * DIM backup JSON (dim-tags-patch.json) you can import via:
 *   DIM Settings → Backup & Restore → Import
 *
 * Usage:
 *   node mystuff/tag-from-recs.js
 *
 * Output: mystuff/dim-tags-patch.json
 *
 * IMPORTANT: The backup JSON will MERGE with your existing DIM data, not
 * overwrite it. Only items listed here will have their tags changed.
 */

import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------
// Hardcoded tag decisions — generated from weapon-recs/the-beacon.md
// Edit this table as you review more weapons. Keys are the raw instance IDs
// from the CSV (without the surrounding quotes DIM adds).
// ---------------------------------------------------------------------------
const TAG_DECISIONS = [
  // ============================================================
  // THE BEACON — see mystuff/weapon-recs/the-beacon.md
  // Solar Fusion Rifle, Rapid-Fire Frame, Guardian Games
  // ============================================================
  { id: '6917530176168301980', tag: 'favorite', notes: 'The Beacon: Envious Arsenal + BnS — PvE boss DPS god roll' },
  { id: '6917530176251819154', tag: 'favorite', notes: 'The Beacon: Lone Wolf + Closing Time — PvP god roll, CT T2 MW' },
  { id: '6917530176253477648', tag: 'favorite', notes: 'The Beacon: HOLOFOIL + Overflow + BnS — cosmetically unique, solid roll' },
  { id: '6917530176424957603', tag: 'favorite', notes: 'The Beacon: Demolitionist + BnS — ability build + boss DPS, CT T1 MW' },
  { id: '6917530176891712105', tag: 'favorite', notes: 'The Beacon: Demolitionist + Reservoir Burst — add clear god roll' },

  { id: '6917530176424956203', tag: 'keep',     notes: 'The Beacon: Overflow + BnS + CT T2 — solid backup DPS' },
  { id: '6917530176424961072', tag: 'keep',     notes: 'The Beacon: Demolitionist + CT T4 MW — best masterwork of Demo rolls' },
  { id: '6917530176664339325', tag: 'keep',     notes: 'The Beacon: Overflow + BnS + CT T1 — second backup' },
  { id: '6917530176828220287', tag: 'keep',     notes: 'The Beacon: Rewind Rounds + Controlled Burst — alt DPS flavor' },
  { id: '6917530176830009928', tag: 'keep',     notes: 'The Beacon: Overflow + Reservoir Burst — add clear variant' },

  { id: '6917530176166283884', tag: 'junk',     notes: 'The Beacon: Lone Wolf + BnS mismatched' },
  { id: '6917530176166289841', tag: 'junk',     notes: 'The Beacon: Overflow + BnS, dupe worse MW' },
  { id: '6917530176253478666', tag: 'junk',     notes: 'The Beacon: LW + Closing Time dupe, Stab MW' },
  { id: '6917530176253481968', tag: 'junk',     notes: 'The Beacon: LW + BnS mismatched' },
  { id: '6917530176255223062', tag: 'junk',     notes: 'The Beacon: LW + BnS mismatched dupe' },
  { id: '6917530176255225964', tag: 'junk',     notes: 'The Beacon: Overflow + BnS dupe' },
  { id: '6917530176255226864', tag: 'junk',     notes: 'The Beacon: LW + BnS mismatched' },
  { id: '6917530176255231033', tag: 'junk',     notes: 'The Beacon: LW + Controlled Burst mismatched' },
  { id: '6917530176424953023', tag: 'junk',     notes: 'The Beacon: Collective Pugilism + Controlled Burst, niche' },
  { id: '6917530176424957017', tag: 'junk',     notes: 'The Beacon: Demo + Closing Time — S col3 wasted' },
  { id: '6917530176424961832', tag: 'junk',     notes: 'The Beacon: Demo + BnS dupe of 645, Stab MW' },
  { id: '6917530176427643057', tag: 'junk',     notes: 'The Beacon: LW + Controlled Burst mismatched' },
  { id: '6917530176465865424', tag: 'junk',     notes: 'The Beacon: Overflow + BnS dupe, RS MW' },
  { id: '6917530176465870158', tag: 'junk',     notes: 'The Beacon: Demo + Closing Time dupe, Handling MW' },
  { id: '6917530176667115611', tag: 'junk',     notes: 'The Beacon: LW + Controlled Burst mismatched' },
  { id: '6917530176667118497', tag: 'junk',     notes: 'The Beacon: LW + BnS mismatched' },
  { id: '6917530176667120105', tag: 'junk',     notes: 'The Beacon: LW + Controlled Burst mismatched' },
  { id: '6917530176811922470', tag: 'junk',     notes: 'The Beacon: LW + Burning Ambition, CT T1 wasted' },
  { id: '6917530176823451214', tag: 'junk',     notes: 'The Beacon: LW + Closing Time dupe, RS MW' },
  { id: '6917530176828221475', tag: 'junk',     notes: 'The Beacon: LW + BnS mismatched' },
  { id: '6917530176876129890', tag: 'junk',     notes: 'The Beacon: Demo + Burning Ambition, weaker than #646' },
  { id: '6917530176882384012', tag: 'junk',     notes: 'The Beacon: LW + Controlled Burst mismatched' },
  { id: '6917530176885656361', tag: 'junk',     notes: 'The Beacon: LW + Reservoir Burst, col3 kills it' },

  // ============================================================
  // KERAUNIOS — see mystuff/weapon-recs/keraunios.md
  // Arc Trace Rifle, Adaptive Frame, Guardian Games
  // God roll: Overflow + Detonator Beam (both in perk pool)
  // ============================================================
  { id: '6917530176168301465', tag: 'favorite', notes: 'Keraunios: HOLOFOIL + Overflow+Rolling Storm pool — best shiny, S/A combo' },
  { id: '6917530176427646781', tag: 'favorite', notes: 'Keraunios: Overflow+DB pool (god roll) — RS T2 MW' },
  { id: '6917530176891703304', tag: 'favorite', notes: 'Keraunios: Overflow+DB pool (god roll) — best MW: Stab T4 reduces flinch' },

  { id: '6917530176255225920', tag: 'keep',     notes: 'Keraunios: Overflow+DB pool (god roll) — Handling T2 MW' },
  { id: '6917530176427649729', tag: 'keep',     notes: 'Keraunios: Overflow+DB pool (god roll) — RS T2 MW, backup of 335' },
  { id: '6917530176427650798', tag: 'keep',     notes: 'Keraunios: Overflow+RS+JF pool — S/A Arc build roll' },

  { id: '6917530096739529786', tag: 'junk',     notes: 'Keraunios: Old Season 26 version, Power 10, outdated perks' },
  { id: '6917530176164195705', tag: 'junk',     notes: 'Keraunios: No Overflow, no DB; B/A ceiling' },
  { id: '6917530176251820972', tag: 'junk',     notes: 'Keraunios: DB available but C-tier col3 only' },
  { id: '6917530176253474930', tag: 'junk',     notes: 'Keraunios: DB available but no Overflow; B/S ceiling' },
  { id: '6917530176253474946', tag: 'junk',     notes: 'Keraunios: FTTC+JF pool, no Overflow or DB' },
  { id: '6917530176253475880', tag: 'junk',     notes: 'Keraunios: No Overflow, no DB; B/A ceiling' },
  { id: '6917530176253476725', tag: 'junk',     notes: 'Keraunios: B-tier col3; weak ceiling' },
  { id: '6917530176255225966', tag: 'junk',     notes: 'Keraunios: Overflow available but no DB; dupe with weak col4' },
  { id: '6917530176255227836', tag: 'junk',     notes: 'Keraunios: No Overflow or DB' },
  { id: '6917530176424959000', tag: 'junk',     notes: 'Keraunios: Holofoil but weaker than 324; no Overflow' },
  { id: '6917530176424959304', tag: 'junk',     notes: 'Keraunios: No Overflow, no DB; B/A ceiling' },
  { id: '6917530176427651728', tag: 'junk',     notes: 'Keraunios: God roll pool but Range T1 MW — worst MW of god roll dupes' },
  { id: '6917530176427652376', tag: 'junk',     notes: 'Keraunios: God roll pool but RS T1 MW — weaker than 335/336' },
  { id: '6917530176430366964', tag: 'junk',     notes: 'Keraunios: Overflow but C-tier col4 pool; no DB/JF/RS' },
  { id: '6917530176464133965', tag: 'junk',     notes: 'Keraunios: Overflow+JF but Stab T1 MW; dupe of better rolls' },
  { id: '6917530176465868937', tag: 'junk',     notes: 'Keraunios: Holofoil but weakest perk pool of the 4 shinies' },
  { id: '6917530176467685466', tag: 'junk',     notes: 'Keraunios: DB available but B-tier col3 only' },
  { id: '6917530176467691915', tag: 'junk',     notes: 'Keraunios: No Overflow, no meaningful col4' },
  { id: '6917530176664333729', tag: 'junk',     notes: 'Keraunios: C-tier col3; weak ceiling' },
  { id: '6917530176818852407', tag: 'junk',     notes: 'Keraunios: C-tier col3; weak ceiling' },
  { id: '6917530176818858532', tag: 'junk',     notes: 'Keraunios: C-tier col3; Killing Tally selected' },
  { id: '6917530176820488284', tag: 'junk',     notes: 'Keraunios: No Overflow, no DB; B/A ceiling' },
  { id: '6917530176830007495', tag: 'junk',     notes: 'Keraunios: Holofoil but DB+no Overflow; 324 is better shiny' },
  { id: '6917530176830010743', tag: 'junk',     notes: 'Keraunios: DB available but no Overflow; B/S ceiling' },
  { id: '6917530176830011558', tag: 'junk',     notes: 'Keraunios: DB available but no Overflow; weak MW' },
  { id: '6917530176882383436', tag: 'junk',     notes: 'Keraunios: B/A at best; nothing special' },

  // ============================================================
  // TRIPLE LAUREATE — see mystuff/weapon-recs/triple-laureate.md
  // Stasis Hand Cannon, Spread Shot Frame, Guardian Games
  // God rolls: CC+OTP (S/S brawler), CC+Chaos Reshaped (S/A general)
  // ============================================================
  { id: '6917530176253475774', tag: 'favorite', notes: 'Triple Laureate: HOLOFOIL + RF+Opening Shot(PvP) / Sub+CR(PvE) pool' },
  { id: '6917530176255229804', tag: 'favorite', notes: 'Triple Laureate: CC+Chaos Reshaped god roll pool — Stab T3 best MW of CC+CR dupes' },
  { id: '6917530176427647773', tag: 'favorite', notes: 'Triple Laureate: CC+OTP god roll (S/S pinnacle) — Stab T5 best MW' },

  { id: '6917530176255226618', tag: 'keep',     notes: 'Triple Laureate: CC+Opening Shot pool — best CC+OS roll, Stab T3' },
  { id: '6917530176255230107', tag: 'keep',     notes: 'Triple Laureate: Subsistence+OTP pool (A/S melee build)' },
  { id: '6917530176422468082', tag: 'keep',     notes: 'Triple Laureate: CC+CR backup — Handling T3 MW' },
  { id: '6917530176427650525', tag: 'keep',     notes: 'Triple Laureate: CC+OTP AND CC+CR both available — Stab T4, most versatile roll' },
  { id: '6917530176820483743', tag: 'keep',     notes: 'Triple Laureate: CC+OTP pool backup — Stab T2' },

  { id: '6917530176250078295', tag: 'junk',     notes: 'Triple Laureate: S col3 but weak col4; C/B ceiling for S-tier combos' },
  { id: '6917530176251818671', tag: 'junk',     notes: 'Triple Laureate: God roll pool but Han T1 MW — dupe of 739 which is better' },
  { id: '6917530176253479409', tag: 'junk',     notes: 'Triple Laureate: A/A ceiling — Ambitious Assassin col3 is C-tier' },
  { id: '6917530176253482235', tag: 'junk',     notes: 'Triple Laureate: A/A ceiling; no CC, no OTP' },
  { id: '6917530176255223275', tag: 'junk',     notes: 'Triple Laureate: A/A ceiling; no CC in pool' },
  { id: '6917530176255229820', tag: 'junk',     notes: 'Triple Laureate: OTP available but no CC in col3' },
  { id: '6917530176256802822', tag: 'junk',     notes: 'Triple Laureate: S col3 but weak col4; dupe of 738' },
  { id: '6917530176418161971', tag: 'junk',     notes: 'Triple Laureate: God roll pool but exact dupe of 739' },
  { id: '6917530176422464537', tag: 'junk',     notes: 'Triple Laureate: A/A ceiling; no CC or OTP' },
  { id: '6917530176424960495', tag: 'junk',     notes: 'Triple Laureate: A/A ceiling; no CC or OTP' },
  { id: '6917530176427645444', tag: 'junk',     notes: 'Triple Laureate: OTP available but weaker than 741 (RS T1 vs Range T4)' },
  { id: '6917530176427648670', tag: 'junk',     notes: 'Triple Laureate: A/A ceiling; 734 holofoil covers this archetype' },
  { id: '6917530176427649781', tag: 'junk',     notes: 'Triple Laureate: A/B ceiling; nothing special' },
  { id: '6917530176465868821', tag: 'junk',     notes: 'Triple Laureate: S col3 but weak col4; same as 732 pattern' },
  { id: '6917530176664340405', tag: 'junk',     notes: 'Triple Laureate: God roll pool but Han T4 MW dupe of 739/745' },
  { id: '6917530176667120256', tag: 'junk',     notes: 'Triple Laureate: A/A PvP ceiling; 734 holofoil covers this role' },
  { id: '6917530176823452090', tag: 'junk',     notes: 'Triple Laureate: A/S ceiling but no CC; outclassed by 741' },
  { id: '6917530176885660210', tag: 'junk',     notes: 'Triple Laureate: A/B ceiling; no OTP or CR' },
];

// ---------------------------------------------------------------------------
// Validate against CSV (sanity check that IDs still exist in your inventory)
// ---------------------------------------------------------------------------
function validateAgainstCSV(csvPath, decisions) {
  const csv = readFileSync(csvPath, 'utf8');
  const lines = csv.split('\n');
  const idSet = new Set();
  for (const line of lines) {
    // Instance IDs in CSV are wrapped in triple-quotes: """6917530176..."""
    const match = line.match(/"""(\d+)"""/);
    if (match) idSet.add(match[1]);
  }

  const missing = decisions.filter((d) => !idSet.has(d.id));
  if (missing.length > 0) {
    console.warn('\n⚠️  WARNING: These instance IDs were not found in the CSV (already discarded or transferred?):');
    for (const m of missing) console.warn(`   ${m.id} — ${m.notes}`);
  }

  const found = decisions.filter((d) => idSet.has(d.id));
  console.log(`\n✅ ${found.length}/${decisions.length} items matched in CSV`);
  return found;
}

// ---------------------------------------------------------------------------
// Build the DIM backup patch
//
// DIM backup format (from ExportResponse in @destinyitemmanager/dim-api-types):
// {
//   "tags": [
//     {
//       "annotation": { "id": "...", "tag": "junk|keep|favorite|infuse|archive", "notes": "..." },
//       "platformMembershipId": "<your bungie membership ID>",
//       "destinyVersion": 2
//     }
//   ]
// }
//
// To find your platformMembershipId:
//   1. Export your DIM backup: Settings → Backup & Restore → Export
//   2. Open the JSON, find "platformMembershipId" in any existing tag or loadout
//   3. Paste it into PLATFORM_MEMBERSHIP_ID below
// ---------------------------------------------------------------------------
const PLATFORM_MEMBERSHIP_ID = 'YOUR_PLATFORM_MEMBERSHIP_ID'; // ← fill this in

function buildBackupPatch(decisions) {
  return {
    // Including an empty settings object tells DIM not to overwrite your settings
    settings: {},
    loadouts: [],
    tags: decisions.map((d) => ({
      annotation: {
        id: d.id,
        tag: d.tag,
        notes: d.notes,
      },
      platformMembershipId: PLATFORM_MEMBERSHIP_ID,
      destinyVersion: 2,
    })),
    triumphs: [],
    itemHashTags: [],
    searches: [],
  };
}

// ---------------------------------------------------------------------------
// Print a dry-run summary
// ---------------------------------------------------------------------------
function printSummary(decisions) {
  const byTag = { favorite: [], keep: [], junk: [], infuse: [], archive: [] };
  for (const d of decisions) {
    byTag[d.tag]?.push(d);
  }

  console.log('\n📋 Tag Summary:');
  for (const [tag, items] of Object.entries(byTag)) {
    if (items.length > 0) {
      console.log(`\n  ${tag.toUpperCase()} (${items.length}):`);
      for (const item of items) {
        console.log(`    ${item.id}  — ${item.notes}`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
const csvPath = join(__dirname, 'destiny-weapon.csv');
const outputPath = join(__dirname, 'dim-tags-patch.json');

console.log('🔍 Validating instance IDs against CSV...');
const validDecisions = validateAgainstCSV(csvPath, TAG_DECISIONS);

printSummary(validDecisions);

if (PLATFORM_MEMBERSHIP_ID === 'YOUR_PLATFORM_MEMBERSHIP_ID') {
  console.log('\n⚠️  PLATFORM_MEMBERSHIP_ID not set. To complete the import:');
  console.log('   1. Export your DIM backup: Settings → Backup & Restore → Export');
  console.log('   2. Find "platformMembershipId" in the JSON');
  console.log('   3. Edit tag-from-recs.js and replace YOUR_PLATFORM_MEMBERSHIP_ID');
  console.log('   4. Re-run this script\n');
} else {
  const patch = buildBackupPatch(validDecisions);
  writeFileSync(outputPath, JSON.stringify(patch, null, 2));
  console.log(`\n✅ Wrote ${outputPath}`);
  console.log('\nTo import:');
  console.log('   DIM → Settings → Backup & Restore → Import → select dim-tags-patch.json');
}
