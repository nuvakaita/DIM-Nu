# Nuva Mode — Product Requirements Document

> **Status:** Planning  
> **Branch:** `feature/nuva-mode`  
> **Codename:** Nuva (Nu = new DIM fork prefix; va = vault assistant)

---

## Vision

Nuva Mode is a persistent AI companion surface embedded directly into DIM. It is activated from the top navigation bar and drops the user into an omnibox-first chat interface where they can ask anything about their inventory, research weapon rolls, command item transfers, build loadouts, and get expert Destiny 2 guidance — all without leaving the app or switching tabs.

The defining experience goal: **you should feel like you handed your vault to a knowledgeable friend who can see everything you own and will just handle it**.

It is not a search box. It is not a tooltip. It is a full-service AI agent with eyes on your inventory and hands on your items.

---

## Core Principles

1. **Actions, not just answers.** Every response that mentions an item should make that item actionable — move it, tag it, equip it — right from the chat.
2. **Inventory-aware by default.** Claude gets the full current state of your vault and characters with every message. No "I don't have access to your inventory" cop-outs.
3. **Research-capable.** Nuva draws on pre-loaded weapon recommendation files (the `.md` files in `mystuff/weapon-recs/`) AND optionally searches the web for current meta guidance.
4. **Streaming, immediate.** Responses begin appearing as Claude generates them. Item cards render as they're referenced.
5. **Persistent session.** The conversation persists across navigation within DIM until the user clears it or starts fresh.

---

## User Stories

### Research
- "What are the god rolls on my Keraunios? Which one should I keep?"
- "Is Bait and Switch still meta for fusion rifles?"
- "What's the best arc build weapon I already own?"
- "Do I have anything good for the current Grandmaster nightfall?"

### Inventory Management
- "Show me all my exotic weapons in the vault"
- "I have 32 Keraunios — which ones are junk?"
- "Move my Outbreak Perfected to my Hunter"
- "Send all my tagged junk weapons to the vault"
- "Tag all my duplicate fusion rifles — keep the best one, junk the rest"

### Loadouts
- "Build me a solar ability loop loadout for my Warlock"
- "What's a good PvP loadout from what I already have?"
- "Equip my raid loadout on Titan"
- "I need a Strand build — what do I own that fits?"

### General Destiny
- "What weapons drop from the current event?"
- "Is The Beacon still farmable from Guardian Games?"
- "What's the current artifact seasonal mod lineup?"

---

## UI Specification

### 1. Entry Point — Nuva Button in Header

**Location:** `src/app/shell/Header.tsx`

A new icon button added to the top nav bar, styled consistently with existing header icons. Uses a distinct icon (suggestion: a small constellation/neural glyph or stylized "N"). On mobile it appears in the hamburger menu.

```
[ DIM Logo ] [ Inventory ] [ Progress ] [ Vendors ] ... [ 🔍 Search ] [ ✨ Nuva ] [ ⚙️ ]
```

Clicking opens the Nuva panel. The button shows a subtle animated pulse while a response is streaming.

---

### 2. Nuva Panel

**Desktop:** Full-height right-side drawer, ~420px wide, overlays inventory content (inventory visible behind it on wide screens).  
**Mobile:** Full-screen overlay with bottom-sheet input.

```
┌─────────────────────────────────────────────────────────────────┐
│  ✨ Nuva                                          [Clear] [✕]   │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ 👤 You                                                    │   │
│  │ Which of my Keraunios rolls should I keep?                │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ ✨ Nuva                                                   │   │
│  │ You have 32 Keraunios rolls. Based on the community god   │   │
│  │ roll (Overflow + Detonator Beam), here are my picks:     │   │
│  │                                                           │   │
│  │  ╔═══════════════════════════════════════════════════╗   │   │
│  │  ║ [icon] Keraunios           ⭐ GOD ROLL            ║   │   │
│  │  ║ Arc Trace Rifle · 550 · Stab T4 MW                ║   │   │
│  │  ║ Overflow ✓  Detonator Beam ✓                      ║   │   │
│  │  ║ 📍 Vault                                          ║   │   │
│  │  ║ [Send to Warlock ▾]  [Send to Vault]  [Tag ▾]    ║   │   │
│  │  ╚═══════════════════════════════════════════════════╝   │   │
│  │                                                           │   │
│  │  [+ 2 more keepers]  [Show all 32]                       │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
├─────────────────────────────────────────────────────────────────┤
│  ┌────────────────────────────────────────────────────────┐     │
│  │  Ask anything about your vault...                  [↵] │     │
│  └────────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────────┘
```

