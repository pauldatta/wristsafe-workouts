import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  Hand,
  ShieldCheck,
} from 'lucide-react';
import { useId, useState } from 'react';
import type {
  BlockExercise,
  EquipmentItemId,
  Exercise,
  HeartRateZone,
  IntensityLevel,
  RightArmState,
} from '../../types/workout';
import { formatCompactSeconds } from '../../utils/dateUtils';
import { HrZoneBadge } from '../common/HrZoneBadge';
import styles from './TodayView.module.css';

const RIGHT_ARM_LABELS: Readonly<Record<RightArmState, string>> = {
  'relaxed-neutral': 'Right wrist: relaxed & neutral',
  'unloaded-postural': 'Right arm: unloaded posture only',
  'hands-free': 'Right wrist: hands-free',
  'elevated-rest': 'Right wrist: elevated & resting',
};

export interface ExerciseCardProps {
  readonly blockExercise: BlockExercise;
  readonly exercise: Exercise;
  readonly blockHrZone: HeartRateZone;
  readonly intensity: IntensityLevel;
  readonly checked: boolean;
  readonly isAmberSwap: boolean;
  readonly isCustomSwap: boolean;
  readonly canSwap: boolean;
  readonly equipmentLabels: Readonly<Record<EquipmentItemId, string>>;
  readonly onToggleChecked: () => void;
  readonly onOpenSwap: () => void;
}

function buildPrescription(
  blockExercise: BlockExercise,
  exercise: Exercise,
  intensity: IntensityLevel,
): { readonly line: string; readonly note?: string; readonly hrZoneOverride?: HeartRateZone } {
  const override =
    intensity === 'standard' ? undefined : blockExercise.intensityOverrides?.[intensity];

  const sets = blockExercise.sets;
  const reps = override?.reps ?? blockExercise.reps;
  const workSec = override?.workSec ?? blockExercise.workSec;
  const restSec = override?.restSec ?? blockExercise.restSec;
  const tempo = blockExercise.tempo ?? exercise.tempo;

  const parts: string[] = [];
  if (sets !== undefined && reps) {
    parts.push(`${sets} × ${reps}`);
  } else if (workSec !== undefined && workSec > 0) {
    parts.push(
      restSec !== undefined && restSec > 0
        ? `${formatCompactSeconds(workSec)} work / ${formatCompactSeconds(restSec)} rest`
        : `${formatCompactSeconds(workSec)}`,
    );
  } else if (reps) {
    parts.push(reps);
  } else if (sets !== undefined) {
    parts.push(`${sets} sets`);
  }

  if (sets !== undefined && reps && restSec !== undefined && restSec > 0) {
    parts.push(`${formatCompactSeconds(restSec)} rest`);
  }
  if (tempo) {
    parts.push(`tempo ${tempo}`);
  }
  if (blockExercise.isPerSide) {
    parts.push('each side');
  } else if (exercise.loadingSide === 'left-only') {
    parts.push('left side');
  }

  const rpe = override?.rpeTarget ?? blockExercise.rpeTarget;
  if (rpe) {
    parts.push(`RPE ${rpe}`);
  }

  return {
    line: parts.join(' · '),
    note: override?.note ?? blockExercise.coachNote,
    hrZoneOverride: override?.hrZone,
  };
}

