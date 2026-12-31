import { ArrowUpRight } from 'lucide-react';
import type {
  ArchetypeId,
  ArchetypeMeta,
  SessionCategory,
} from '../../types/workout';
import { ArchetypeBadge } from '../common/ArchetypeBadge';
import { HrZoneBadge } from '../common/HrZoneBadge';
import styles from './PlanView.module.css';

export interface WeeklySplitStripProps {
  readonly archetypes: Readonly<Record<ArchetypeId, ArchetypeMeta>>;
  readonly categoryFilter: SessionCategory | 'all';
  readonly selectedArchetypeId: ArchetypeId | null;
  readonly onCategoryChange: (category: SessionCategory | 'all') => void;
  readonly onSelectArchetype: (archetypeId: ArchetypeId | null) => void;
  readonly onRemixArchetype: (archetypeId: ArchetypeId) => void;
}

const ARCHETYPE_ORDER: readonly ArchetypeId[] = [
  'lower-drive',
  'steady-pulse',
  'single-side-strong',
  'climb-surge',
  'engine-core',
  'stride-spark',
  'reset-flow',
];

const CATEGORY_CHIPS: readonly {
  readonly id: SessionCategory | 'all';
  readonly label: string;
}[] = [
  { id: 'all', label: 'All (7)' },
  { id: 'strength', label: 'Strength (2)' },
  { id: 'cardio', label: 'Cardio (2)' },
  { id: 'hybrid', label: 'Hybrid (2)' },
  { id: 'recovery', label: 'Recovery (1)' },
];

export function WeeklySplitStrip({
  archetypes,
  categoryFilter,
  selectedArchetypeId,
  onCategoryChange,
  onSelectArchetype,
  onRemixArchetype,
}: WeeklySplitStripProps) {
  const ordered = ARCHETYPE_ORDER.map((id) => archetypes[id]).filter(
    (item): item is ArchetypeMeta => Boolean(item),
  );

  const inspected = selectedArchetypeId ? archetypes[selectedArchetypeId] : undefined;

  return (
    <div className={styles.splitWrap}>
      <div className={styles.filterRow} role="group" aria-label="Filter calendar by focus category">
        {CATEGORY_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            className={styles.filterChip}
            data-category={chip.id}
            aria-pressed={categoryFilter === chip.id && selectedArchetypeId === null}
            onClick={() => {
              onSelectArchetype(null);
              onCategoryChange(chip.id);
            }}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <ul className={styles.splitGrid} role="list">
        {ordered.map((arch) => {
          const isSelected = selectedArchetypeId === arch.id;
          const isDimmed =
            (categoryFilter !== 'all' && arch.category !== categoryFilter) ||
            (selectedArchetypeId !== null && !isSelected);

          return (
            <li key={arch.id} className={styles.splitCell}>
              <button
                type="button"
                className={styles.splitCard}
                data-category={arch.category}
                data-selected={isSelected ? 'true' : 'false'}
                data-dimmed={isDimmed ? 'true' : 'false'}
                aria-pressed={isSelected}
                aria-label={`${arch.defaultDayOfWeek}: ${arch.name}, ${arch.category}, zone ${arch.primaryHrZone}`}
                onClick={() => onSelectArchetype(isSelected ? null : arch.id)}
              >
                <span className={styles.splitCardTop}>
                  <span className={styles.splitDay}>{arch.defaultDayOfWeek}</span>
                  <HrZoneBadge
                    zone={arch.primaryHrZone}
                    maxZone={arch.secondaryHrZone}
                    compact
                  />
                </span>
                <span className={styles.splitName}>{arch.name}</span>
                <span className={styles.splitCat} data-category={arch.category}>
                  {arch.category}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {inspected ? (
        <div className={styles.inspectDrawer} role="region" aria-label={`${inspected.name} details`}>
          <div className={styles.inspectCopy}>
            <div className={styles.inspectBadges}>
              <ArchetypeBadge name={inspected.name} category={inspected.category} />
              <HrZoneBadge
                zone={inspected.primaryHrZone}
                maxZone={inspected.secondaryHrZone}
                showLabel
              />
              <span className={styles.inspectDayTag}>
                Usually {inspected.defaultDayOfWeek}
              </span>
            </div>
            <p className={styles.inspectSummary}>{inspected.focusSummary}</p>
            <p className={styles.inspectSub}>{inspected.subtitle}</p>
          </div>
          <div className={styles.inspectActions}>
            <button
              type="button"
              className={styles.remixJumpBtn}
              onClick={() => onRemixArchetype(inspected.id)}
            >
              <span>Remix {inspected.name}</span>
              <ArrowUpRight size={16} strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={styles.dismissInspectBtn}
              onClick={() => onSelectArchetype(null)}
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