**Panel states:**
- **Empty/welcome:** Suggested prompt tiles (see Section 4)
- **Thinking:** Streaming indicator, skeleton placeholder cards
- **Response:** Markdown text + inline `NuvaItemCard` components
- **Error:** Friendly message with retry button

---

### 3. Item Card Component — `NuvaItemCard`

The centerpiece of the UI. Every item Claude references is rendered as an interactive card instead of a plain text mention.

**Card anatomy:**
```
╔═══════════════════════════════════════════════════════════╗
║  [DIM item icon]   Keraunios                ⭐ keep       ║
║  (rarity border)   Arc Trace Rifle · 550 ⚡              ║
║                    Overflow · Detonator Beam · Stab T4    ║
║                    📍 Vault                               ║
║  ─────────────────────────────────────────────────────── ║
║  [Send to Hunter]  [Send to Warlock]  [Send to Vault]     ║
║  [Tag ▾]                              [View Details →]    ║
╚═══════════════════════════════════════════════════════════╝
```

**Card states:**
- **Default:** Compact (name, type, key perks, location, action buttons)
- **Expanded:** Full perk list, all stats, Nuva's one-line rating rationale
- **Actioning:** Spinner on the triggered button while transfer executes
- **Done:** Brief green flash, location label updates in place

**Reuses:**
- `ItemIcon` from `src/app/inventory/ItemIcon.tsx` for the icon + rarity border
- DIM's existing rarity color variables from CSS

**"Send to Character" picker:** Popover listing all characters + vault. Calls `moveItemTo()` from `src/app/inventory/move-item.ts`.

**Tag dropdown:** Calls `setItemTag` action from `src/app/inventory/actions.ts`. Shows all five tag values + clear.

---

### 4. Suggested Prompts (Empty State)

Three prompt tiles displayed when the panel is first opened or after clearing:

```
  🗡️  Research Your Vault
  "Which of my duplicate weapons should I keep?"

  📦  Move Things Around
  "Send all tagged junk to the vault"

  ⚡  Build a Loadout
  "Solar ability loop for my Warlock"
```

Tapping a tile populates the input and submits immediately.

---

## Technical Architecture

### Overview

```
User Message
    │
    ▼
┌────────────────────────────────────────────────────┐
│  Nuva Orchestrator  (nuva-orchestrator.ts)         │
│  - Build inventory context snapshot                │
│  - Load relevant weapon-recs .md files             │
│  - Construct system prompt + tool definitions      │
│  - Stream Claude API call                          │
└───────────────┬────────────────────────────────────┘
                │  tool_use blocks arrive in stream
                ▼
┌────────────────────────────────────────────────────┐
│  Tool Executor  (nuva-tools.ts)                    │
│  ┌──────────────────────┬────────────────────────┐ │
│  │ get_items(filter)    │ move_item(id, dest)    │ │
│  │ tag_items(ids, tag)  │ search_research(query) │ │
│  │ apply_loadout(id)    │ get_loadouts()         │ │
│  └──────────────────────┴────────────────────────┘ │
│  ↕  Calls DIM's existing Redux selectors + thunks  │
└───────────────┬────────────────────────────────────┘
                │  tool_result blocks
                ▼
┌────────────────────────────────────────────────────┐
│  Response Renderer  (NuvaChat.tsx)                 │
│  - Stream markdown text to chat                    │
│  - Parse <item id="..." /> tags                    │
│  - Render NuvaItemCard for each referenced item    │
└────────────────────────────────────────────────────┘
```

---

### Claude API Integration

**Model:** `claude-opus-4-6` (most capable; user has Claude Max)  
**Mode:** Streaming (`stream: true`)  
**Structure:** Multi-turn conversation with tool use

#### System Prompt Template

```
You are Nuva, an expert Destiny 2 AI companion embedded in DIM (Destiny Item Manager).
You have full access to the user's inventory via tools. You can move items, tag them,
and apply loadouts on their behalf — always with the user's approval for batch actions.

Current session context:
- Characters: {character_summary}
- Vault: {vault_item_count} items
- Power levels: {power_summary}
- Weapon research files available for: {available_weapon_recs}

When referencing specific inventory items in your response, use this exact syntax:
<item id="{instance_id}" />
This will render as an interactive card the user can act on immediately.

Be direct and opinionated. If you recommend keeping or junking something, say why
in one sentence. Prefer concrete recommendations over hedge-everything answers.
```

#### Tool Definitions

