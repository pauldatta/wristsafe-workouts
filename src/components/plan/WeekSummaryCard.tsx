import { ArrowRight } from 'lucide-react';
import type { WeekPhase } from '../../types/workout';
import styles from './PlanView.module.css';

export interface WeekSummaryCardProps {
  readonly phase: WeekPhase;
  readonly completed: number;
  readonly restProtected: number;
  readonly total: number;
  readonly onOpenStart: () => void;
}

function formatShortJan(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) {
    return iso;
  }
  const day = Number.parseInt(parts[2], 10);
  if (Number.isNaN(day)) {
    return iso;
  }
  return `Jan ${day}`;
}

function formatRpe(value: string): string {
  const trimmed = value.trim();
  return /^rpe\b/i.test(trimmed) ? trimmed : `RPE ${trimmed}`;
}

export function WeekSummaryCard({
  phase,
  completed,
  restProtected,
  total,
  onOpenStart,
}: WeekSummaryCardProps) {
  const safeTotal = total > 0 ? total : 1;
  const doneRatio = Math.min(1, Math.max(0, completed / safeTotal));
  const restRatio = Math.min(1 - doneRatio, Math.max(0, restProtected / safeTotal));
  const doneW = Math.round(doneRatio * 2000) / 10;
  const restW = Math.round(restRatio * 2000) / 10;
  const dateRange = `${formatShortJan(phase.startDate)} to ${formatShortJan(phase.endDate)}`;
  const isComplete = completed >= safeTotal;

  return (
    <article className={`card ${styles.phaseCard}`} data-complete={isComplete ? 'true' : 'false'}>
      <div className={styles.phaseCardTop}>
        <span className={styles.phaseChip}>{phase.shortLabel}</span>
        <span className={styles.phaseDates}>{dateRange}</span>
      </div>

      <h3 className={styles.phaseTitle}>{phase.title}</h3>
      <p className={styles.phaseTheme}>{phase.theme}</p>
      <p className={styles.phaseNote}>{phase.progressionNote}</p>

      <div className={styles.phaseMetaRow}>
        <span className={styles.phaseRpePill}>{formatRpe(phase.targetRpe)}</span>
        <span className={styles.phaseCount}>
          <span className="tabular">
            {completed}/{safeTotal}
          </span>{' '}
          done
          {restProtected > 0 ? ` · ${restProtected} rest` : ''}
        </span>
      </div>

      <div className={styles.phaseBarWrap}>
        <progress
          className="visually-hidden"
          value={completed}
          max={safeTotal}
          aria-label={`${phase.title}: ${completed} of ${safeTotal} days completed`}
        />
        <svg
          className={styles.phaseSvg}
          viewBox="0 0 200 8"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <rect className={styles.phaseBarTrack} x={0} y={0} width={200} height={8} rx={4} />
          {doneW > 0 ? (
            <rect className={styles.phaseBarDone} x={0} y={0} width={doneW} height={8} rx={4} />
          ) : null}
          {restW > 0 ? (
            <rect
              className={styles.phaseBarRest}
              x={doneW}
              y={0}
              width={restW}
              height={8}
              rx={doneW > 0 ? 1.5 : 4}
            />
          ) : null}
        </svg>
      </div>

      <button
        type="button"
        className={styles.phaseOpenBtn}
        onClick={onOpenStart}
      >
        <span>Open {formatShortJan(phase.startDate)}</span>
        <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
      </button>
    </article>
  );
}
