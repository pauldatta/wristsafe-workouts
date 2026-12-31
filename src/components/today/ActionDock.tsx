import { Play, SlidersHorizontal } from 'lucide-react';
import type { ActiveTimerSnapshot } from '../../types/store';
import type { EquipmentProfileMeta } from '../../types/workout';
import { formatClock } from '../../utils/dateUtils';
import styles from './TodayView.module.css';

export interface ActionDockProps {
  readonly activeDate: string;
  readonly currentProfile: EquipmentProfileMeta;
  readonly timerSnapshot: ActiveTimerSnapshot;
  readonly onStartTimer: () => void;
  readonly onCycleEquipment: () => void;
}

export function ActionDock({
  activeDate,
  currentProfile,
  timerSnapshot,
  onStartTimer,
  onCycleEquipment,
}: ActionDockProps) {
  const isResumable =
    !timerSnapshot.isOpen &&
    (timerSnapshot.status === 'running' || timerSnapshot.status === 'paused') &&
    timerSnapshot.date === activeDate;

  const ctaLabel = isResumable
    ? `Resume · ${formatClock(timerSnapshot.stepRemainingSec)}`
    : 'Start 45-Min Timer';

  return (
    <div className={styles.actionDock}>
      <div className={styles.actionDockInner}>
        <button type="button" className={styles.dockStartBtn} onClick={onStartTimer}>
          <Play size={18} strokeWidth={2.2} aria-hidden="true" />
          <span className="tabular">{ctaLabel}</span>
        </button>

        <button
          type="button"
          className={styles.dockEquipBtn}
          aria-label={`Equipment setup: ${currentProfile.label}. Tap to switch`}
          onClick={onCycleEquipment}
        >
          <SlidersHorizontal size={15} strokeWidth={2} aria-hidden="true" />
          <span>{currentProfile.shortLabel}</span>
        </button>
      </div>
    </div>
  );
}
