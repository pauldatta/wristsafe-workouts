import type { HrZoneBadgeProps } from '../../types/store';
import type { HeartRateZone } from '../../types/workout';
import styles from './common.module.css';

const ZONE_LABELS: Readonly<Record<HeartRateZone, string>> = {
  1: 'Recovery',
  2: 'Base',
  3: 'Tempo',
  4: 'Threshold',
  5: 'Peak',
};

const PIPS: readonly HeartRateZone[] = [1, 2, 3, 4, 5];

export function HrZoneBadge({
  zone,
  maxZone,
  compact = false,
  showLabel = false,
}: HrZoneBadgeProps) {
  const hasRange = maxZone !== undefined && maxZone > zone;
  const code = hasRange ? `Z${zone}-Z${maxZone}` : `Z${zone}`;
  const label = ZONE_LABELS[hasRange && maxZone ? maxZone : zone];
  const displayZone = hasRange && maxZone ? maxZone : zone;

  return (
    <span
      className={`${styles.badge} ${styles.hrZoneBadge} ${compact ? styles.badgeCompact : ''}`}
      data-zone={displayZone}
    >
      <svg viewBox="0 0 24 10" className={styles.hrPips} aria-hidden="true">
        {PIPS.map((level, index) => {
          const height = 2.5 + level * 1.4;
          const isActive = level <= displayZone;
          return (
            <rect
              key={level}
              x={index * 5}
              y={10 - height}
              width={3.6}
              height={height}
              rx={1}
              className={isActive ? styles.hrPipActive : styles.hrPipInactive}
            />
          );
        })}
      </svg>
      <span>{code}</span>
      {showLabel ? <span className={styles.hrZoneLabel}>{label}</span> : null}
    </span>
  );
}
