import { useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Pin,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type {
  BlockExercise,
  EquipmentProfile,
  Exercise,
  ExerciseId,
  IntensityLevel,
} from '../../types/workout';
import styles from './RemixView.module.css';

export interface RemixExerciseRowProps {
  readonly slot: BlockExercise;
  readonly equipmentProfile: EquipmentProfile;
  readonly intensity: IntensityLevel;
  readonly noFloorTransitions: boolean;
  readonly exercises: Readonly<Record<ExerciseId, Exercise>>;
  readonly swappedExerciseId?: ExerciseId;
  readonly isPinned: boolean;
  readonly isAmberDay: boolean;
  readonly onTogglePin: (slotId: string) => void;
  readonly onSwap: (slotId: string, exerciseId: ExerciseId | null) => void;
}

const MAX_SWAP_OPTIONS = 12;

function formatPrescription(slot: BlockExercise, intensity: IntensityLevel): string {
  const override =
    intensity === 'standard' ? undefined : slot.intensityOverrides?.[intensity];
  const parts: string[] = [];

  const workSec = override?.workSec ?? slot.workSec;
  const restSec = override?.restSec ?? slot.restSec;
  const reps = override?.reps ?? slot.reps;
  const rpe = override?.rpeTarget ?? slot.rpeTarget;

  if (slot.sets && reps) {
    parts.push(`${slot.sets} x ${reps}`);
  } else if (reps) {
    parts.push(reps);
  }

  if (typeof workSec === 'number' && workSec > 0) {
    if (typeof restSec === 'number' && restSec > 0) {
      parts.push(`${workSec}s work / ${restSec}s rest`);
    } else {
      parts.push(`${workSec}s work`);
    }
  } else if (typeof restSec === 'number' && restSec > 0) {
    parts.push(`${restSec}s rest`);
  }

  if (slot.tempo) {
    parts.push(`tempo ${slot.tempo}`);
  }

  if (slot.isPerSide) {
    parts.push('each side');
  }

  if (rpe) {
    parts.push(rpe);
  }

  return parts.length > 0 ? parts.join(' · ') : 'Guided interval';
}

export function RemixExerciseRow({
  slot,
  equipmentProfile,
  intensity,
  noFloorTransitions,
  exercises,
  swappedExerciseId,
  isPinned,
  isAmberDay,
  onTogglePin,
  onSwap,
}: RemixExerciseRowProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const panelId = useId();

  const defaultId = slot.exerciseByProfile[equipmentProfile];
  const defaultExercise = exercises[defaultId];
  const swappedExercise = swappedExerciseId ? exercises[swappedExerciseId] : undefined;
  const activeExercise = swappedExercise ?? defaultExercise;
  const isSwapped = Boolean(swappedExercise && swappedExerciseId !== defaultId);

  const swapCandidates = useMemo(() => {
    const seen = new Set<string>();
    const results: Exercise[] = [];

    const addIfEligible = (id: ExerciseId | undefined) => {
      if (!id || seen.has(id) || id === activeExercise?.id) {
        return;
      }
      const ex = exercises[id];
      if (!ex) {
        return;
      }
      if (ex.wristLoad !== 'none') {
        return;
      }
      if (!ex.profiles.includes(equipmentProfile)) {
        return;
      }
      if (noFloorTransitions && ex.floorTransition) {
        return;
      }
      seen.add(id);
      results.push(ex);
    };

    for (const id of slot.swapOptionIds ?? []) {
      addIfEligible(id);
    }
    for (const id of defaultExercise?.swapPool ?? []) {
      addIfEligible(id);
    }
    for (const id of activeExercise?.swapPool ?? []) {
      addIfEligible(id);
    }
    for (const id of Object.values(slot.exerciseByProfile)) {
      addIfEligible(id);
    }

    if (results.length < 3 && activeExercise) {
      for (const ex of Object.values(exercises)) {
        if (results.length >= MAX_SWAP_OPTIONS) {
          break;
        }
        if (ex.category === activeExercise.category) {
          addIfEligible(ex.id);
        }
      }
    }

    return results.slice(0, MAX_SWAP_OPTIONS);
  }, [
    activeExercise,
    defaultExercise,
    equipmentProfile,
    exercises,
    noFloorTransitions,
    slot.exerciseByProfile,
    slot.swapOptionIds,
  ]);

  const exerciseName = activeExercise?.name ?? defaultId;
  const prescription = formatPrescription(slot, intensity);
  const intensityNote =
    intensity === 'standard' ? undefined : slot.intensityOverrides?.[intensity]?.note;
  const showAmberWarning =
    isAmberDay &&
    Boolean(activeExercise?.greenOnly || activeExercise?.braceComfortTier === 'green-only');
  const amberFallback =
    showAmberWarning && activeExercise?.amberSwapId
      ? exercises[activeExercise.amberSwapId]
      : undefined;

  return (
    <div
      className={styles.exerciseRow}
      data-pinned={isPinned ? 'true' : 'false'}
      data-swapped={isSwapped ? 'true' : 'false'}
    >
      <div className={styles.exerciseRowMain}>
        <div className={styles.rowActionsLeft}>
          <button
            type="button"
            className={styles.swapBtn}
            aria-expanded={pickerOpen}
            aria-controls={panelId}
            aria-label={`Swap ${exerciseName}`}
            onClick={() => setPickerOpen((prev) => !prev)}
          >
            <ArrowLeftRight size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Swap</span>
            {pickerOpen ? (
              <ChevronUp size={15} strokeWidth={2} aria-hidden="true" />
            ) : (
              <ChevronDown size={15} strokeWidth={2} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className={styles.pinBtn}
            aria-pressed={isPinned}
            aria-label={`Pin ${exerciseName} during shuffle`}
            onClick={() => onTogglePin(slot.slotId)}
          >
            <Pin size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className={styles.pinLabel}>{isPinned ? 'Pinned' : 'Pin'}</span>
          </button>
        </div>

        <div className={styles.exerciseBody}>
          <div className={styles.exerciseTitleLine}>
            <h4 className={styles.exerciseName}>{exerciseName}</h4>
            {isSwapped ? <span className={styles.tagSwapped}>Swapped</span> : null}
            {activeExercise?.floorTransition ? (
              <span className={styles.tagMuted}>Floor</span>
            ) : null}
          </div>

          <p className={styles.prescription}>{prescription}</p>

          {activeExercise ? (
            <div className={styles.exerciseMeta}>
              <span className={styles.rightArmChip}>
                <ShieldCheck size={13} strokeWidth={2} aria-hidden="true" />
                <span>{activeExercise.rightArmCue}</span>
              </span>
              <p className={styles.setupTip}>{activeExercise.setupTip}</p>
            </div>
          ) : null}

          {intensityNote || slot.coachNote ? (
            <p className={styles.coachNote}>{intensityNote ?? slot.coachNote}</p>
          ) : null}

          {showAmberWarning ? (
            <div className={styles.amberRowAlert}>
              <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
              <span>
                Higher-demand drill on an Amber brace day.
                {amberFallback ? ` Gentler option: ${amberFallback.name}.` : ' Consider swapping.'}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {pickerOpen ? (
        <div
          id={panelId}
          className={styles.swapPanel}
          role="region"
          aria-label={`Safe swap alternatives for ${exerciseName}`}
        >
          <div className={styles.swapPanelHead}>
            <span className={styles.swapPanelTitle}>
              Verified 0% right-wrist alternatives ({swapCandidates.length})
            </span>
            <div className={styles.swapPanelHeadActions}>
              {isSwapped && defaultExercise ? (
                <button
                  type="button"
                  className={styles.swapResetBtn}
                  onClick={() => {
                    onSwap(slot.slotId, null);
                    setPickerOpen(false);
                  }}
                >
                  <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                  <span>Use default ({defaultExercise.shortName})</span>
                </button>
              ) : null}
              <button
                type="button"
                className={styles.swapCloseBtn}
                onClick={() => setPickerOpen(false)}
              >
                Done
              </button>
            </div>
          </div>

          {swapCandidates.length > 0 ? (
            <ul className={styles.swapList} role="list">
              {swapCandidates.map((candidate) => (
                <li key={candidate.id} className={styles.swapListItem}>
                  <button
                    type="button"
                    className={styles.swapOptionBtn}
                    onClick={() => {
                      onSwap(slot.slotId, candidate.id === defaultId ? null : candidate.id);
                      setPickerOpen(false);
                    }}
                  >
                    <span className={styles.swapOptionCopy}>
                      <span className={styles.swapOptionTop}>
                        <span className={styles.swapOptionName}>{candidate.name}</span>
                        <span className={styles.swapOptionCat}>{candidate.category}</span>
                      </span>
                      <span className={styles.swapOptionCue}>{candidate.rightArmCue}</span>
                      <span className={styles.swapOptionTip}>{candidate.setupTip}</span>
                    </span>
                    <span className={styles.swapChoosePill} aria-hidden="true">
                      <Check size={15} strokeWidth={2.25} />
                      <span>Use</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.swapEmpty}>
              No other alternatives match this equipment kit
              {noFloorTransitions ? ' with floor transitions turned off' : ''}. Keep this drill or
              adjust your kit above.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
