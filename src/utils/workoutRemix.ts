import { ARCHETYPES, OPTIONAL_ONLY_EQUIPMENT } from '../data/archetypes';
import { EXERCISE_LIST, EXERCISES, getExerciseById } from '../data/exercises';
import type { CustomDayOverride, RemixConfig } from '../types/store';
import type {
  ArchetypeId,
  BlockExercise,
  BodyRegion,
  CheckInTier,
  EquipmentProfile,
  Exercise,
  ExerciseCategory,
  ExerciseId,
  HeartRateZone,
  IntensityLevel,
  WorkoutBlock,
  WorkoutDay,
} from '../types/workout';

export interface BuildRemixOptions {
  /** Optional deterministic seed for reproducible tests. Defaults to CSPRNG. */
  readonly seed?: number;
  readonly checkInTier?: CheckInTier;
}

type Rng = () => number;

/** Unbiased cryptographic random uint32 using Web Crypto when available. */
export function getRandomUint32(): number {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0];
}

function createMulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createRng(seed?: number): Rng {
  if (seed !== undefined) {
    return createMulberry32(seed);
  }
  return () => getRandomUint32() / 4294967296;
}

function shuffleCopy<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function isPrimarySafeExercise(ex: Exercise): boolean {
  if (ex.wristLoad !== 'none') return false;
  return ex.equipment.every((eq) => !OPTIONAL_ONLY_EQUIPMENT.has(eq));
}

function matchesFilter(
  ex: Exercise,
  profile: EquipmentProfile,
  noFloor: boolean,
  checkInTier: CheckInTier,
  categories: readonly ExerciseCategory[],
  regionHint?: BodyRegion,
  excludeIds?: ReadonlySet<ExerciseId>,
): boolean {
  if (!isPrimarySafeExercise(ex)) return false;
  if (!ex.profiles.includes(profile)) return false;
  if (!categories.includes(ex.category)) return false;
  if (noFloor && ex.floorTransition) return false;
  if (
    checkInTier === 'amber' &&
    (ex.braceComfortTier === 'green-only' || ex.greenOnly === true)
  ) {
    return false;
  }
  if (regionHint && !ex.bodyRegions.includes(regionHint)) return false;
  if (excludeIds?.has(ex.id)) return false;
  return true;
}

function pickExerciseForProfile(
  rng: Rng,
  profile: EquipmentProfile,
  noFloor: boolean,
  checkInTier: CheckInTier,
  categories: readonly ExerciseCategory[],
  usedIds: Set<ExerciseId>,
  lastRegion: BodyRegion | undefined,
  regionHint?: BodyRegion,
  preferredId?: ExerciseId,
  reservedIds?: ReadonlySet<ExerciseId>,
): Exercise {
  if (preferredId) {
    const pref = getExerciseById(preferredId);
    if (pref && !usedIds.has(pref.id) && matchesFilter(pref, profile, noFloor, checkInTier, categories)) {
      usedIds.add(pref.id);
      return pref;
    }
  }

  const avoidIds = new Set<ExerciseId>(usedIds);
  if (reservedIds) {
    for (const id of reservedIds) avoidIds.add(id);
  }

  // Pass 1: unused (and not reserved for a later fixed slot), matching region hint, different from previous region.
  const pass1 = EXERCISE_LIST.filter(
    (ex) =>
      matchesFilter(ex, profile, noFloor, checkInTier, categories, regionHint, avoidIds) &&
      (!lastRegion || ex.bodyRegions[0] !== lastRegion),
  );
  if (pass1.length > 0) {
    const chosen = shuffleCopy(pass1, rng)[0];
    usedIds.add(chosen.id);
    return chosen;
  }

  // Pass 2: unused (and not reserved) with region hint.
  const pass2 = EXERCISE_LIST.filter((ex) =>
    matchesFilter(ex, profile, noFloor, checkInTier, categories, regionHint, avoidIds),
  );
  if (pass2.length > 0) {
    const chosen = shuffleCopy(pass2, rng)[0];
    usedIds.add(chosen.id);
    return chosen;
  }

  // Pass 3: unused (and not reserved) in any requested category.
  const pass3 = EXERCISE_LIST.filter((ex) =>
    matchesFilter(ex, profile, noFloor, checkInTier, categories, undefined, avoidIds),
  );
  if (pass3.length > 0) {
    const chosen = shuffleCopy(pass3, rng)[0];
    usedIds.add(chosen.id);
    return chosen;
  }

  // Pass 3b: unused in session even if reserved for a later slot, before allowing any duplicate.
  if (reservedIds && reservedIds.size > 0) {
    const pass3b = EXERCISE_LIST.filter((ex) =>
      matchesFilter(ex, profile, noFloor, checkInTier, categories, undefined, usedIds),
    );
    if (pass3b.length > 0) {
      const chosen = shuffleCopy(pass3b, rng)[0];
      usedIds.add(chosen.id);
      return chosen;
    }
  }

  // Pass 4: entire compatible pool is exhausted; prefer fixedId if compatible, else shuffle compatible pool.
  if (preferredId) {
    const pref = getExerciseById(preferredId);
    if (pref && matchesFilter(pref, profile, noFloor, checkInTier, categories)) {
      usedIds.add(pref.id);
      return pref;
    }
  }
  const pass4 = EXERCISE_LIST.filter((ex) =>
    matchesFilter(ex, profile, noFloor, checkInTier, categories),
  );
  if (pass4.length > 0) {
    const chosen = shuffleCopy(pass4, rng)[0];
    usedIds.add(chosen.id);
    return chosen;
  }

  // Pass 5: guaranteed universal fallback in requested category ignoring region/floor.
  const pass5 = EXERCISE_LIST.filter(
    (ex) => isPrimarySafeExercise(ex) && ex.profiles.includes(profile) && categories.includes(ex.category),
  );
  const chosen = pass5[0] ?? EXERCISES['ca-walk-easy'];
  usedIds.add(chosen.id);
  return chosen;
}

