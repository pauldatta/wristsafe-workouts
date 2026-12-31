import type { TimerStepPhase } from '../../types/workout';
import { formatClock } from '../../utils/dateUtils';
import styles from './TimerOverlay.module.css';

export type PhaseTone = 'work' | 'rest' | 'prep';

export function getPhaseTone(phase: TimerStepPhase): PhaseTone {
  if (phase === 'work' || phase === 'steady') {
    return 'work';
  }
  if (phase === 'rest') {
    return 'rest';
  }
  return 'prep';
}

export interface ProgressRingProps {
  readonly remainingSec: number;
  readonly durationSec: number;
  readonly phase: TimerStepPhase;
  readonly round?: number;
  readonly totalRounds?: number;
}

const RADIUS = 104;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ProgressRing({
  remainingSec,
  durationSec,
  phase,
  round,
  totalRounds,
}: ProgressRingProps) {
  const safeDuration = Math.max(1, durationSec);
  const clampedRemaining = Math.min(safeDuration, Math.max(0, remainingSec));
  const elapsedSec = safeDuration - clampedRemaining;
  const fractionRemaining = clampedRemaining / safeDuration;
  const dashOffset = CIRCUMFERENCE * (1 - fractionRemaining);
  const tone = getPhaseTone(phase);

  const subText =
    round !== undefined && totalRounds !== undefined && totalRounds > 1
      ? `Round ${round} / ${totalRounds}`
      : `of ${formatClock(safeDuration)}`;

  return (
    <div className={styles.ringWrap}>
      <progress
        className="visually-hidden"
        value={elapsedSec}
        max={safeDuration}
        aria-label="Current interval progress"
      />
      <svg viewBox="0 0 240 240" className={styles.ringSvg} aria-hidden="true">
        <circle cx="120" cy="120" r="115" className={styles.ringOuterHairline} />
        <circle cx="120" cy="120" r={RADIUS} className={styles.ringTrack} />
        <circle
          cx="120"
          cy="120"
          r={RADIUS}
          className={styles.ringProgress}
          data-phase-tone={tone}
          strokeDasharray={CIRCUMFERENCE.toFixed(2)}
          strokeDashoffset={dashOffset.toFixed(2)}
        />
      </svg>
      <div className={styles.ringCenter}>
        <span className={styles.ringTime}>{formatClock(clampedRemaining)}</span>
        <span className={styles.ringSub}>{subText}</span>
      </div>
    </div>
  );
}
