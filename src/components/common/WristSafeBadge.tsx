import { ShieldCheck } from 'lucide-react';
import type { WristSafeBadgeProps } from '../../types/store';
import styles from './common.module.css';

export function WristSafeBadge({ compact = false, label }: WristSafeBadgeProps) {
  const text = label ?? (compact ? '0% R-Wrist' : '0% Right Wrist Load');
  return (
    <span
      className={`${styles.badge} ${styles.wristSafeBadge} ${compact ? styles.badgeCompact : ''}`}
    >
      <ShieldCheck size={compact ? 13 : 14} strokeWidth={2} className={styles.badgeIcon} aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
