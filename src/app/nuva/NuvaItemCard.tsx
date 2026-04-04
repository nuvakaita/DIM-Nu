import { allItemsSelector } from 'app/inventory/selectors';
import ItemIcon from 'app/inventory/ItemIcon';
import { RootState } from 'app/store/types';
import { createSelector } from 'reselect';
import { useSelector } from 'react-redux';
import * as styles from './NuvaPanel.m.scss';

const itemsByIdSelector = createSelector(allItemsSelector, (items) => {
  const map = new Map<string, (typeof items)[number]>();
  for (const item of items) {
    map.set(item.id, item);
  }
  return map;
});

export default function NuvaItemCard({ itemId }: { itemId: string }) {
  const itemsById = useSelector((state: RootState) => itemsByIdSelector(state));
  const item = itemsById.get(itemId);

  if (!item) {
    return <code className={styles.itemCardMissing}>[item {itemId}]</code>;
  }

  const element = item.element?.displayProperties?.name;

  return (
    <span className={styles.itemCard}>
      <ItemIcon item={item} className={styles.itemCardIcon} />
      <span className={styles.itemCardInfo}>
        <span className={styles.itemCardName}>{item.name}</span>
        <span className={styles.itemCardMeta}>
          {item.typeName}
          {item.power > 0 && ` · ${item.power}`}
          {element && ` · ${element}`}
          {item.equipped && ' · equipped'}
        </span>
      </span>
    </span>
  );
}
