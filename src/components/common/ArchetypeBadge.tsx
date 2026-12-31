import type { ArchetypeBadgeProps } from '../../types/store';
import styles from './common.module.css';

export function ArchetypeBadge({ name, category }: ArchetypeBadgeProps) {
  return (
    <span className={`${styles.badge} ${styles.archetypeBadge}`} data-category={category}>
      <span className={styles.categoryDot} aria-hidden="true" />
      <span>{name}</span>
    </span>
  );
}
