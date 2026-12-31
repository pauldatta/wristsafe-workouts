import { useEffect, useId, useMemo, useRef } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  ChevronDown,
  Pin,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type {
  BlockExercise,
  CheckInTier,
  EquipmentProfile,
  Exercise,
  ExerciseId,
  IntensityLevel,
} from '../../types/workout';
import { getExerciseDemo } from '../../data/exerciseDemos';
import { resolveSlotExercise } from '../../utils/timerTimeline';
import { ExerciseDemo } from '../common/ExerciseDemo';
import styles from './RemixView.module.css';

export interface RemixExerciseRowProps {
  readonly slot: BlockExercise;
  readonly equipmentProfile: EquipmentProfile;
  readonly intensity: IntensityLevel;
  readonly checkInTier?: CheckInTier;
  readonly noFloorTransitions: boolean;
  readonly exercises: Readonly<Record<ExerciseId, Exercise>>;
  readonly swappedExerciseId?: ExerciseId;
  readonly isPinned: boolean;
  readonly isExpanded: boolean;
  readonly isSwapOpen: boolean;
  readonly timerOpen?: boolean;
  readonly onToggleExpand: (slotId: string) => void;
  readonly onTogglePin: (slotId: string) => void;
  readonly onToggleSwap: (slotId: string) => void;
  readonly onSwap: (slotId: string, exerciseId: ExerciseId | null) => void;
}

const MAX_SWAP_OPTIONS = 12;

