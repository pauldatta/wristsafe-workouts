import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  Hand,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import type { MouseEvent } from 'react';
import type {
  BlockExercise,
  EquipmentItemId,
  Exercise,
  HeartRateZone,
  IntensityLevel,
  RightArmState,
} from '../../types/workout';
import { getExerciseDemo } from '../../data/exerciseDemos';
import { formatCompactSeconds } from '../../utils/dateUtils';
import { ExerciseDemo } from '../common/ExerciseDemo';
import { HrZoneBadge } from '../common/HrZoneBadge';
import styles from './TodayView.module.css';

const RIGHT_ARM_LABELS: Readonly<Record<RightArmState, string>> = {
  'relaxed-neutral': 'Guard on · relaxed neutral',
  'unloaded-postural': 'Guard on · unloaded posture',
  'hands-free': 'Guard on · hands-free',
  'elevated-rest': 'Guard on · elevated rest',
};

export interface ExerciseCardProps {
  readonly blockExercise: BlockExercise;
  readonly exercise: Exercise;
  readonly blockHrZone: HeartRateZone;
  readonly intensity: IntensityLevel;
  readonly checked: boolean;
  readonly expanded: boolean;
  readonly timerOpen: boolean;
  readonly isAmberSwap: boolean;
  readonly isCustomSwap: boolean;
  readonly canSwap: boolean;
  readonly equipmentLabels: Readonly<Record<EquipmentItemId, string>>;
  readonly onToggleChecked: () => void;
  readonly onToggleExpanded: () => void;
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
  const showSplitPerSide =
    Boolean(blockExercise.isPerSide) &&
    workSec !== undefined &&
    workSec >= 2 &&
    exercise.category !== 'upper-left';
  const sideUnit = exercise.loadingSide === 'lower-unilateral' ? 'per leg' : 'per side';

  if (sets !== undefined && reps) {
    parts.push(`${sets} × ${reps}`);
  } else if (workSec !== undefined && workSec > 0) {
    if (showSplitPerSide) {
      const perSideSec = Math.floor(workSec / 2);
      parts.push(`${formatCompactSeconds(perSideSec)} ${sideUnit}`);
      if (restSec !== undefined && restSec > 0) {
        parts.push(`${formatCompactSeconds(restSec)} rest`);
      }
    } else {
      parts.push(
        restSec !== undefined && restSec > 0
          ? `${formatCompactSeconds(workSec)} work / ${formatCompactSeconds(restSec)} rest`
          : `${formatCompactSeconds(workSec)}`,
      );
    }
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
  if (blockExercise.isPerSide && !showSplitPerSide) {
    parts.push(sideUnit);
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
  expanded,
  timerOpen,
  isAmberSwap,
  isCustomSwap,
  canSwap,
  equipmentLabels,
  onToggleChecked,
  onToggleExpanded,
  onOpenSwap,
}: ExerciseCardProps) {
  const panelId = useId();
  const cardRef = useRef<HTMLElement | null>(null);
  const wasExpandedRef = useRef<boolean>(expanded);
  const hasDemoMedia = Boolean(getExerciseDemo(exercise.id));

  // Keep the expanded card heading visible below the sticky header (and above the mobile dock)
  // after expanding or collapsing a taller row above it; honor prefers-reduced-motion.
  useEffect(() => {
    const wasExpanded = wasExpandedRef.current;
    wasExpandedRef.current = expanded;
    if (wasExpanded || !expanded || typeof window === 'undefined') {
      return;
    }

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const rafId = window.requestAnimationFrame(() => {
      const el = cardRef.current;
      if (!el || typeof el.scrollIntoView !== 'function') {
        return;
      }
      const isDesktop = window.innerWidth >= 900;
      const topClearance = isDesktop ? 80 : 64;
      const bottomClearance = isDesktop ? 24 : 144;
      const rect = el.getBoundingClientRect();
      const viewportHeight = window.innerHeight || 0;
      const clippedTop = rect.top < topClearance;
      const clippedBottom = viewportHeight > 0 && rect.bottom > viewportHeight - bottomClearance && rect.top > viewportHeight * 0.45;
      if (clippedTop || clippedBottom) {
        el.scrollIntoView({
          behavior: prefersReduced ? 'auto' : 'smooth',
          block: clippedTop ? 'start' : 'nearest',
        });
      }
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [expanded]);

  const { line, note, hrZoneOverride } = buildPrescription(blockExercise, exercise, intensity);
  const rawZone = hrZoneOverride ?? blockExercise.hrZone ?? blockHrZone;
  const displayZone: HeartRateZone =
    intensity === 'gentle' && !hrZoneOverride ? (Math.min(rawZone, 3) as HeartRateZone) : rawZone;

  const equipNames = exercise.equipment
    .filter((item) => item !== 'none')
    .map((item) => equipmentLabels[item] ?? item);
  const equipSummary = equipNames.length > 0 ? equipNames.slice(0, 2).join(' + ') : 'Bodyweight';

  const handleRowSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, a, summary, details, input, select, textarea')) {
      return;
    }
    onToggleExpanded();
  };

  return (
    <article
      ref={cardRef}
      className={styles.exerciseCard}
      data-checked={checked ? 'true' : 'false'}
      data-expanded={expanded ? 'true' : 'false'}
      data-slot-id={blockExercise.slotId}
      data-exercise-id={exercise.id}
    >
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

        <div
          className={styles.exerciseMain}
          onClick={handleRowSurfaceClick}
        >
          <div className={styles.exerciseSurface}>
            <h3 className={styles.exerciseHeading}>
              <button
                type="button"
                className={styles.exerciseHeadingBtn}
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={onToggleExpanded}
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

            {!expanded ? (
              <p className={styles.setupTip}>
                <Hand size={15} strokeWidth={2} className={styles.setupTipIcon} aria-hidden="true" />
                <span>
                  <strong>Left-hand setup:</strong> {exercise.setupTip}
                </span>
              </p>
            ) : null}
          </div>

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
              aria-label={
                hasDemoMedia
                  ? `Form demo for ${exercise.name}`
                  : `Coaching cues for ${exercise.name}`
              }
              onClick={onToggleExpanded}
            >
              {hasDemoMedia ? (
                <>
                  <Play size={13} strokeWidth={2.2} aria-hidden="true" />
                  <span>Form</span>
                </>
              ) : (
                <span>Cues</span>
              )}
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

      {expanded ? (
        <div
          id={panelId}
          className={styles.expandedPanel}
          role="region"
          aria-label={`Form demo and setup for ${exercise.name}`}
        >
          {!timerOpen ? (
            <ExerciseDemo
              key={exercise.id}
              exercise={exercise}
              variant="card"
              autoPlay
              paused={false}
            />
          ) : null}

          {hasDemoMedia ? (
            <p className={styles.setupTip}>
              <Hand size={15} strokeWidth={2} className={styles.setupTipIcon} aria-hidden="true" />
              <span>
                <strong>Left-hand setup:</strong> {exercise.setupTip}
              </span>
            </p>
          ) : null}

          {note ? <p className="note">{note}</p> : null}

          <details className={styles.moreDetails}>
            <summary className={styles.moreDetailsSummary}>
              <span>More details</span>
              <ChevronDown size={15} strokeWidth={2} className={styles.moreDetailsChevron} aria-hidden="true" />
            </summary>

            <div className={styles.moreDetailsBody}>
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
          </details>
        </div>
      ) : null}
    </article>
  );
}
