import { sortedStoresSelector } from 'app/inventory/selectors';
import { RootState } from 'app/store/types';

/**
 * Build a compact inventory context string to inject into the Nuva system prompt.
 * Keeps it tight so it doesn't balloon token cost on every turn.
 */
export function buildInventoryContext(state: RootState): string {
  const stores = sortedStoresSelector(state);
  if (stores.length === 0) return '';

  const lines: string[] = ['## Player Inventory'];

  for (const store of stores) {
    if (store.isVault) {
      const weapons = store.items.filter((i) => i.bucket.inWeapons).length;
      const armor = store.items.filter((i) => i.bucket.inArmor).length;
      const other = store.items.length - weapons - armor;
      lines.push(`\n**Vault**: ${store.items.length} total (${weapons} weapons, ${armor} armor, ${other} other)`);
    } else {
      const indicator = store.current ? ' ★ (active)' : '';
      lines.push(
        `\n**${store.className}** – ${store.genderRace}${indicator} – Power ${store.powerLevel}`,
      );

      const equipped = store.items.filter((i) => i.equipped);
      if (equipped.length > 0) {
        lines.push('Equipped:');
        for (const item of equipped) {
          const el = item.element?.displayProperties?.name;
          lines.push(
            `  - ${item.typeName}: ${item.name}${el ? ` [${el}]` : ''} (${item.power})${item.masterwork ? ' ✦' : ''}`,
          );
        }
      }
    }
  }

  return lines.join('\n');
}