function resolveCrossProfileId(
  chosen: Exercise,
  targetProfile: EquipmentProfile,
  noFloor: boolean,
  checkInTier: CheckInTier,
): ExerciseId {
  if (chosen.profiles.includes(targetProfile)) {
    return chosen.id;
  }
  for (const swapId of chosen.swapPool) {
    const swap = getExerciseById(swapId);
    if (
      swap &&
      isPrimarySafeExercise(swap) &&
      swap.profiles.includes(targetProfile) &&
      (!noFloor || !swap.floorTransition) &&
      (checkInTier !== 'amber' || swap.braceComfortTier === 'all')
    ) {
      return swap.id;
    }
  }
  const sameCategory = EXERCISE_LIST.find(
    (ex) =>
      isPrimarySafeExercise(ex) &&
      ex.profiles.includes(targetProfile) &&
      ex.category === chosen.category &&
      (!noFloor || !ex.floorTransition) &&
      (checkInTier !== 'amber' || ex.braceComfortTier === 'all'),
  );
  if (sameCategory) return sameCategory.id;
  const fallback = EXERCISE_LIST.find(
    (ex) =>
      isPrimarySafeExercise(ex) &&
      ex.profiles.includes(targetProfile) &&
      ex.category === chosen.category,
  );
  return fallback?.id ?? 'ca-walk-easy';
}

interface SlotBlueprint {
  readonly key: string;
  readonly categories: readonly ExerciseCategory[];
  readonly regionHint?: BodyRegion;
  readonly workSec: number;
  readonly restSec: number;
  readonly reps: string;
  readonly fixedId?: ExerciseId;
}

interface BlockBlueprint {
  readonly key: string;
  readonly label: string;
  readonly kind: WorkoutBlock['kind'];
  readonly timingMode: WorkoutBlock['timingMode'];
  readonly durationSec: number;
  readonly hrZone: HeartRateZone;
  readonly hrZoneMax?: HeartRateZone;
  readonly rpeTarget: string;
  readonly talkTest: string;
  readonly rounds: number;
  readonly transitionSec: number;
  readonly summary: string;
  readonly slots: readonly SlotBlueprint[];
}

const WARMUP_360: BlockBlueprint = {
  key: 'wu',
  label: 'Warm-Up',
  kind: 'warmup',
  timingMode: 'flow',
  durationSec: 360,
  hrZone: 1,
  hrZoneMax: 2,
  rpeTarget: '3 to 4',
  talkTest: 'Full easy sentences',
  rounds: 1,
  transitionSec: 0,
  summary: 'Gentle joint prep and pulse lift with empty hands.',
  slots: [
    { key: '1', categories: ['mobility'], workSec: 80, restSec: 10, reps: 'Flow', fixedId: 'mo-cat-cow-stand' },
    { key: '2', categories: ['mobility'], workSec: 80, restSec: 10, reps: 'Flow / leg', fixedId: 'mo-leg-swings' },
    { key: '3', categories: ['mobility'], workSec: 80, restSec: 10, reps: 'Flow', fixedId: 'mo-arm-circles' },
    { key: '4', categories: ['cardio'], workSec: 80, restSec: 10, reps: 'Easy pace', fixedId: 'ca-walk-easy' },
  ],
};

const COOLDOWN_300: BlockBlueprint = {
  key: 'cd',
  label: 'Cooldown & Elevation',
  kind: 'cooldown',
  timingMode: 'flow',
  durationSec: 300,
  hrZone: 1,
  rpeTarget: '1 to 2',
  talkTest: 'Slow calm breaths',
  rounds: 1,
  transitionSec: 0,
  summary: 'Unhurried wrist-free stretching ending with wrist elevation.',
  slots: [
    { key: '1', categories: ['mobility'], regionHint: 'hamstrings-glutes', workSec: 80, restSec: 10, reps: 'Hold / leg', fixedId: 'mo-figure4-seat' },
    { key: '2', categories: ['mobility'], regionHint: 'quads-glutes', workSec: 80, restSec: 10, reps: 'Hold / leg', fixedId: 'mo-quad-elevated' },
    { key: '3', categories: ['mobility'], workSec: 120, restSec: 0, reps: '2 min calm', fixedId: 'mo-breath-elevate' },
  ],
};

