import type { CustomDayOverride } from '../types/store';
import type {
  CheckInTier,
  EquipmentItemId,
  EquipmentProfile,
  PhaseId,
  WeekPhase,
  WorkoutDay,
} from '../types/workout';
import { resolveSlotExercise } from '../utils/timerTimeline';
import {
  ARCHETYPES,
  ARCHETYPE_LIST,
  EQUIPMENT_LABELS,
  EQUIPMENT_PROFILES,
  EQUIPMENT_PROFILE_MAP,
  HR_ZONES,
  HR_ZONE_LIST,
  INTENSITY_PRESETS,
} from './archetypes';
import { EXERCISES, EXERCISE_LIST, getExerciseById } from './exercises';
import { SAFETY_GUIDE } from './safetyGuide';
import { RAMP_IN_DAYS } from './weeks/rampIn';
import { WEEK_1_DAYS } from './weeks/week1';
import { WEEK_2_DAYS } from './weeks/week2';
import { WEEK_3_DAYS } from './weeks/week3';
import { WEEK_4_DAYS } from './weeks/week4';

export const PROGRAM_START_DATE = '2027-01-01';
export const PROGRAM_END_DATE = '2027-01-31';

export const WEEK_PHASES: readonly WeekPhase[] = [
  {
    id: 'ramp-in',
    shortLabel: 'Ramp',
    title: 'Ramp-In Weekend',
    theme: 'Learn one-handed setups and test brace comfort',
    startDate: '2027-01-01',
    endDate: '2027-01-03',
    targetRpe: '5 to 6',
    progressionNote: 'Three gentle onboarding days with extra rest before Monday begins.',
    volumeIndex: 60,
  },
  {
    id: 'week-1',
    shortLabel: 'W1',
    title: 'Week 1: Foundation',
    theme: 'Groove clean 3-second tempos and build aerobic rhythm',
    startDate: '2027-01-04',
    endDate: '2027-01-10',
    targetRpe: '6.5 to 7',
    progressionNote: 'Leave 3 crisp reps in reserve and establish your baseline loads.',
    volumeIndex: 82,
  },
  {
    id: 'week-2',
    shortLabel: 'W2',
    title: 'Week 2: Accumulation',
    theme: 'Add working volume, density, and longer tempo holds',
    startDate: '2027-01-11',
    endDate: '2027-01-17',
    targetRpe: '7 to 7.5',
    progressionNote: 'Four-round strength pairs and 45s:25s weekend pods. Leave 2 to 3 reps in reserve.',
    volumeIndex: 94,
  },
  {
    id: 'week-3',
    shortLabel: 'W3',
    title: 'Week 3: Intensification',
    theme: 'Peak force, 4-second eccentrics, and top-end low-impact surges',
    startDate: '2027-01-18',
    endDate: '2027-01-24',
    targetRpe: '7.5 to 8.5',
    progressionNote: 'Highest weekly stimulus. Leave 1 to 2 clean reps in reserve without clenching.',
    volumeIndex: 100,
  },
  {
    id: 'week-4',
    shortLabel: 'W4',
    title: 'Week 4: Consolidate',
    theme: 'Light taper, Day 28 milestone, finish fresh and wrist-safe',
    startDate: '2027-01-25',
    endDate: '2027-01-31',
    targetRpe: '6 to 6.5',
    progressionNote:
      'About 18 to 20% lower working volume, staying below Zone 4. All days keep the right wrist guarded and unloaded.',
    volumeIndex: 76,
  },
];

export const WEEK_PHASES_BY_ID: Readonly<Record<PhaseId, WeekPhase>> = {
  'ramp-in': WEEK_PHASES[0],
  'week-1': WEEK_PHASES[1],
  'week-2': WEEK_PHASES[2],
  'week-3': WEEK_PHASES[3],
  'week-4': WEEK_PHASES[4],
};

/** Complete 31-day January 2027 plan (Fri Jan 1 to Sun Jan 31, 2027). */
export const PLAN_JAN_2027: readonly WorkoutDay[] = [
  ...RAMP_IN_DAYS,
  ...WEEK_1_DAYS,
  ...WEEK_2_DAYS,
  ...WEEK_3_DAYS,
  ...WEEK_4_DAYS,
];