function formatPrescription(slot: BlockExercise, intensity: IntensityLevel): string {
  const override =
    intensity === 'standard' ? undefined : slot.intensityOverrides?.[intensity];
  const parts: string[] = [];

  const workSec = override?.workSec ?? slot.workSec;
  const restSec = override?.restSec ?? slot.restSec;
  const rawReps = override?.reps ?? slot.reps;
  const rpe = override?.rpeTarget ?? slot.rpeTarget;

  let hideWorkDuration = false;
  let hideEachSide = false;

  if (slot.sets && rawReps) {
    parts.push(`${slot.sets} × ${rawReps}`);
  } else if (rawReps) {
    const perSideMatch = rawReps.match(/^(\d+)\s*s\s*\/\s*(leg|side|arm)$/i);
    const minZoneMatch = rawReps.match(/^(\d+(?:\.\d+)?)\s*min\s+(Z\d(?:\s*(?:to|-)\s*Z?\d)?)$/i);
    if (perSideMatch) {
      const perSec = Number.parseInt(perSideMatch[1], 10);
      parts.push(`${perSec}s per ${perSideMatch[2].toLowerCase()}`);
      hideEachSide = true;
      if (typeof workSec === 'number' && (workSec === perSec || workSec === perSec * 2)) {
        hideWorkDuration = true;
      }
    } else if (minZoneMatch) {
      const mins = Number.parseFloat(minZoneMatch[1]);
      parts.push(`${minZoneMatch[1]} min`, minZoneMatch[2].replace(/\s+/g, ' '));
      if (typeof workSec === 'number' && Math.abs(workSec - mins * 60) <= 5) {
        hideWorkDuration = true;
      }
    } else {
      parts.push(rawReps);
    }
  }

  if (typeof workSec === 'number' && workSec > 0 && !hideWorkDuration) {
    if (typeof restSec === 'number' && restSec > 0) {
      parts.push(`${workSec}s / ${restSec}s rest`);
    } else {
      parts.push(`${workSec}s`);
    }
  } else if (typeof restSec === 'number' && restSec > 0) {
    parts.push(`${restSec}s rest`);
  }

  if (slot.tempo) {
    parts.push(`tempo ${slot.tempo}`);
  }

  if (slot.isPerSide && !hideEachSide) {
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
  checkInTier = 'green',
  noFloorTransitions,
  exercises,
  swappedExerciseId,
  isPinned,
  isExpanded,
  isSwapOpen,
  timerOpen = false,
  onToggleExpand,
  onTogglePin,
  onToggleSwap,
  onSwap,
}: RemixExerciseRowProps) {
  const detailsId = useId();
  const swapPanelId = useId();
  const rowRef = useRef<HTMLDivElement | null>(null);
  const wasExpandedRef = useRef<boolean>(isExpanded);

  useEffect(() => {
    const justExpanded = isExpanded && !wasExpandedRef.current;
    wasExpandedRef.current = isExpanded;
    if (!justExpanded || typeof window === 'undefined') {
      return;
    }

    const el = rowRef.current;
    if (!el || typeof el.scrollIntoView !== 'function') {
      return;
    }

    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth';

    let rafId = 0;
    const anchorIfNeeded = () => {
      const target = rowRef.current;
      if (!target) {
        return;
      }
      const rect = target.getBoundingClientRect();
      const isDesktop = window.innerWidth >= 960;
      const topSafe = isDesktop ? 80 : 64;
      const bottomSafe = window.innerHeight - (isDesktop ? 24 : 84);
      if (rect.top < topSafe) {
        target.scrollIntoView({ behavior, block: 'start' });
      } else if (rect.bottom > bottomSafe && rect.top > topSafe) {
        target.scrollIntoView({ behavior, block: 'nearest' });
      }
    };

    if (typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(anchorIfNeeded);
      return () => window.cancelAnimationFrame(rafId);
    }
    anchorIfNeeded();
    return undefined;
  }, [isExpanded]);

  const slotSwapsMap = useMemo<Readonly<Record<string, ExerciseId>> | undefined>(
    () => (swappedExerciseId ? { [slot.slotId]: swappedExerciseId } : undefined),
    [slot.slotId, swappedExerciseId],
  );

  const resolved = useMemo(
    () => resolveSlotExercise(slot, equipmentProfile, slotSwapsMap, checkInTier, exercises),
    [checkInTier, equipmentProfile, exercises, slot, slotSwapsMap],
  );

  const defaultId = resolved.originalExerciseId;
  const defaultExercise = exercises[defaultId];
  const activeExercise = resolved.exercise ?? defaultExercise;
  const isCustomSwapped = resolved.isCustomSwap;
  const isAmberSwapped = resolved.isAmberSwap;
  const isAmberDay = checkInTier === 'amber';
  const hasDemoAsset = Boolean(activeExercise && getExerciseDemo(activeExercise.id));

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

  const exerciseName = activeExercise?.name ?? resolved.exerciseId;
  const prescription = formatPrescription(slot, intensity);
  const intensityNote =
    intensity === 'standard' ? undefined : slot.intensityOverrides?.[intensity]?.note;
  const showAmberWarning =
    isAmberDay &&
    !isAmberSwapped &&
    Boolean(activeExercise?.greenOnly || activeExercise?.braceComfortTier === 'green-only');
  const amberFallback =
    showAmberWarning && activeExercise?.amberSwapId
      ? exercises[activeExercise.amberSwapId]
      : undefined;

  const isFloorConflict = Boolean(noFloorTransitions && activeExercise?.floorTransition);
  const statusMeta = [
    isAmberSwapped ? 'Amber swap' : isCustomSwapped ? 'Swapped' : null,
    isFloorConflict
      ? 'Floor · shuffle to replace'
      : activeExercise?.floorTransition
        ? 'Floor'
        : null,
    isPinned ? 'Pinned' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      ref={rowRef}
      className={styles.exerciseRow}
      data-pinned={isPinned ? 'true' : 'false'}
      data-swapped={isCustomSwapped || isAmberSwapped ? 'true' : 'false'}
      data-expanded={isExpanded ? 'true' : 'false'}
    >
      <div className={styles.exerciseRowLine}>
        <button
          type="button"
          className={styles.exerciseTrigger}
          aria-expanded={isExpanded}
          aria-controls={detailsId}
          onClick={() => onToggleExpand(slot.slotId)}
        >
          <span className={styles.exerciseTriggerCopy}>
            <span className={styles.exerciseName}>{exerciseName}</span>
            <span className={styles.prescription}>
              {prescription}
              {statusMeta ? ` · ${statusMeta}` : ''}
            </span>
          </span>
          <ChevronDown
            className={isExpanded ? styles.rowChevronOpen : styles.rowChevron}
            size={16}
            strokeWidth={2}
            aria-hidden="true"
          />
        </button>

        <div className={styles.rowActions}>
          <button
            type="button"
            className={styles.iconActionBtn}
            aria-pressed={isPinned}
            aria-disabled={isFloorConflict && !isPinned ? 'true' : undefined}
            aria-label={isPinned ? `Unpin ${exerciseName}` : `Pin ${exerciseName} during shuffle`}
            title={
              isFloorConflict && !isPinned
                ? 'Floor drill cannot be pinned while Skip floor transitions is on'
                : isPinned
                  ? 'Pinned'
                  : 'Pin during shuffle'
            }
            onClick={() => onTogglePin(slot.slotId)}
          >
            <Pin size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className={styles.actionBtnText}>{isPinned ? 'Pinned' : 'Pin'}</span>
          </button>

          <button
            type="button"
            className={styles.iconActionBtn}
            aria-expanded={isSwapOpen}
            aria-controls={swapPanelId}
            aria-label={`Swap ${exerciseName}`}
            onClick={() => onToggleSwap(slot.slotId)}
          >
            <ArrowLeftRight size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className={styles.actionBtnText}>Swap</span>
          </button>
        </div>
      </div>

      {isExpanded && activeExercise ? (
        <div id={detailsId} className={styles.exerciseDetail}>
          {!timerOpen ? (
            <div className={styles.demoWrap}>
              <ExerciseDemo
                key={`${slot.slotId}-${activeExercise.id}`}
                exercise={activeExercise}
                variant="card"
                autoPlay
                paused={false}
              />
            </div>
          ) : null}

          <div className={styles.detailCopy}>
            {hasDemoAsset && !timerOpen ? (
              <>
                <p className={styles.guardLine}>
                  <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
                  <span>Guard on · No right-hand support</span>
                </p>
                <p className={styles.setupTip}>{activeExercise.setupTip}</p>
              </>
            ) : timerOpen ? (
              <>
                <p className={styles.guardLine}>
                  <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
                  <span>Guard on · No right-hand support · {activeExercise.rightArmCue}</span>
                </p>
                <p className={styles.setupTip}>{activeExercise.setupTip}</p>
              </>
            ) : (
              <p className={styles.guardLine}>
                <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
                <span>Guard on · No right-hand support</span>
              </p>
            )}
            {intensityNote || slot.coachNote ? (
              <p className={styles.coachNote}>{intensityNote ?? slot.coachNote}</p>
            ) : null}
            {showAmberWarning ? (
              <p className={styles.amberRowAlert}>
                <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
                <span>
                  Higher-demand drill on an Amber day.
                  {amberFallback
                    ? ` Gentler option: ${amberFallback.name}.`
                    : ' Consider swapping.'}
                </span>
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {isSwapOpen ? (
        <div
          id={swapPanelId}
          className={styles.swapPanel}
          role="region"
          aria-label={`Swap alternatives for ${exerciseName}`}
        >
          <div className={styles.swapPanelHead}>
            <span className={styles.swapPanelTitle}>
              Swap options ({swapCandidates.length})
            </span>
            <div className={styles.swapPanelHeadActions}>
              {isCustomSwapped && defaultExercise ? (
                <button
                  type="button"
                  className={styles.swapResetBtn}
                  onClick={() => onSwap(slot.slotId, null)}
                >
                  <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
                  <span>Use default ({defaultExercise.shortName})</span>
                </button>
              ) : null}
              <button
                type="button"
                className={styles.swapCloseBtn}
                onClick={() => onToggleSwap(slot.slotId)}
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
                    onClick={() =>
                      onSwap(slot.slotId, candidate.id === defaultId ? null : candidate.id)
                    }
                  >
                    <span className={styles.swapOptionCopy}>
                      <span className={styles.swapOptionTop}>
                        <span className={styles.swapOptionName}>{candidate.name}</span>
                        <span className={styles.swapOptionCat}>{candidate.category}</span>
                      </span>
                      <span className={styles.swapOptionTip}>{candidate.setupTip}</span>
                    </span>
                    <span className={styles.swapChooseMark} aria-hidden="true">
                      <Check size={15} strokeWidth={2.25} />
                      <span>Use</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.swapEmpty}>
              No other alternatives match this kit
              {noFloorTransitions ? ' with floor transitions skipped' : ''}. Keep this drill or
              adjust your preferences.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
