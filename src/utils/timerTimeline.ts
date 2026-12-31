import { EXERCISES } from '../data/exercises';
import type { TimelineSegment } from '../types/store';
import type {
  BlockExercise,
  CheckInTier,
  EquipmentProfile,
  Exercise,
  ExerciseId,
  HeartRateZone,
  IntensityLevel,
  TimerStep,
  TimerStepPhase,
  WorkoutBlock,
  WorkoutDay,
} from '../types/workout';

export const TOTAL_WORKOUT_SECONDS = 2700;

export interface FlattenTimerOptions {
  readonly profile: EquipmentProfile;
  readonly intensity?: IntensityLevel;
  readonly checkInTier?: CheckInTier;
  readonly slotSwaps?: Readonly<Record<string, ExerciseId>>;
  readonly blocksOverride?: readonly WorkoutBlock[];
  readonly exercises?: Readonly<Record<ExerciseId, Exercise>>;
}

export interface ResolvedSlotExercise {
  readonly exerciseId: ExerciseId;
  readonly exercise: Exercise | undefined;
  readonly isCustomSwap: boolean;
  readonly isAmberSwap: boolean;
  readonly originalExerciseId: ExerciseId;
}

export interface EffectivePrescription {
  readonly workSec: number;
  readonly restSec: number;
  readonly hrZone: HeartRateZone;
  readonly reps?: string;
  readonly rpeTarget: string;
  readonly talkTest: string;
  readonly note?: string;
}

function clampZone(zone: number): HeartRateZone {
  if (zone <= 1) return 1;
  if (zone >= 5) return 5;
  return zone as HeartRateZone;
}

function roundToFive(value: number): number {
  return Math.round(value / 5) * 5;
}