export const PLAN_BY_DATE: Readonly<Record<string, WorkoutDay>> = Object.freeze(
  Object.fromEntries(PLAN_JAN_2027.map((day) => [day.date, day])),
);

export const VALID_PLAN_DATES: ReadonlySet<string> = new Set(
  PLAN_JAN_2027.map((day) => day.date),
);

export function getWorkoutDayByDate(date: string): WorkoutDay | undefined {
  return Object.prototype.hasOwnProperty.call(PLAN_BY_DATE, date)
    ? PLAN_BY_DATE[date]
    : undefined;
}

export function getWorkoutDayByNumber(dayNumber: number): WorkoutDay | undefined {
  if (dayNumber < 1 || dayNumber > PLAN_JAN_2027.length) return undefined;
  return PLAN_JAN_2027[dayNumber - 1];
}

export function getDaysByPhase(phaseId: PhaseId): readonly WorkoutDay[] {
  return PLAN_JAN_2027.filter((day) => day.phaseId === phaseId);
}

export function getPhaseById(phaseId: PhaseId): WeekPhase {
  return WEEK_PHASES_BY_ID[phaseId];
}

export function getAdjacentDates(date: string): {
  readonly prevDate: string | null;
  readonly nextDate: string | null;
} {
  const idx = PLAN_JAN_2027.findIndex((d) => d.date === date);
  if (idx === -1) return { prevDate: null, nextDate: null };
  return {
    prevDate: idx > 0 ? PLAN_JAN_2027[idx - 1].date : null,
    nextDate: idx < PLAN_JAN_2027.length - 1 ? PLAN_JAN_2027[idx + 1].date : null,
  };
}

/**
 * Returns the nearest valid January 2027 date using plain YYYY-MM-DD comparison
 * (no UTC Date parsing drift) plus an optional friendly notice label.
 */
export function resolveDefaultPlanDate(localIsoDate: string): {
  readonly date: string;
  readonly notice: string | null;
} {
  if (localIsoDate < PROGRAM_START_DATE) {
    return { date: PROGRAM_START_DATE, notice: 'Previewing Day 1 · Fri, Jan 1' };
  }
  if (localIsoDate > PROGRAM_END_DATE) {
    return { date: PROGRAM_END_DATE, notice: 'Program complete · Viewing Day 31' };
  }
  return { date: localIsoDate, notice: null };
}

/** Applies a saved CustomDayOverride (remixed archetype/title/blocks) onto a base WorkoutDay. */
export function applyDayOverride(
  day: WorkoutDay,
  override?: CustomDayOverride,
): WorkoutDay {
  if (!override) return day;
  return {
    ...day,
    archetypeId: override.remixedArchetypeId ?? day.archetypeId,
    title: override.remixedTitle ?? day.title,
    blocks: override.remixedBlocks ?? day.blocks,
  };
}

/** Computes the deduplicated equipment list required for a day in the active profile. */
export function getRequiredEquipmentForDay(
  day: WorkoutDay,
  profile: EquipmentProfile,
  slotSwaps?: Readonly<Record<string, string>>,
  checkInTier: CheckInTier = 'green',
): readonly EquipmentItemId[] {
  const items = new Set<EquipmentItemId>();
  for (const block of day.blocks) {
    for (const slot of block.exercises) {
      const { exercise } = resolveSlotExercise(slot, profile, slotSwaps, checkInTier, EXERCISES);
      if (!exercise) continue;
      for (const eq of exercise.equipment) {
        if (eq !== 'none') items.add(eq);
      }
    }
  }
  if (items.size === 0) {
    return ['none'];
  }
  return Array.from(items);
}

export {
  ARCHETYPES,
  ARCHETYPE_LIST,
  EQUIPMENT_LABELS,
  EQUIPMENT_PROFILES,
  EQUIPMENT_PROFILE_MAP,
  EXERCISES,
  EXERCISE_LIST,
  HR_ZONES,
  HR_ZONE_LIST,
  INTENSITY_PRESETS,
  SAFETY_GUIDE,
  getExerciseById,
};
