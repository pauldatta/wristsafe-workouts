import { Flame, Leaf, Zap } from 'lucide-react';
import type { IntensityLevel } from '../../types/workout';
import styles from './RemixView.module.css';

export interface IntensityPickerProps {
  readonly value: IntensityLevel;
  readonly onChange: (intensity: IntensityLevel) => void;
}

interface IntensityOption {
  readonly id: IntensityLevel;
  readonly label: string;
  readonly rpe: string;
  readonly summary: string;
  readonly pacing: string;
}

const INTENSITY_OPTIONS: readonly IntensityOption[] = [
  {
    id: 'gentle',
    label: 'Gentle',
    rpe: 'RPE 5 to 6',
    summary: 'Slightly shorter work, extra recovery, zero impact.',
    pacing: 'About 15% less work, 20% more rest. Caps Z4 to Z5 at Z3.',
  },
  {
    id: 'standard',
    label: 'Standard',
    rpe: 'RPE 7 to 8',
    summary: 'Balanced studio pacing for steady progress.',
    pacing: 'Baseline work and rest intervals across the target zones.',
  },
  {
    id: 'spicy',
    label: 'Spicy',
    rpe: 'RPE 8 to 9',
    summary: 'Denser work intervals and sharper top-end peaks.',
    pacing: 'Longer work, tighter rest. Still strictly 0% right-wrist load.',
  },
];

function renderIcon(id: IntensityLevel) {
  switch (id) {
    case 'gentle':
      return <Leaf size={17} strokeWidth={1.75} aria-hidden="true" />;
    case 'standard':
      return <Zap size={17} strokeWidth={1.75} aria-hidden="true" />;
    case 'spicy':
      return <Flame size={17} strokeWidth={1.75} aria-hidden="true" />;
  }
}

export function IntensityPicker({ value, onChange }: IntensityPickerProps) {
  return (
    <div className={styles.intensityWrap}>
      <div
        className={styles.intensityGrid}
        role="group"
        aria-label="Workout intensity preset"
      >
        {INTENSITY_OPTIONS.map((option) => {
          const isSelected = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              className={styles.intensityBtn}
              data-intensity={option.id}
              aria-pressed={isSelected}
              onClick={() => onChange(option.id)}
            >
              <span className={styles.intensityTop}>
                <span className={styles.intensityTitleRow}>
                  {renderIcon(option.id)}
                  <span className={styles.intensityLabel}>{option.label}</span>
                </span>
                <span className={styles.intensityRpe}>{option.rpe}</span>
              </span>
              <span className={styles.intensitySummary}>{option.summary}</span>
              <span className={styles.intensityPacing}>{option.pacing}</span>
            </button>
          );
        })}
      </div>
      <p className={styles.intensityFootnote}>
        Work plus rest stays constant per interval, so every preset remains locked at 45:00.
      </p>
    </div>
  );
}
