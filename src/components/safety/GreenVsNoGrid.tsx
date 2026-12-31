import { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { GreenLightItem, HardNoItem } from '../../types/workout';
import styles from './SafetyView.module.css';

export interface GreenVsNoGridProps {
  readonly greenLightItems: readonly GreenLightItem[];
  readonly hardNoItems: readonly HardNoItem[];
}

export function GreenVsNoGrid({
  greenLightItems,
  hardNoItems,
}: GreenVsNoGridProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of greenLightItems) {
      if (item.category) set.add(item.category);
    }
    for (const item of hardNoItems) {
      if (item.category) set.add(item.category);
    }
    return ['All', ...Array.from(set)];
  }, [greenLightItems, hardNoItems]);

  const filteredGreen = useMemo(
    () =>
      selectedCategory === 'All'
        ? greenLightItems
        : greenLightItems.filter((item) => item.category === selectedCategory),
    [greenLightItems, selectedCategory],
  );

  const filteredHardNo = useMemo(
    () =>
      selectedCategory === 'All'
        ? hardNoItems
        : hardNoItems.filter((item) => item.category === selectedCategory),
    [hardNoItems, selectedCategory],
  );

  return (
    <div className={styles.matrixWrap}>
      {categories.length > 2 ? (
        <div
          className={styles.matrixFilterRow}
          role="group"
          aria-label="Filter movement comparison by category"
        >
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className={styles.matrixChip}
              aria-pressed={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>
      ) : null}

      <div className={styles.matrixColumns}>
        <div className={styles.matrixCol} data-tone="safe">
          <div className={styles.matrixColHead}>
            <span className={styles.matrixBadgeSafe} aria-hidden="true">
              <Check size={15} strokeWidth={2.5} />
            </span>
            <div>
              <h4 className={styles.matrixColTitle}>Green light</h4>
              <p className={styles.matrixColSub}>Designed to avoid right-wrist load while braced</p>
            </div>
          </div>

          {filteredGreen.length > 0 ? (
            <ul className={styles.matrixList} role="list">
              {filteredGreen.map((item) => (
                <li key={item.id} className={styles.matrixRow}>
                  <div className={styles.matrixItemTop}>
                    <span className={styles.matrixItemName}>{item.movement}</span>
                    <span className={styles.matrixCatTag}>{item.category}</span>
                  </div>
                  <p className={styles.matrixItemBody}>{item.whySafe}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.matrixEmpty}>No green-light entries in this category.</p>
          )}
        </div>

        <div className={styles.matrixCol} data-tone="danger">
          <div className={styles.matrixColHead}>
            <span className={styles.matrixBadgeDanger} aria-hidden="true">
              <X size={15} strokeWidth={2.5} />
            </span>
            <div>
              <h4 className={styles.matrixColTitle}>Hard no and hidden traps</h4>
              <p className={styles.matrixColSub}>Skip while braced, including reflex bracing</p>
            </div>
          </div>

          {filteredHardNo.length > 0 ? (
            <ul className={styles.matrixList} role="list">
              {filteredHardNo.map((item) => (
                <li key={item.id} className={styles.matrixRow}>
                  <div className={styles.matrixItemTop}>
                    <span className={styles.matrixItemName}>{item.movement}</span>
                    <span className={styles.matrixCatTag}>{item.category}</span>
                  </div>
                  <p className={styles.matrixItemBody}>{item.reason}</p>
                  <p className={styles.matrixSwap}>
                    <strong>Alternative:</strong> {item.safeReplacement}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.matrixEmpty}>No hard-no entries in this category.</p>
          )}
        </div>
      </div>
    </div>
  );
}