const COOLDOWN_360: BlockBlueprint = {
  ...COOLDOWN_300,
  durationSec: 360,
  slots: [
    { key: '1', categories: ['mobility'], workSec: 70, restSec: 10, reps: 'Hold / leg', fixedId: 'mo-figure4-seat' },
    { key: '2', categories: ['mobility'], workSec: 70, restSec: 10, reps: 'Hold / leg', fixedId: 'mo-hamstring-seat' },
    { key: '3', categories: ['mobility'], workSec: 70, restSec: 10, reps: 'Hold / leg', fixedId: 'mo-calf-wall' },
    { key: '4', categories: ['mobility'], workSec: 120, restSec: 0, reps: '2 min calm', fixedId: 'mo-breath-elevate' },
  ],
};

/** Every archetype template sums strictly to 2700 seconds (45:00). */
const ARCHETYPE_TEMPLATES: Readonly<Record<ArchetypeId, readonly BlockBlueprint[]>> = {
  'lower-drive': [
    WARMUP_360,
    {
      key: 'a',
      label: 'Primary Strength A',
      kind: 'superset',
      timingMode: 'sets-guided',
      durationSec: 630,
      hrZone: 2,
      hrZoneMax: 3,
      rpeTarget: '7 to 8',
      talkTest: 'Short phrases',
      rounds: 3,
      transitionSec: 30,
      summary: 'Quad-focused squat paired with posterior-chain hinge or bridge.',
      slots: [
        { key: '1', categories: ['lower'], regionHint: 'quads-glutes', workSec: 50, restSec: 50, reps: '8 to 10' },
        { key: '2', categories: ['lower'], regionHint: 'hamstrings-glutes', workSec: 50, restSec: 50, reps: '8 to 10' },
      ],
    },
    {
      key: 'b',
      label: 'Primary Strength B',
      kind: 'superset',
      timingMode: 'sets-guided',
      durationSec: 630,
      hrZone: 3,
      rpeTarget: '7 to 8',
      talkTest: 'Short phrases',
      rounds: 3,
      transitionSec: 30,
      summary: 'Single-leg stability paired with hamstring or hip-strength control.',
      slots: [
        { key: '1', categories: ['lower'], regionHint: 'quads-glutes', workSec: 50, restSec: 50, reps: '8 to 10' },
        { key: '2', categories: ['lower'], regionHint: 'hamstrings-glutes', workSec: 50, restSec: 50, reps: '10 to 12' },
      ],
    },
    {
      key: 'c',
      label: 'Accessory & Calves',
      kind: 'strength',
      timingMode: 'sets-guided',
      durationSec: 480,
      hrZone: 2,
      rpeTarget: '7',
      talkTest: 'Conversational',
      rounds: 3,
      transitionSec: 30,
      summary: 'Outer glutes and calf endurance with crisp pauses.',
      slots: [
        { key: '1', categories: ['lower'], regionHint: 'hamstrings-glutes', workSec: 45, restSec: 30, reps: '12 to 15' },
        { key: '2', categories: ['lower'], regionHint: 'calves', workSec: 45, restSec: 30, reps: '12 to 15' },
      ],
    },
    {
      key: 'd',
      label: 'Core Finisher',
      kind: 'core',
      timingMode: 'interval',
      durationSec: 300,
      hrZone: 2,
      rpeTarget: '7',
      talkTest: 'Steady breaths',
      rounds: 3,
      transitionSec: 0,
      summary: 'Wrist-free trunk stability to close out leg day.',
      slots: [
        { key: '1', categories: ['core'], workSec: 35, restSec: 15, reps: 'Controlled' },
        { key: '2', categories: ['core'], workSec: 35, restSec: 15, reps: 'Controlled' },
      ],
    },
    COOLDOWN_300,
  ],

  'steady-pulse': [
    WARMUP_360,
    {
      key: 'a',
      label: 'Aerobic Engine A',
      kind: 'steady-cardio',
      timingMode: 'interval',
      durationSec: 900,
      hrZone: 2,
      hrZoneMax: 3,
      rpeTarget: '5 to 6',
      talkTest: 'Conversational and steady',
      rounds: 5,
      transitionSec: 50,
      summary: 'Five smooth Zone 2 cruise blocks with brief posture resets.',
      slots: [
        { key: '1', categories: ['cardio'], workSec: 150, restSec: 20, reps: 'Steady Z2' },
      ],
    },
    {
      key: 'b',
      label: 'Aerobic Engine B',
      kind: 'steady-cardio',
      timingMode: 'interval',
      durationSec: 840,
      hrZone: 3,
      hrZoneMax: 3,
      rpeTarget: '6 to 7',
      talkTest: 'Short phrases',
      rounds: 4,
      transitionSec: 40,
      summary: 'Four rhythmic tempo cruises on a second low-impact modality.',
      slots: [
        { key: '1', categories: ['cardio'], workSec: 180, restSec: 20, reps: 'Steady Z2 to Z3' },
      ],
    },
    {
      key: 'c',
      label: 'Posture & Core',
      kind: 'core',
      timingMode: 'interval',
      durationSec: 300,
      hrZone: 2,
      rpeTarget: '6',
      talkTest: 'Steady breaths',
      rounds: 3,
      transitionSec: 0,
      summary: 'Quick trunk and upper-back balance after cardio.',
      slots: [
        { key: '1', categories: ['posture'], workSec: 35, restSec: 15, reps: '10 slow' },
        { key: '2', categories: ['core'], workSec: 35, restSec: 15, reps: 'Controlled' },
      ],
    },
    COOLDOWN_300,
  ],

  'single-side-strong': [
    WARMUP_360,
    {
      key: 'a',
      label: 'Left-Side Push & Pull',
      kind: 'superset',
      timingMode: 'sets-guided',
      durationSec: 630,
      hrZone: 2,
      rpeTarget: '7 to 8',
      talkTest: 'Conversational',
      rounds: 3,
      transitionSec: 30,
      summary: 'Left-arm unilateral pressing and rowing with slow 3s lowering for cross-education.',
      slots: [
        { key: '1', categories: ['upper-left'], workSec: 50, restSec: 50, reps: '8 to 10 (L)' },
        { key: '2', categories: ['upper-left'], regionHint: 'posture-upper-back', workSec: 50, restSec: 50, reps: '8 to 10 (L)' },
      ],
    },
    {
      key: 'b',
      label: 'Shoulders & Bilateral Posture',
      kind: 'superset',
      timingMode: 'sets-guided',
      durationSec: 630,
      hrZone: 2,
      hrZoneMax: 3,
      rpeTarget: '7',
      talkTest: 'Conversational',
      rounds: 3,
      transitionSec: 30,
      summary: 'Left-arm shoulder strength paired with unloaded bilateral scapular control.',
      slots: [
        { key: '1', categories: ['upper-left'], workSec: 50, restSec: 50, reps: '10 (L)' },
        { key: '2', categories: ['posture'], workSec: 50, restSec: 50, reps: '10 to 12' },
      ],
    },
    {
      key: 'c',
      label: 'Left-Arm Accessory & Back',
      kind: 'strength',
      timingMode: 'sets-guided',
      durationSec: 480,
      hrZone: 2,
      rpeTarget: '7',
      talkTest: 'Steady breaths',
      rounds: 3,
      transitionSec: 30,
      summary: 'Focused left-arm work and unloaded posture balance.',
      slots: [
        { key: '1', categories: ['upper-left'], workSec: 45, restSec: 30, reps: '10 to 12 (L)' },
        { key: '2', categories: ['posture', 'upper-left'], workSec: 45, restSec: 30, reps: '10 to 12' },
      ],
    },
    {
      key: 'd',
      label: 'Anti-Rotation Core',
      kind: 'core',
      timingMode: 'interval',
      durationSec: 300,
      hrZone: 2,
      rpeTarget: '7',
      talkTest: 'Steady breaths',
      rounds: 3,
      transitionSec: 0,
      summary: 'Keep right fingers soft and open through every trunk hold.',
      slots: [
        { key: '1', categories: ['core'], workSec: 35, restSec: 15, reps: 'Controlled' },
        { key: '2', categories: ['core'], workSec: 35, restSec: 15, reps: 'Controlled' },
      ],
    },
    COOLDOWN_300,
  ],

  'climb-surge': [
    {
      ...WARMUP_360,
      durationSec: 420,
      slots: WARMUP_360.slots.map((s) => ({ ...s, workSec: 90, restSec: 15 })),
    },
    {
      key: 'a',
      label: 'Threshold Climb A',
      kind: 'intervals',
      timingMode: 'interval',
      durationSec: 780,
      hrZone: 3,
      hrZoneMax: 4,
      rpeTarget: '7 to 8',
      talkTest: 'A few words at a time',
      rounds: 6,
      transitionSec: 30,
      summary: 'Six rolling 90s climbs with 35s easy recovery spins or walks.',
      slots: [
        { key: '1', categories: ['cardio'], workSec: 90, restSec: 35, reps: 'Climb Z3 to Z4' },
      ],
    },
    {
      key: 'b',
      label: 'Threshold Surge B',
      kind: 'intervals',
      timingMode: 'interval',
      durationSec: 780,
      hrZone: 4,
      hrZoneMax: 4,
      rpeTarget: '8',
      talkTest: 'A few words at a time',
      rounds: 6,
      transitionSec: 30,
      summary: 'Six sustained surges keeping right wrist relaxed and elevated near ribs.',
      slots: [
        { key: '1', categories: ['cardio'], workSec: 90, restSec: 35, reps: 'Hold Z4' },
      ],
    },
    {
      key: 'c',
      label: 'Flush & Core',
      kind: 'core',
      timingMode: 'interval',
      durationSec: 360,
      hrZone: 2,
      rpeTarget: '6',
      talkTest: 'Short phrases',
      rounds: 3,
      transitionSec: 0,
      summary: 'Bring breathing down with controlled wrist-free trunk work.',
      slots: [
        { key: '1', categories: ['core'], workSec: 40, restSec: 20, reps: 'Controlled' },
        { key: '2', categories: ['core'], workSec: 40, restSec: 20, reps: 'Controlled' },
      ],
    },
    COOLDOWN_360,
  ],

  'engine-core': [
    WARMUP_360,
    {
      key: 'a',
      label: 'Posterior Power Pair',
      kind: 'superset',
      timingMode: 'sets-guided',
      durationSec: 600,
      hrZone: 2,
      hrZoneMax: 3,
      rpeTarget: '7',
      talkTest: 'Short phrases',
      rounds: 3,
      transitionSec: 60,
      summary: 'Glutes and hamstrings paired with strong anti-extension core.',
      slots: [
        { key: '1', categories: ['lower'], regionHint: 'hamstrings-glutes', workSec: 50, restSec: 40, reps: '10 to 12' },
        { key: '2', categories: ['core'], workSec: 50, restSec: 40, reps: 'Controlled' },
      ],
    },
    {
      key: 'b',
      label: 'Engine Interval Pod',
      kind: 'intervals',
      timingMode: 'interval',
      durationSec: 600,
      hrZone: 3,
      hrZoneMax: 4,
      rpeTarget: '7 to 8',
      talkTest: 'Short phrases',
      rounds: 3,
      transitionSec: 60,
      summary: 'Low-impact cardio bursts alternated with brisk leg conditioning.',
      slots: [
        { key: '1', categories: ['cardio'], workSec: 45, restSec: 15, reps: 'Crisp Z3 to Z4' },
        { key: '2', categories: ['lower'], regionHint: 'quads-glutes', workSec: 45, restSec: 15, reps: 'Steady' },
        { key: '3', categories: ['cardio'], workSec: 45, restSec: 15, reps: 'Crisp Z3 to Z4' },
      ],
    },
    {
      key: 'c',
      label: 'Trunk Stability Trio',
      kind: 'core',
      timingMode: 'interval',
      durationSec: 540,
      hrZone: 2,
      hrZoneMax: 3,
      rpeTarget: '7',
      talkTest: 'Steady breaths',
      rounds: 3,
      transitionSec: 45,
      summary: 'Three-angle core circuit with zero hand or right-forearm loading.',
      slots: [
        { key: '1', categories: ['core'], workSec: 40, restSec: 15, reps: 'Controlled' },
        { key: '2', categories: ['core'], workSec: 40, restSec: 15, reps: 'Controlled' },
        { key: '3', categories: ['posture'], workSec: 40, restSec: 15, reps: '10 slow' },
      ],
    },
    {
      key: 'd',
      label: 'Crisp Engine Finisher',
      kind: 'finisher',
      timingMode: 'interval',
      durationSec: 300,
      hrZone: 4,
      rpeTarget: '8',
      talkTest: 'A few words',
      rounds: 3,
      transitionSec: 0,
      summary: 'Short grounded push to finish strong without wrist impact.',
      slots: [
        { key: '1', categories: ['cardio'], workSec: 35, restSec: 15, reps: 'Fast & grounded' },
        { key: '2', categories: ['cardio'], workSec: 35, restSec: 15, reps: 'Fast & grounded' },
      ],
    },
    COOLDOWN_300,
  ],

  'stride-spark': [
    WARMUP_360,
    {
      key: 'a',
      label: 'Pod 1: Lower & Spark',
      kind: 'circuit',
      timingMode: 'interval',
      durationSec: 660,
      hrZone: 3,
      hrZoneMax: 4,
      rpeTarget: '7 to 8',
      talkTest: 'Short phrases',
      rounds: 3,
      transitionSec: 30,
      summary: 'Fast-moving leg, cardio, and core rotation.',
      slots: [
        { key: '1', categories: ['lower'], regionHint: 'quads-glutes', workSec: 45, restSec: 25, reps: 'Steady' },
        { key: '2', categories: ['cardio'], workSec: 45, restSec: 25, reps: 'Brisk Z3 to Z4' },
        { key: '3', categories: ['core'], workSec: 45, restSec: 25, reps: 'Controlled' },
      ],
    },
    {
      key: 'b',
      label: 'Pod 2: Left-Side & Posterior',
      kind: 'circuit',
      timingMode: 'interval',
      durationSec: 660,
      hrZone: 3,
      hrZoneMax: 4,
      rpeTarget: '7 to 8',
      talkTest: 'Short phrases',
      rounds: 3,
      transitionSec: 30,
      summary: 'Left-arm strength paired with glutes and unloaded posture.',
      slots: [
        { key: '1', categories: ['upper-left'], workSec: 45, restSec: 25, reps: '8 to 10 (L)' },
        { key: '2', categories: ['lower'], regionHint: 'hamstrings-glutes', workSec: 45, restSec: 25, reps: '10 to 12' },
        { key: '3', categories: ['posture'], workSec: 45, restSec: 25, reps: '10 slow' },
      ],
    },
    {
      key: 'c',
      label: 'Pod 3: Bright Finish',
      kind: 'circuit',
      timingMode: 'interval',
      durationSec: 660,
      hrZone: 4,
      hrZoneMax: 5,
      rpeTarget: '8 to 8.5',
      talkTest: 'A few words',
      rounds: 3,
      transitionSec: 30,
      summary: 'Peak low-impact surges alternating with steady core resets.',
      slots: [
        { key: '1', categories: ['cardio'], workSec: 45, restSec: 25, reps: 'Push Z4' },
        { key: '2', categories: ['cardio'], workSec: 45, restSec: 25, reps: 'Push Z4' },
        { key: '3', categories: ['core'], workSec: 45, restSec: 25, reps: 'Controlled' },
      ],
    },
    COOLDOWN_360,
  ],

  'reset-flow': [
    {
      ...WARMUP_360,
      durationSec: 420,
      slots: WARMUP_360.slots.map((s) => ({ ...s, workSec: 90, restSec: 15 })),
    },
    {
      key: 'a',
      label: 'Easy Aerobic Flush',
      kind: 'steady-cardio',
      timingMode: 'steady',
      durationSec: 900,
      hrZone: 1,
      hrZoneMax: 2,
      rpeTarget: '3 to 4',
      talkTest: 'Full easy sentences',
      rounds: 1,
      transitionSec: 60,
      summary: 'Calm circulation boost to clear soreness without strain.',
      slots: [
        { key: '1', categories: ['cardio'], workSec: 840, restSec: 0, reps: '14 min easy' },
      ],
    },
    {
      key: 'b',
      label: 'Wrist-Free Mobility Flow',
      kind: 'mobility',
      timingMode: 'flow',
      durationSec: 600,
      hrZone: 1,
      rpeTarget: '2 to 3',
      talkTest: 'Relaxed breathing',
      rounds: 1,
      transitionSec: 0,
      summary: 'Five unhurried stretches for hips, spine, quads, and calves.',
      slots: [
        { key: '1', categories: ['mobility'], workSec: 100, restSec: 20, reps: 'Hold / side' },
        { key: '2', categories: ['mobility'], workSec: 100, restSec: 20, reps: 'Hold / side' },
        { key: '3', categories: ['mobility'], workSec: 100, restSec: 20, reps: 'Hold / side' },
        { key: '4', categories: ['mobility'], workSec: 100, restSec: 20, reps: 'Hold / side' },
        { key: '5', categories: ['mobility'], workSec: 100, restSec: 20, reps: 'Hold / side' },
      ],
    },
    {
      key: 'c',
      label: 'Gentle Posture & Activation',
      kind: 'posture',
      timingMode: 'flow',
      durationSec: 420,
      hrZone: 1,
      rpeTarget: '3',
      talkTest: 'Easy sentences',
      rounds: 2,
      transitionSec: 30,
      summary: 'Light shoulder-blade and trunk wake-up with zero load.',
      slots: [
        { key: '1', categories: ['posture'], workSec: 45, restSec: 20, reps: 'Slow 8 to 10' },
        { key: '2', categories: ['posture'], workSec: 45, restSec: 20, reps: 'Slow 8 to 10' },
        { key: '3', categories: ['core'], workSec: 45, restSec: 20, reps: 'Easy control' },
      ],
    },
    {
      ...COOLDOWN_360,
      slots: [
        { key: '1', categories: ['mobility'], workSec: 80, restSec: 10, reps: 'Soft hold', fixedId: 'mo-chest-open' },
        { key: '2', categories: ['mobility'], workSec: 80, restSec: 10, reps: 'Soft hold', fixedId: 'mo-tspine-seat' },
        { key: '3', categories: ['mobility'], workSec: 180, restSec: 0, reps: '3 min calm', fixedId: 'mo-breath-elevate' },
      ],
    },
  ],
};

