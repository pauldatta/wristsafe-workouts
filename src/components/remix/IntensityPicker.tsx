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
  readonly explanation: string;
}

const INTENSITY_OPTIONS: readonly IntensityOption[] = [
  {
    id: 'gentle',
    label: 'Gentle',
    rpe: 'RPE 5–6',
    explanation:
      'Shorter work, longer rest (~15% less work, 20% more rest). Caps Z4–Z5 at Z3 while staying 45:00.',
  },
  {
    id: 'standard',
    label: 'Standard',
    rpe: 'RPE 7–8',
    explanation:
      'Balanced work and rest intervals across each block’s target heart-rate zones. Total 45:00.',
  },
  {
    id: 'spicy',
    label: 'Spicy',
    rpe: 'RPE 8–9',
    explanation:
      'Denser work intervals and tighter rest for sharper peaks. Designed to keep the right wrist unloaded.',
  },
];

export function IntensityPicker({ value, onChange }: IntensityPickerProps) {
  const selected =
    INTENSITY_OPTIONS.find((option) => option.id === value) ?? INTENSITY_OPTIONS[1];

  return (
    <div className={styles.intensityWrap}>
      <div
        className={styles.segmented}
        role="group"
        aria-label="Workout effort preset"
      >
        {INTENSITY_OPTIONS.map((option) => {
          const isSelected = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              className={styles.segmentBtn}
              data-intensity={option.id}
              aria-pressed={isSelected}
              onClick={() => onChange(option.id)}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <p className={styles.controlNote}>
        <span className={styles.controlNoteMono}>{selected.rpe}</span>
        <span> · {selected.explanation}</span>
      </p>
    </div>
  );
}