function hasOwn<T extends object>(obj: T, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

/**
 * Resolves the active Exercise for a single block slot after applying
 * user swaps and automatic amber-tier safety swaps.
 */
export function resolveSlotExercise(
  slot: BlockExercise,
  profile: EquipmentProfile,
  slotSwaps?: Readonly<Record<string, ExerciseId>>,
  checkInTier: CheckInTier = 'green',
  catalog: Readonly<Record<ExerciseId, Exercise>> = EXERCISES,
): ResolvedSlotExercise {
  const originalExerciseId = slot.exerciseByProfile[profile];
  let activeId = originalExerciseId;
  let isCustomSwap = false;

  if (slotSwaps && hasOwn(slotSwaps, slot.slotId)) {
    const candidateId = slotSwaps[slot.slotId];
    if (candidateId && hasOwn(catalog, candidateId)) {
      const candidate = catalog[candidateId];
      if (candidate.profiles.includes(profile) && candidate.wristLoad === 'none') {
        activeId = candidateId;
        isCustomSwap = candidateId !== originalExerciseId;
      }
    }
  }

  let exercise = hasOwn(catalog, activeId) ? catalog[activeId] : undefined;
  let isAmberSwap = false;

  if (
    checkInTier === 'amber' &&
    exercise &&
    (exercise.braceComfortTier === 'green-only' || exercise.greenOnly === true) &&
    exercise.amberSwapId &&
    hasOwn(catalog, exercise.amberSwapId)
  ) {
    const amberCandidate = catalog[exercise.amberSwapId];
    if (amberCandidate.profiles.includes(profile) && amberCandidate.wristLoad === 'none') {
      activeId = amberCandidate.id;
      exercise = amberCandidate;
      isAmberSwap = true;
    }
  }

  return {
    exerciseId: activeId,
    exercise,
    isCustomSwap,
    isAmberSwap,
    originalExerciseId,
  };
}

/**
 * Resolves effective workSec, restSec, and HR zone for a slot while strictly
 * preserving `workSec + restSec` so the overall session stays locked at 2700s.
 */
export function resolveEffectivePrescription(
  block: WorkoutBlock,
  slot: BlockExercise,
  intensity: IntensityLevel = 'standard',
  checkInTier: CheckInTier = 'green',
  fallbackSlotSec?: number,
): EffectivePrescription {
  const baseWork = Math.max(
    1,
    Math.round(slot.workSec ?? fallbackSlotSec ?? 45),
  );
  const baseRest = Math.max(0, Math.round(slot.restSec ?? 0));
  const slotTotal = baseWork + baseRest;

  let workSec = baseWork;
  let restSec = baseRest;

  const override =
    intensity === 'standard' ? undefined : slot.intensityOverrides?.[intensity];

  if (override && (override.workSec !== undefined || override.restSec !== undefined)) {
    const requestedWork =
      override.workSec !== undefined
        ? Math.round(override.workSec)
        : slotTotal - Math.round(override.restSec ?? 0);
    const minWork = Math.min(10, slotTotal);
    workSec = Math.max(minWork, Math.min(slotTotal, requestedWork));
    restSec = slotTotal - workSec;
  } else if (
    intensity === 'gentle' &&
    block.timingMode !== 'steady' &&
    block.timingMode !== 'flow' &&
    block.kind !== 'intro' &&
    block.kind !== 'warmup' &&
    block.kind !== 'cooldown' &&
    baseRest > 0 &&
    baseWork >= 30
  ) {
    const shift = Math.min(baseWork - 20, Math.max(5, roundToFive(baseWork * 0.15)));
    workSec = baseWork - shift;
    restSec = baseRest + shift;
  } else if (
    intensity === 'spicy' &&
    block.timingMode !== 'steady' &&
    block.timingMode !== 'flow' &&
    block.kind !== 'intro' &&
    block.kind !== 'warmup' &&
    block.kind !== 'cooldown' &&
    baseRest >= 20 &&
    baseWork >= 25
  ) {
    const shift = Math.min(baseRest - 10, Math.max(5, roundToFive(baseRest * 0.2)));
    workSec = baseWork + shift;
    restSec = baseRest - shift;
  }

  let zone: number = override?.hrZone ?? slot.hrZone ?? block.hrZone;
  if (intensity === 'gentle' || checkInTier === 'amber') {
    zone = Math.min(zone, 3);
  } else if (intensity === 'spicy') {
    if (block.kind === 'intervals' || block.kind === 'circuit' || block.kind === 'finisher') {
      zone = block.hrZoneMax ? Math.max(zone, block.hrZoneMax) : zone + 1;
    } else if (block.kind === 'steady-cardio') {
      zone = Math.min(4, block.hrZoneMax ?? zone + 1);
    }
  }

  return {
    workSec,
    restSec,
    hrZone: clampZone(zone),
    reps: override?.reps ?? slot.reps,
    rpeTarget: override?.rpeTarget ?? slot.rpeTarget ?? block.rpeTarget,
    talkTest: override?.talkTest ?? slot.talkTest ?? block.talkTest,
    note: override?.note ?? slot.coachNote,
  };
}

function resolveBlockRounds(block: WorkoutBlock, activeBudgetSec: number): number {
  if (block.timingMode === 'emom') {
    return Math.max(1, Math.floor(activeBudgetSec / 60));
  }
  if (block.rounds !== undefined && block.rounds > 0) {
    return Math.round(block.rounds);
  }
  if (block.timingMode === 'flow' || block.timingMode === 'steady') {
    return 1;
  }
  return Math.max(1, Math.round(block.exercises[0]?.sets ?? 1));
}

/**
 * Measures the raw prescribed duration (in seconds) of a block before any
 * buffer reconciliation or clamping. Used by integrity tests to catch drift.
 */
export function measureRawBlockDurationSec(block: WorkoutBlock): number {
  const transitionSec = Math.max(0, Math.round(block.transitionSec ?? 0));
  const activeBudgetSec = Math.max(0, Math.round(block.durationSec) - transitionSec);

  if (block.exercises.length === 0) {
    return Math.round(block.durationSec);
  }

  const rounds = resolveBlockRounds(block, activeBudgetSec);
  const roundRestSec = Math.max(0, Math.round(block.roundRestSec ?? 0));

  if (block.timingMode === 'emom') {
    return rounds * 60 + transitionSec;
  }

  const totalSlots = rounds * block.exercises.length;
  const fallbackSlotSec = Math.max(1, Math.floor(activeBudgetSec / totalSlots));

  let activeSec = 0;
  for (let r = 0; r < rounds; r += 1) {
    for (const slot of block.exercises) {
      const work = Math.max(1, Math.round(slot.workSec ?? fallbackSlotSec));
      const rest = Math.max(0, Math.round(slot.restSec ?? 0));
      activeSec += work + rest;
    }
    if (roundRestSec > 0 && r < rounds - 1) {
      activeSec += roundRestSec;
    }
  }

  return activeSec + transitionSec;
}

function buildWorkSubtitle(
  round: number,
  totalRounds: number,
  rx: EffectivePrescription,
  slot: BlockExercise,
  sideLabel?: string,
  amberSwapped?: boolean,
): string {
  const parts: string[] = [];
  if (sideLabel) {
    parts.push(sideLabel);
  }
  if (totalRounds > 1) {
    parts.push(`Round ${round} of ${totalRounds}`);
  }
  if (rx.reps) {
    parts.push(rx.reps);
  }
  if (slot.tempo) {
    parts.push(`Tempo ${slot.tempo}`);
  }
  parts.push(`RPE ${rx.rpeTarget}`);
  if (amberSwapped) {
    parts.push('Amber-safe swap');
  }
  return parts.join(' · ');
}

function pushClamped(
  list: Omit<TimerStep, 'index'>[],
  remainingRef: { value: number },
  step: Omit<TimerStep, 'index'>,
): void {
  if (remainingRef.value <= 0 || step.durationSec <= 0) {
    return;
  }
  const durationSec = Math.min(Math.round(step.durationSec), remainingRef.value);
  if (durationSec <= 0) {
    return;
  }
  list.push({ ...step, durationSec });
  remainingRef.value -= durationSec;
}

/**
 * Flattens a WorkoutDay into atomic TimerStep items summing strictly to 2700s.
 * Supports dual/triple equipment profiles, intensity presets, custom swaps,
 * and automatic amber-tier wrist-comfort swaps.
 */
export function flattenWorkoutToTimerSteps(
  day: WorkoutDay,
  options: FlattenTimerOptions,
): readonly TimerStep[] {
  const {
    profile,
    intensity = 'standard',
    checkInTier = 'green',
    slotSwaps,
    blocksOverride,
    exercises = EXERCISES,
  } = options;

  const blocks = blocksOverride ?? day.blocks;
  const rawSteps: Omit<TimerStep, 'index'>[] = [];

  for (let bIdx = 0; bIdx < blocks.length; bIdx += 1) {
    const block = blocks[bIdx];
    const nextBlock = blocks[bIdx + 1];
    const blockBudget = Math.max(0, Math.round(block.durationSec));
    const transitionSec = Math.min(
      blockBudget,
      Math.max(0, Math.round(block.transitionSec ?? 0)),
    );
    const activeBudget = blockBudget - transitionSec;
    const remaining = { value: activeBudget };

    const activePhase: TimerStepPhase =
      block.kind === 'intro'
        ? 'prep'
        : block.timingMode === 'steady'
          ? 'steady'
          : 'work';

    if (block.exercises.length === 0) {
      pushClamped(rawSteps, remaining, {
        blockId: block.id,
        blockLabel: block.label,
        blockKind: block.kind,
        phase: activePhase,
        title: block.label,
        subtitle: block.summary,
        durationSec: activeBudget,
        hrZone: checkInTier === 'amber' || intensity === 'gentle' ? clampZone(Math.min(block.hrZone, 3)) : block.hrZone,
        rightArmCue: 'Keep right hand relaxed and open inside the brace.',
      });
    } else if (block.timingMode === 'emom') {
      const minutes = resolveBlockRounds(block, activeBudget);
      for (let m = 0; m < minutes && remaining.value > 0; m += 1) {
        const slot = block.exercises[m % block.exercises.length];
        const resolved = resolveSlotExercise(slot, profile, slotSwaps, checkInTier, exercises);
        const rx = resolveEffectivePrescription(
          block,
          { ...slot, workSec: slot.workSec ?? 40, restSec: 60 - (slot.workSec ?? 40) },
          intensity,
          checkInTier,
          40,
        );
        const title = resolved.exercise?.shortName ?? resolved.exercise?.name ?? slot.slotId;
        pushClamped(rawSteps, remaining, {
          blockId: block.id,
          blockLabel: block.label,
          blockKind: block.kind,
          phase: 'work',
          title,
          subtitle: buildWorkSubtitle(m + 1, minutes, rx, slot, undefined, resolved.isAmberSwap),
          durationSec: rx.workSec,
          hrZone: rx.hrZone,
          exerciseId: resolved.exerciseId,
          slotId: slot.slotId,
          rightArmCue: resolved.exercise?.rightArmCue,
          round: m + 1,
          totalRounds: minutes,
        });
        if (rx.restSec > 0) {
          pushClamped(rawSteps, remaining, {
            blockId: block.id,
            blockLabel: block.label,
            blockKind: block.kind,
            phase: 'rest',
            title: 'Rest until next minute',
            subtitle: 'Breathe and relax right fingers',
            durationSec: rx.restSec,
            hrZone: clampZone(Math.max(1, rx.hrZone - 1)),
            rightArmCue: 'Soft open right palm. Reset posture.',
            round: m + 1,
            totalRounds: minutes,
          });
        }
      }
    } else {
      const rounds = resolveBlockRounds(block, activeBudget);
      const roundRestSec = Math.max(0, Math.round(block.roundRestSec ?? 0));
      const fallbackSlotSec = Math.max(
        1,
        Math.floor(activeBudget / Math.max(1, rounds * block.exercises.length)),
      );

      for (let r = 0; r < rounds && remaining.value > 0; r += 1) {
        for (const slot of block.exercises) {
          if (remaining.value <= 0) break;
          const resolved = resolveSlotExercise(slot, profile, slotSwaps, checkInTier, exercises);
          const rx = resolveEffectivePrescription(
            block,
            slot,
            intensity,
            checkInTier,
            fallbackSlotSec,
          );
          const title = resolved.exercise?.shortName ?? resolved.exercise?.name ?? slot.slotId;
          const allowPerSide =
            slot.isPerSide === true &&
            resolved.exercise?.category !== 'upper-left' &&
            (resolved.exercise?.loadingSide === 'lower-unilateral' ||
              resolved.exercise?.category === 'mobility');

          if (allowPerSide && rx.workSec >= 2) {
            const firstSec = Math.floor(rx.workSec / 2);
            const secondSec = rx.workSec - firstSec;
            const unit = resolved.exercise?.loadingSide === 'lower-unilateral' ? 'leg' : 'side';

            pushClamped(rawSteps, remaining, {
              blockId: block.id,
              blockLabel: block.label,
              blockKind: block.kind,
              phase: activePhase,
              title,
              subtitle: buildWorkSubtitle(
                r + 1,
                rounds,
                rx,
                slot,
                `Left ${unit}`,
                resolved.isAmberSwap,
              ),
              durationSec: firstSec,
              hrZone: rx.hrZone,
              exerciseId: resolved.exerciseId,
              slotId: slot.slotId,
              rightArmCue: resolved.exercise?.rightArmCue,
              round: r + 1,
              totalRounds: rounds,
            });
            pushClamped(rawSteps, remaining, {
              blockId: block.id,
              blockLabel: block.label,
              blockKind: block.kind,
              phase: activePhase,
              title,
              subtitle: buildWorkSubtitle(
                r + 1,
                rounds,
                rx,
                slot,
                `Right ${unit}`,
                resolved.isAmberSwap,
              ),
              durationSec: secondSec,
              hrZone: rx.hrZone,
              exerciseId: resolved.exerciseId,
              slotId: slot.slotId,
              rightArmCue: resolved.exercise?.rightArmCue,
              round: r + 1,
              totalRounds: rounds,
            });
          } else {
            pushClamped(rawSteps, remaining, {
              blockId: block.id,
              blockLabel: block.label,
              blockKind: block.kind,
              phase: activePhase,
              title,
              subtitle: buildWorkSubtitle(
                r + 1,
                rounds,
                rx,
                slot,
                undefined,
                resolved.isAmberSwap,
              ),
              durationSec: rx.workSec,
              hrZone: rx.hrZone,
              exerciseId: resolved.exerciseId,
              slotId: slot.slotId,
              rightArmCue: resolved.exercise?.rightArmCue,
              round: r + 1,
              totalRounds: rounds,
            });
          }

          if (rx.restSec > 0 && remaining.value > 0) {
            pushClamped(rawSteps, remaining, {
              blockId: block.id,
              blockLabel: block.label,
              blockKind: block.kind,
              phase: block.timingMode === 'flow' ? 'transition' : 'rest',
              title: block.timingMode === 'flow' ? 'Smooth switch' : 'Rest & reset',
              subtitle: 'Sip water left-handed · Unclench right fingers',
              durationSec: rx.restSec,
              hrZone: clampZone(Math.max(1, rx.hrZone - 1)),
              rightArmCue: 'Soft open right palm. Drop shoulders.',
              round: r + 1,
              totalRounds: rounds,
            });
          }
        }

        if (roundRestSec > 0 && r < rounds - 1 && remaining.value > 0) {
          pushClamped(rawSteps, remaining, {
            blockId: block.id,
            blockLabel: block.label,
            blockKind: block.kind,
            phase: 'rest',
            title: 'Round recovery',
            subtitle: `Next: Round ${r + 2} of ${rounds}`,
            durationSec: roundRestSec,
            hrZone: clampZone(Math.max(1, block.hrZone - 1)),
            rightArmCue: 'Keep right elbow relaxed and open.',
            round: r + 1,
            totalRounds: rounds,
          });
        }
      }
    }

    if (remaining.value > 0) {
      rawSteps.push({
        blockId: block.id,
        blockLabel: block.label,
        blockKind: block.kind,
        phase: block.kind === 'cooldown' ? 'steady' : 'rest',
        title: block.kind === 'cooldown' ? 'Calm breathing & elevation' : 'Breather & reset',
        subtitle:
          block.kind === 'cooldown'
            ? 'Elevate braced right wrist gently above heart height'
            : 'Relax right fingers and sip water',
        durationSec: remaining.value,
        hrZone: 1,
        rightArmCue:
          block.kind === 'cooldown'
            ? 'Elevate braced right wrist above heart height.'
            : 'Soft open right palm.',
      });
    }

    if (transitionSec > 0) {
      rawSteps.push({
        blockId: block.id,
        blockLabel: block.label,
        blockKind: block.kind,
        phase: 'transition',
        title: nextBlock ? `Up next: ${nextBlock.label}` : 'Transition to wrap-up',
        subtitle: 'Stage equipment using your left hand only',
        durationSec: transitionSec,
        hrZone: 1,
        rightArmCue: 'Keep right hand empty while setting up.',
      });
    }
  }

  return rawSteps.map((step, index) => ({ ...step, index }));
}

export function buildTimelineSegments(
  blocks: readonly WorkoutBlock[],
): readonly TimelineSegment[] {
  return blocks.map((block) => ({
    id: block.id,
    label: block.label,
    seconds: block.durationSec,
    zone: block.hrZone,
  }));
}

export function computeZoneMinutes(
  blocks: readonly WorkoutBlock[],
): Readonly<Record<HeartRateZone, number>> {
  const seconds: Record<HeartRateZone, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const block of blocks) {
    seconds[block.hrZone] += block.durationSec;
  }
  return {
    1: Math.round((seconds[1] / 60) * 10) / 10,
    2: Math.round((seconds[2] / 60) * 10) / 10,
    3: Math.round((seconds[3] / 60) * 10) / 10,
    4: Math.round((seconds[4] / 60) * 10) / 10,
    5: Math.round((seconds[5] / 60) * 10) / 10,
  };
}

export function formatSecondsMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