function adjustSlotForIntensity(
  block: BlockBlueprint,
  workSec: number,
  restSec: number,
  intensity: IntensityLevel,
): { workSec: number; restSec: number } {
  if (
    intensity === 'standard' ||
    block.timingMode === 'steady' ||
    block.timingMode === 'flow' ||
    block.kind === 'warmup' ||
    block.kind === 'cooldown'
  ) {
    return { workSec, restSec };
  }
  if (intensity === 'gentle' && restSec > 0 && workSec >= 30) {
    const shift = Math.min(workSec - 20, Math.max(5, Math.round((workSec * 0.15) / 5) * 5));
    return { workSec: workSec - shift, restSec: restSec + shift };
  }
  if (intensity === 'spicy' && restSec >= 20 && workSec >= 25) {
    const shift = Math.min(restSec - 10, Math.max(5, Math.round((restSec * 0.2) / 5) * 5));
    return { workSec: workSec + shift, restSec: restSec - shift };
  }
  return { workSec, restSec };
}

function clampHrForIntensity(
  zone: HeartRateZone,
  intensity: IntensityLevel,
  checkInTier: CheckInTier,
): HeartRateZone {
  if (intensity === 'gentle' || checkInTier === 'amber') {
    return Math.min(zone, 3) as HeartRateZone;
  }
  return zone;
}