```typescript
const NUVA_TOOLS: Tool[] = [
  {
    name: 'get_items',
    description: "Search and filter the user's inventory. Returns structured item data. Call this before reasoning about specific items.",
    input_schema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'DIM search syntax (e.g. "is:exotic element:arc") or natural description ("arc exotic weapons")'
        },
        limit: { type: 'number', description: 'Max items to return, default 20, max 100' },
        include_perks: { type: 'boolean', description: 'Include full socket/perk data. Required for roll analysis.' }
      },
      required: ['query']
    }
  },
  {
    name: 'move_item',
    description: 'Move a single item to a character or the vault. Use item_id from get_items results.',
    input_schema: {
      type: 'object',
      properties: {
        item_id: { type: 'string', description: 'Item instance ID' },
        destination: { type: 'string', description: 'Character ID or "vault"' },
        equip: { type: 'boolean', description: 'Equip after moving (default false)' }
      },
      required: ['item_id', 'destination']
    }
  },
  {
    name: 'tag_items',
    description: 'Apply a tag to one or more items. Use for bulk tagging recommendations.',
    input_schema: {
      type: 'object',
      properties: {
        item_ids: { type: 'array', items: { type: 'string' } },
        tag: { type: 'string', enum: ['favorite', 'keep', 'junk', 'infuse', 'archive', 'clear'] }
      },
      required: ['item_ids', 'tag']
    }
  },
  {
    name: 'get_loadouts',
    description: "Retrieve the user's saved DIM loadouts.",
    input_schema: { type: 'object', properties: {} }
  },
  {
    name: 'apply_loadout',
    description: 'Equip a saved loadout on a character.',
    input_schema: {
      type: 'object',
      properties: {
        loadout_id: { type: 'string' },
        character_id: { type: 'string' }
      },
      required: ['loadout_id', 'character_id']
    }
  },
  {
    name: 'search_research',
    description: 'Look up god roll guidance for a specific weapon from curated recommendation files.',
    input_schema: {
      type: 'object',
      properties: {
        weapon_name: { type: 'string' }
      },
      required: ['weapon_name']
    }
  }
];
```

---

### Context Building (`nuva-context.ts`)

The orchestrator builds a lightweight context snapshot from Redux before every API call. The **full item list is not injected into the prompt** — Claude uses `get_items` to query it, keeping token usage reasonable.

```typescript
interface NuvaContext {
  characters: {
    id: string;
    class: 'Hunter' | 'Warlock' | 'Titan';
    light: number;
    equippedWeaponNames: string[];    // just names, for quick reference
  }[];
  vaultItemCount: number;
  recentItems: string[];             // names of newly acquired items
  savedLoadoutNames: string[];
  availableWeaponRecs: string[];     // weapon names with .md files loaded
}
```

**Data sources (all existing DIM selectors):**
- `sortedStoresSelector` → character list
- `allItemsSelector` → passed to `get_items` tool executor
- `loadoutsSelector` → loadout list
- `storesLoadedSelector` → guard against calling before data is ready

---

### Tool Executor Implementations (`nuva-tools.ts`)

#### `get_items` executor
```typescript
async function executeGetItems(
  { query, limit = 20, include_perks = false }: GetItemsInput,
  store: RootState
): Promise<ItemSummary[]> {
  const allItems = allItemsSelector(store);
  const searchConfig = searchConfigSelector(store);

  // Translate natural language to DIM filter syntax via simple heuristics,
  // or pass directly if it looks like DIM syntax already
  const filterQuery = naturalLanguageToDimFilter(query);
  const filterFn = makeSearchFilterFactory(searchConfig)(filterQuery);

  return allItems
    .filter(filterFn)
    .slice(0, limit)
    .map(item => serializeItem(item, include_perks));
}
```

#### `move_item` executor
```typescript
async function executeMoveItem(
  { item_id, destination, equip = false }: MoveItemInput,
  dispatch: ThunkDispatch,
  store: RootState
): Promise<{ success: boolean; message: string }> {
  const allItems = allItemsSelector(store);
  const item = allItems.find(i => i.id === item_id);
  const stores = sortedStoresSelector(store);
  const targetStore = destination === 'vault'
    ? stores.find(s => s.isVault)
    : stores.find(s => s.id === destination);

  if (!item || !targetStore) {
    return { success: false, message: 'Item or destination not found' };
  }

  await dispatch(moveItemTo(item, targetStore, equip));
  return { success: true, message: `Moved ${item.name} to ${targetStore.name}` };
}
```

---

### Item Reference Protocol

Claude embeds item references inline in its text response:

```
The best roll you have is <item id="6917530176891703304" /> — it has Overflow + 
Detonator Beam available with a Stability T4 masterwork, which is the highest-value 
Keraunios in your vault.
```

