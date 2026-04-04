import { allItemsSelector } from 'app/inventory/selectors';
import { filterFactorySelector } from 'app/search/items/item-search-filter';
import { RootState } from 'app/store/types';

// ---------------------------------------------------------------------------
// Tool definitions (sent to the Claude API)
// ---------------------------------------------------------------------------

export const NUVA_TOOL_DEFS = [
  {
    name: 'get_items',
    description: `Search the player's Destiny 2 inventory using a DIM filter query string.
Returns a list of matching items with id, name, type, element, power, rarity, equipped status, and location.

Example queries:
- is:weapon is:exotic                   – all exotic weapons
- name:"The Beacon"                     – items named The Beacon
- is:weapon perk:"One-Two Punch"        – weapons with that perk
- is:armor class:hunter is:exotic       – exotic Hunter armor
- is:inleftchar                         – items on the active character
- is:vault is:weapon                    – weapons in vault
- tag:keep                              – tagged as keep
- is:weapon -tag:junk -tag:archive      – weapons not tagged junk/archive`,
    input_schema: {
      type: 'object' as const,
      properties: {
        query: {
          type: 'string',
          description: 'DIM filter query string',
        },
        limit: {
          type: 'number',
          description: 'Max items to return (default 25, max 50)',
        },
      },
      required: ['query'],
    },
  },
] as const;

// ---------------------------------------------------------------------------
// Lightweight item summary returned to Claude
// ---------------------------------------------------------------------------

interface ItemSummary {
  id: string;
  hash: number;
  name: string;
  type: string;
  element?: string;
  power: number;
  rarity: string;
  isExotic: boolean;
  equipped: boolean;
  location: string;
  masterwork: boolean;
  crafted: boolean | string;
}

function serializeItem(item: ReturnType<typeof allItemsSelector>[number], storeNames: Record<string, string>): ItemSummary {
  return {
    id: item.id,
    hash: item.hash,
    name: item.name,
    type: item.typeName,
    element: item.element?.displayProperties?.name,
    power: item.power,
    rarity: item.rarity,
    isExotic: item.isExotic,
    equipped: item.equipped,
    location: storeNames[item.owner] ?? item.owner,
    masterwork: item.masterwork,
    crafted: item.crafted !== false,
  };
}

// ---------------------------------------------------------------------------
// Tool executor — called by the orchestrator when Claude uses a tool
// ---------------------------------------------------------------------------

export function executeNuvaTool(
  name: string,
  input: unknown,
  getState: () => RootState,
): string {
  if (name === 'get_items') {
    const { query, limit = 25 } = input as { query: string; limit?: number };
    const state = getState();

    // Build store name lookup
    const storeNames: Record<string, string> = {};
    for (const store of state.inventory.stores) {
      storeNames[store.id] = store.isVault ? 'Vault' : store.className;
    }

    let filterFn: (item: ReturnType<typeof allItemsSelector>[number]) => boolean;
    try {
      const filterFactory = filterFactorySelector(state);
      const rawFilter = filterFactory(query);
      filterFn = (item) => Boolean(rawFilter(item));
    } catch {
      return JSON.stringify({ error: 'Invalid DIM query', query });
    }

    const allItems = allItemsSelector(state);
    const matches = allItems.filter(filterFn);
    const capped = matches.slice(0, Math.min(limit, 50));

    return JSON.stringify({
      count: capped.length,
      totalMatches: matches.length,
      truncated: matches.length > capped.length,
      items: capped.map((i) => serializeItem(i, storeNames)),
    });
  }

  return JSON.stringify({ error: `Unknown tool: ${name}` });
}