/**
 * Builds a fresh, strictly wrist-safe 45-minute (2700s) set of WorkoutBlocks
 * matching RemixViewProps['onBuildRemix']. Honors pinnedSlotIds when provided.
 */
export function buildRemixedWorkout(
  config: RemixConfig,
  baseDay: WorkoutDay,
  currentBlocks?: readonly WorkoutBlock[],
  options?: BuildRemixOptions,
): readonly WorkoutBlock[] {
  const rng = createRng(options?.seed);
  const checkInTier: CheckInTier = options?.checkInTier ?? 'green';
  const pinnedSet = new Set(config.pinnedSlotIds);
  const sourceBlocks = currentBlocks ?? baseDay.blocks;

  const pinnedBySlotId = new Map<string, BlockExercise>();
  for (const blk of sourceBlocks) {
    for (const slot of blk.exercises) {
      if (pinnedSet.has(slot.slotId)) {
        pinnedBySlotId.set(slot.slotId, slot);
      }
    }
  }

  const template = ARCHETYPE_TEMPLATES[config.archetypeId];
  const usedExerciseIds = new Set<ExerciseId>();
  let lastRegion: BodyRegion | undefined;

  // Reserve pinned IDs first so shuffled slots avoid duplicates.
  for (const pinnedSlot of pinnedBySlotId.values()) {
    const pinnedId = pinnedSlot.exerciseByProfile[config.equipmentProfile];
    if (pinnedId) usedExerciseIds.add(pinnedId);
  }

  const dateTag = config.targetDate.slice(-2);

  // Pre-reserve upcoming fixed anchor IDs (e.g. cooldown stretches & breath elevation)
  // so earlier shuffled blocks pick distinct exercises instead of stealing them.
  const reservedFixedCounts = new Map<ExerciseId, number>();
  template.forEach((bp, bIdx) => {
    const blockId = `rmx-${dateTag}-${config.archetypeId}-${bp.key}`;
    bp.slots.forEach((sb, sIdx) => {
      if (!sb.fixedId) return;
      const slotId = `${blockId}-s${sb.key}`;
      const positionalSource =
        sourceBlocks.length === template.length ? sourceBlocks[bIdx]?.exercises[sIdx] : undefined;
      const isPinned =
        pinnedBySlotId.has(slotId) || Boolean(positionalSource && pinnedSet.has(positionalSource.slotId));
      if (isPinned) return;
      const fixedEx = getExerciseById(sb.fixedId);
      if (fixedEx && matchesFilter(fixedEx, config.equipmentProfile, config.noFloorTransitions, checkInTier, sb.categories)) {
        reservedFixedCounts.set(sb.fixedId, (reservedFixedCounts.get(sb.fixedId) ?? 0) + 1);
      }
    });
  });

  const releaseFixedReservation = (id?: ExerciseId): void => {
    if (!id) return;
    const count = reservedFixedCounts.get(id) ?? 0;
    if (count <= 1) {
      reservedFixedCounts.delete(id);
    } else {
      reservedFixedCounts.set(id, count - 1);
    }
  };

  return template.map((bp, bIdx) => {
    const blockId = `rmx-${dateTag}-${config.archetypeId}-${bp.key}`;
    const exercises: BlockExercise[] = bp.slots.map((sb, sIdx) => {
      const slotId = `${blockId}-s${sb.key}`;
      const positionalSource =
        sourceBlocks.length === template.length ? sourceBlocks[bIdx]?.exercises[sIdx] : undefined;
      const existingPinned =
        pinnedBySlotId.get(slotId) ??
        (positionalSource && pinnedSet.has(positionalSource.slotId) ? positionalSource : undefined);
      const timing = adjustSlotForIntensity(bp, sb.workSec, sb.restSec, config.intensity);

      if (existingPinned) {
        const pinnedEx = getExerciseById(
          existingPinned.exerciseByProfile[config.equipmentProfile],
        );
        if (
          pinnedEx &&
          pinnedEx.wristLoad === 'none' &&
          pinnedEx.profiles.includes(config.equipmentProfile) &&
          sb.categories.includes(pinnedEx.category) &&
          (!config.noFloorTransitions || !pinnedEx.floorTransition) &&
          (checkInTier !== 'amber' || pinnedEx.braceComfortTier === 'all')
        ) {
          usedExerciseIds.add(pinnedEx.id);
          lastRegion = pinnedEx.bodyRegions[0];
          return {
            ...existingPinned,
            slotId,
            workSec: timing.workSec,
            restSec: timing.restSec,
          };
        }
      }

      releaseFixedReservation(sb.fixedId);
      const reservedIds = reservedFixedCounts.size > 0 ? new Set(reservedFixedCounts.keys()) : undefined;

      const chosen = pickExerciseForProfile(
        rng,
        config.equipmentProfile,
        config.noFloorTransitions,
        checkInTier,
        sb.categories,
        usedExerciseIds,
        lastRegion,
        sb.regionHint,
        sb.fixedId,
        reservedIds,
      );
      lastRegion = chosen.bodyRegions[0];

      const exerciseByProfile: Record<EquipmentProfile, ExerciseId> = {
        'full-gym': resolveCrossProfileId(chosen, 'full-gym', config.noFloorTransitions, checkInTier),
        'compact-studio': resolveCrossProfileId(chosen, 'compact-studio', config.noFloorTransitions, checkInTier),
        'home-minimal': resolveCrossProfileId(chosen, 'home-minimal', config.noFloorTransitions, checkInTier),
      };

      const isPerSide =
        chosen.category !== 'upper-left' &&
        chosen.loadingSide === 'lower-unilateral' &&
        (bp.timingMode === 'flow' || bp.timingMode === 'sets-guided') &&
        timing.workSec >= 40;

      return {
        slotId,
        exerciseByProfile,
        sets: bp.rounds,
        reps: sb.reps,
        workSec: timing.workSec,
        restSec: timing.restSec,
        tempo: chosen.tempo,
        isPerSide,
      };
    });

    const hrZone = clampHrForIntensity(bp.hrZone, config.intensity, checkInTier);
    const hrZoneMax = bp.hrZoneMax
      ? clampHrForIntensity(bp.hrZoneMax, config.intensity, checkInTier)
      : undefined;

    return {
      id: blockId,
      label: bp.label,
      kind: bp.kind,
      timingMode: bp.timingMode,
      durationSec: bp.durationSec,
      hrZone,
      hrZoneMax,
      rpeTarget:
        config.intensity === 'gentle'
          ? '5 to 6'
          : config.intensity === 'spicy' && bp.kind !== 'warmup' && bp.kind !== 'cooldown'
            ? '8 to 9'
            : bp.rpeTarget,
      talkTest: bp.talkTest,
      rounds: bp.rounds,
      transitionSec: bp.transitionSec,
      summary: bp.summary,
      exercises,
    };
  });
}