The response renderer (`NuvaChat.tsx`) parses these during streaming using a regex replace, substituting live `NuvaItemCard` components populated from Redux state by instance ID. Items not found in the current inventory (transferred away, dismantled) render as a tombstone card.

---

### Action Confirmation

For batch operations involving 3+ items or irreversible tags, Nuva pauses and confirms:

```
Nuva: I found 67 items currently tagged as junk across your vault and characters.
      Want me to move them all to the vault now so they're ready to dismantle?
      
      [Yes, move all 67 →]  [Show me the list first]  [Cancel]
```

Single-item moves execute without confirmation (same as DIM's native behavior). Tagging any number of items also executes without confirmation since tags are reversible.

---

## File Structure

```
src/app/nuva/
├── NuvaButton.tsx              # Header entry point button
├── NuvaPanel.tsx               # Panel shell + drawer animation
├── NuvaChat.tsx                # Message thread + item tag parser + renderer
├── NuvaInput.tsx               # Omnibox textarea + submit
├── NuvaItemCard.tsx            # Item card: icon, stats, action buttons
├── NuvaItemCardActions.tsx     # Move picker + tag dropdown
├── NuvaSuggestedPrompts.tsx    # Empty state prompt tiles
├── nuva-orchestrator.ts        # Claude API call, streaming, tool loop
├── nuva-tools.ts               # Tool definitions + executor functions
├── nuva-context.ts             # Inventory context snapshot builder
├── nuva-research.ts            # weapon-recs .md file loader + search
├── nuva-reducer.ts             # Redux slice (messages, state, streaming)
├── nuva-selectors.ts           # Nuva-specific Redux selectors
├── nuva-actions.ts             # Redux actions (open, close, clear, send)
└── NuvaPanel.m.scss            # Styles (follows DIM's SCSS module pattern)
```

---

## Redux State Shape

```typescript
// nuva-reducer.ts
interface NuvaState {
  isOpen: boolean;
  messages: NuvaMessage[];
  isStreaming: boolean;
  pendingConfirmation: NuvaConfirmation | null;
  error: string | null;
}

interface NuvaMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;                      // raw text including <item id="..." /> tags
  referencedItemIds: string[];       // extracted instance IDs for quick lookup
  timestamp: number;
  toolCalls?: NuvaToolCallRecord[];  // for transparency disclosure
}

interface NuvaToolCallRecord {
  name: string;
  input: Record<string, unknown>;
  resultSummary: string;             // e.g. "Returned 12 items"
  durationMs: number;
}

interface NuvaConfirmation {
  message: string;
  affectedItemIds: string[];
  onConfirm: string;                 // serializable action identifier
}
```

---

## Settings Integration

**Add to `src/app/settings/initial-settings.ts`:**
```typescript
export interface Settings extends DimApiSettings {
  nuvaApiKey?: string;               // Claude API key (synced via DIM API, masked)
  nuvaModel?: string;                // default: 'claude-opus-4-6'
  nuvaAutoContext?: boolean;         // auto-attach inventory context (default: true)
  nuvaResearchEnabled?: boolean;     // load weapon-recs .md files (default: true)
}
```

**Settings UI section (add to existing DIM Settings page):**
- API key input (password field, stored via DIM API for cross-device sync)
- Model picker dropdown
- Toggle: "Auto-attach inventory context"
- Toggle: "Load local weapon research files"
- "Clear Nuva conversation history" button

---

## Implementation Phases

### Phase 1 — Shell + Basic Chat ✦ START HERE
**Goal:** Nuva button opens a panel, messages stream in.

- [ ] Add `NuvaButton` to `Header.tsx`
- [ ] Build `NuvaPanel` shell with open/close drawer animation (Framer Motion, matches existing header patterns)
- [ ] Build `NuvaInput` omnibox textarea
- [ ] Create `nuva-reducer.ts` + wire into root Redux store
- [ ] Implement `nuva-orchestrator.ts` — single-turn streaming call to Claude (no tools yet)
- [ ] Add `nuvaApiKey` to Settings with masked input field
- [ ] Basic message rendering (markdown text only, no item cards)

**Done when:** You can open Nuva, type "What's a good arc fusion rifle?", and get a streamed text response.

---

### Phase 2 — Inventory Context + `get_items` Tool
**Goal:** Claude can see and query your inventory.

- [ ] Implement `nuva-context.ts` — build character/vault summary from `sortedStoresSelector`, `allItemsSelector`
- [ ] Implement `get_items` tool executor using `makeSearchFilterFactory` + `allItemsSelector`
- [ ] Serialize `DimItem` → lightweight `ItemSummary` (name, id, hash, type, element, power, owner, tag, perk names)
- [ ] Wire tools into `nuva-orchestrator.ts` streaming loop (handle `tool_use` → call executor → `tool_result`)
- [ ] Implement `<item id="..." />` tag parsing regex in `NuvaChat.tsx`
- [ ] Build `NuvaItemCard` component — icon, name, type, element, power, location (no action buttons yet)
  - Reuse `ItemIcon` from `src/app/inventory/ItemIcon.tsx`

**Done when:** "Show me my exotic arc weapons" returns a list of your exotics as rendered cards.

---

### Phase 3 — Item Actions
**Goal:** Cards have working move + tag buttons.

- [ ] Implement `move_item` tool executor calling `moveItemTo()` from `src/app/inventory/move-item.ts`
- [ ] Implement `tag_items` tool executor calling `setItemTagsBulk()` from `src/app/inventory/actions.ts`
- [ ] Build `NuvaItemCardActions` — "Send to [Character]" character picker popover + tag dropdown
- [ ] Confirmation dialog component for batch operations (3+ items)
- [ ] Optimistic UI: update item location label immediately on move dispatch

**Done when:** "Move my Outbreak to my Hunter" actually moves it. "Tag all junk Keraunios" applies the tags.

---

### Phase 4 — Weapon Research Integration
**Goal:** Nuva draws on `mystuff/weapon-recs/*.md` for roll-specific advice.

- [ ] Implement `nuva-research.ts` — loads `.md` files from `mystuff/weapon-recs/` at startup, indexes by weapon name
- [ ] Add `search_research` tool executor that returns the relevant `.md` section
- [ ] Tell Claude which weapons have research files in the system prompt
- [ ] Graceful fallback for unreviewed weapons (Claude uses training data, notes "no local research available")

**Done when:** "Which Keraunios should I keep?" returns our exact god roll analysis with cards for the specific favorite rolls.

---

### Phase 5 — Loadouts
**Goal:** Nuva can recommend and apply loadouts.

- [ ] Implement `get_loadouts` tool using `loadoutsSelector` from `src/app/loadout/selectors.ts`
- [ ] Implement `apply_loadout` tool using DIM's existing loadout apply thunk
- [ ] Build loadout card component (list of weapon/armor thumbnails with an Apply button)
- [ ] "Assemble loadout" flow: Claude picks items from inventory + user saves it as a new DIM loadout

**Done when:** "Equip my raid loadout on Titan" does it. "Build me a solar build" returns a card with Save as Loadout.

---

### Phase 6 — Polish
- [ ] Persistent conversation across DIM page navigation (store in Redux, not local component state)
- [ ] Tool call transparency disclosure — collapsible "Nuva checked your inventory" detail rows
- [ ] `Cmd+K` / `Cmd+Shift+N` keyboard shortcut to open/focus Nuva
- [ ] Mobile: full-screen overlay with sticky bottom-sheet input
- [ ] Rate limit and error handling: backoff display, partial response preservation on error
- [ ] Welcome message on first open: brief feature overview + first suggested action

---

## API Cost Estimate

Using `claude-opus-4-6`:

| Component | Approx Tokens | Cost @ $15/M |
|-----------|--------------|--------------|
| System prompt + context snapshot | ~2,000 | ~$0.03 |
| User message | ~50 | <$0.001 |
| `get_items` tool result (20 items, with perks) | ~3,000 | ~$0.045 |
| Claude response with 5 item cards | ~1,500 | ~$0.023 |
| **Full turn total** | **~6,550** | **~$0.10** |

~$1 per 10-turn session. Covered entirely by a Claude Max subscription.

---

## Open Questions

1. **API key storage:** DIM API sync (cross-device, recommended) vs. env var in a personal build.
2. **Research files in production:** Bundle `mystuff/weapon-recs/*.md` into the build, or keep as runtime file loads (fine for local dev).
3. **Web search tool:** A `search_web` tool using Brave Search or Serper API ($5/month) would let Nuva answer questions about unreviewed weapons and current meta. Low cost, high value — likely worth adding in Phase 6.
4. **Confirmation UX for batch moves:** Could reuse DIM's existing multi-select item list instead of building a custom confirmation component.
5. **Panel width:** Fixed 420px vs. 33% viewport. Resizable with a drag handle?

---

## Non-Goals (This Version)

- Not a replacement for DIM's existing search bar — additive only
- No PvP stat tracking, triumph completion, or quest management
- No voice input
- Not publishing upstream to the main DIM repo — this is a personal fork enhancement