export function ExerciseCard({
  blockExercise,
  exercise,
  blockHrZone,
  intensity,
  checked,
  isAmberSwap,
  isCustomSwap,
  canSwap,
  equipmentLabels,
  onToggleChecked,
  onOpenSwap,
}: ExerciseCardProps) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();

  const { line, note, hrZoneOverride } = buildPrescription(blockExercise, exercise, intensity);
  const rawZone = hrZoneOverride ?? blockExercise.hrZone ?? blockHrZone;
  const displayZone: HeartRateZone =
    intensity === 'gentle' && !hrZoneOverride ? (Math.min(rawZone, 3) as HeartRateZone) : rawZone;

  const equipNames = exercise.equipment
    .filter((item) => item !== 'none')
    .map((item) => equipmentLabels[item] ?? item);
  const equipSummary = equipNames.length > 0 ? equipNames.slice(0, 2).join(' + ') : 'Bodyweight';

  return (
    <article className={styles.exerciseCard} data-checked={checked ? 'true' : 'false'}>
      <div className={styles.exerciseRow}>
        <button
          type="button"
          className={styles.checkBtn}
          aria-pressed={checked}
          aria-label={`Mark ${exercise.name} complete`}
          onClick={onToggleChecked}
        >
          <Check size={20} strokeWidth={2.75} aria-hidden="true" />
        </button>

        <div className={styles.exerciseMain}>
          <h3 className={styles.exerciseHeading}>
            <button
              type="button"
              className={styles.exerciseHeadingBtn}
              aria-expanded={expanded}
              aria-controls={panelId}
              onClick={() => setExpanded((prev) => !prev)}
            >
              <span>{exercise.name}</span>
            </button>
          </h3>

          {line ? <p className={styles.prescription}>{line}</p> : null}

          <div className={styles.tagRow}>
            <HrZoneBadge zone={displayZone} compact />
            <span className={styles.equipTag}>{equipSummary}</span>
            <span className={styles.rightArmTag}>
              <ShieldCheck size={12} strokeWidth={2.1} aria-hidden="true" />
              <span>{RIGHT_ARM_LABELS[exercise.rightArmState]}</span>
            </span>
            {isAmberSwap ? <span className={styles.amberSwapTag}>Amber swap</span> : null}
            {isCustomSwap ? <span className={styles.customSwapTag}>Custom swap</span> : null}
            {checked ? (
              <span className={styles.doneTag}>
                <Check size={11} strokeWidth={2.6} aria-hidden="true" />
                <span>Done</span>
              </span>
            ) : null}
          </div>

          <p className={styles.setupTip}>
            <Hand size={15} strokeWidth={2} className={styles.setupTipIcon} aria-hidden="true" />
            <span>
              <strong>Left-hand setup:</strong> {exercise.setupTip}
            </span>
          </p>

          <div className={styles.cardActions}>
            {canSwap ? (
              <button
                type="button"
                className={styles.cardActionBtn}
                aria-label={`Swap ${exercise.name}`}
                onClick={onOpenSwap}
              >
                <ArrowLeftRight size={15} strokeWidth={2} aria-hidden="true" />
                <span>Swap</span>
              </button>
            ) : null}

            <button
              type="button"
              className={styles.cardActionBtn}
              aria-expanded={expanded}
              aria-controls={panelId}
              aria-label={`Coaching cues for ${exercise.name}`}
              onClick={() => setExpanded((prev) => !prev)}
            >
              <span>Cues</span>
              <ChevronDown
                size={15}
                strokeWidth={2}
                className={expanded ? `${styles.chevron} ${styles.chevronOpen}` : styles.chevron}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>

      <div id={panelId} className={styles.detailsGrid} data-open={expanded ? 'true' : 'false'}>
        <div className={styles.detailsInner}>
          <div className={styles.detailsContent}>
            {note ? <p className="note">{note}</p> : null}

            {exercise.formCues.length > 0 ? (
              <div>
                <p className={styles.detailsLabel}>Coaching cues</p>
                <ul role="list" className={styles.cueList}>
                  {exercise.formCues.map((cue, index) => (
                    <li key={`${exercise.id}-cue-${index}`} className={styles.cueItem}>
                      {cue}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className={styles.safetyPair}>
              <div className={styles.safetyBoxSafe}>
                <span className={styles.safetyBoxHeading}>Why wrist-safe</span>
                <span>{exercise.whySafe}</span>
              </div>
              <div className={styles.safetyBoxWatch}>
                <span className={styles.safetyBoxHeading}>Watch out</span>
                <span>{exercise.watchOut}</span>
              </div>
            </div>

            {exercise.targetMuscles.length > 0 ? (
              <div>
                <p className={styles.detailsLabel}>Target muscles</p>
                <ul role="list" className={styles.muscleList}>
                  {exercise.targetMuscles.map((muscle) => (
                    <li key={muscle} className={styles.muscleChip}>
                      {muscle}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {exercise.crossEducationNote ? (
              <p className="note note-safe">{exercise.crossEducationNote}</p>
            ) : null}

            {exercise.optionalRunProgression ? (
              <p className={styles.optNote}>
                <strong>Optional progression (never required):</strong>{' '}
                {exercise.optionalRunProgression}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