/** Convenience wrapper producing a ready-to-save CustomDayOverride. */
export function createRemixedOverride(
  config: RemixConfig,
  blocks: readonly WorkoutBlock[],
): CustomDayOverride {
  const meta = ARCHETYPES[config.archetypeId];
  return {
    date: config.targetDate,
    slotSwaps: {},
    remixedArchetypeId: config.archetypeId,
    remixedTitle: `${meta.name}: Custom Remix`,
    remixedBlocks: blocks,
    intensity: config.intensity,
  };
}

/** Returns all verified wrist-safe swap exercises matching the active profile. */
export function getAvailableSwapsForSlot(
  slot: BlockExercise,
  profile: EquipmentProfile,
  checkInTier: CheckInTier = 'green',
  excludeExerciseId?: ExerciseId,
): readonly Exercise[] {
  const baseId = slot.exerciseByProfile[profile];
  const base = getExerciseById(baseId);
  const candidateIds = new Set<ExerciseId>();

  if (slot.swapOptionIds) {
    for (const id of slot.swapOptionIds) candidateIds.add(id);
  }
  if (base) {
    for (const id of base.swapPool) candidateIds.add(id);
    if (base.amberSwapId) candidateIds.add(base.amberSwapId);
  }

  const results: Exercise[] = [];
  for (const id of candidateIds) {
    if (id === excludeExerciseId) continue;
    const ex = getExerciseById(id);
    if (!ex || ex.wristLoad !== 'none') continue;
    if (!ex.profiles.includes(profile)) continue;
    if (
      checkInTier === 'amber' &&
      (ex.braceComfortTier === 'green-only' || ex.greenOnly === true)
    ) {
      continue;
    }
    results.push(ex);
  }

  return results;
}
