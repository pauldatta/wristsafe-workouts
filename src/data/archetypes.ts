import type {
  ArchetypeId,
  ArchetypeMeta,
  EquipmentItemId,
  EquipmentProfile,
  EquipmentProfileMeta,
  HeartRateZone,
  HrZoneMeta,
  IntensityLevel,
} from '../types/workout';

export const ARCHETYPES: Readonly<Record<ArchetypeId, ArchetypeMeta>> = {
  'lower-drive': {
    id: 'lower-drive',
    name: 'Lower Drive',
    category: 'strength',
    subtitle: 'Heavy-feel legs, zero wrist load',
    focusSummary: 'Quads, glutes, hamstrings, and calves with controlled tempo and power.',
    primaryHrZone: 2,
    secondaryHrZone: 3,
    mediaFile: 'archetype-lower-drive.webp',
    defaultDayOfWeek: 'Mon',
  },
  'steady-pulse': {
    id: 'steady-pulse',
    name: 'Steady Pulse',
    category: 'cardio',
    subtitle: 'Smooth rhythm, steady engine',
    focusSummary: 'Low-impact aerobic base, smooth pacing, and calm heart-rate control.',
    primaryHrZone: 2,
    secondaryHrZone: 3,
    mediaFile: 'archetype-steady-pulse.webp',
    defaultDayOfWeek: 'Tue',
  },
  'single-side-strong': {
    id: 'single-side-strong',
    name: 'Single-Side Strong',
    category: 'strength',
    subtitle: 'One side lifts, both sides benefit',
    focusSummary: 'Left-arm unilateral strength paired with unloaded bilateral posture work.',
    primaryHrZone: 2,
    secondaryHrZone: 3,
    mediaFile: 'archetype-single-side-strong.webp',
    defaultDayOfWeek: 'Wed',
  },
  'climb-surge': {
    id: 'climb-surge',
    name: 'Climb & Surge',
    category: 'cardio',
    subtitle: 'Build the hill, hold the pace',
    focusSummary: 'Low-impact incline climbs and rolling threshold surges.',
    primaryHrZone: 3,
    secondaryHrZone: 4,
    mediaFile: 'archetype-climb-surge.webp',
    defaultDayOfWeek: 'Thu',
  },
  'engine-core': {
    id: 'engine-core',
    name: 'Engine & Core',
    category: 'hybrid',
    subtitle: 'Braced trunk, rolling intervals',
    focusSummary: 'Posterior-chain strength, wrist-free trunk stability, and crisp cardio bursts.',
    primaryHrZone: 3,
    secondaryHrZone: 4,
    mediaFile: 'archetype-engine-core.webp',
    defaultDayOfWeek: 'Fri',
  },
  'stride-spark': {
    id: 'stride-spark',
    name: 'Stride & Spark',
    category: 'hybrid',
    subtitle: 'Fast stations, bright finish',
    focusSummary: 'Energetic weekend mixed circuit blending legs, light left-arm work, posture, and surges.',
    primaryHrZone: 3,
    secondaryHrZone: 5,
    mediaFile: 'archetype-stride-spark.webp',
    defaultDayOfWeek: 'Sat',
  },
  'reset-flow': {
    id: 'reset-flow',
    name: 'Reset & Flow',
    category: 'recovery',
    subtitle: 'Loosen up, recharge for Monday',
    focusSummary: 'Easy aerobic flush, hip and thoracic mobility, breathwork, and wrist elevation.',
    primaryHrZone: 1,
    secondaryHrZone: 2,
    mediaFile: 'archetype-reset-flow.webp',
    defaultDayOfWeek: 'Sun',
  },
};

export const ARCHETYPE_LIST: readonly ArchetypeMeta[] = [
  ARCHETYPES['lower-drive'],
  ARCHETYPES['steady-pulse'],
  ARCHETYPES['single-side-strong'],
  ARCHETYPES['climb-surge'],
  ARCHETYPES['engine-core'],
  ARCHETYPES['stride-spark'],
  ARCHETYPES['reset-flow'],
];

/** Continuous half-open 5-zone model paired with RPE and talk-test cues. */
export const HR_ZONES: Readonly<Record<HeartRateZone, HrZoneMeta>> = {
  1: {
    zone: 1,
    code: 'Z1',
    label: 'Recovery',
    rangeLabel: '< 60% HRmax',
    rpeHint: 'RPE 1 to 3',
    talkTest: 'Full easy sentences',
    pointsPerMin: 1.0,
  },
  2: {
    zone: 2,
    code: 'Z2',
    label: 'Base',
    rangeLabel: '60 to < 70% HRmax',
    rpeHint: 'RPE 4 to 5',
    talkTest: 'Conversational and steady',
    pointsPerMin: 2.0,
  },
  3: {
    zone: 3,
    code: 'Z3',
    label: 'Tempo',
    rangeLabel: '70 to < 80% HRmax',
    rpeHint: 'RPE 6 to 7',
    talkTest: 'Short phrases only',
    pointsPerMin: 3.0,
  },
  4: {
    zone: 4,
    code: 'Z4',
    label: 'Threshold',
    rangeLabel: '80 to < 90% HRmax',
    rpeHint: 'RPE 8',
    talkTest: 'A few words at a time',
    pointsPerMin: 4.2,
  },
  5: {
    zone: 5,
    code: 'Z5',
    label: 'Peak',
    rangeLabel: '>= 90% HRmax',
    rpeHint: 'RPE 9 to 10',
    talkTest: 'Single words only',
    pointsPerMin: 5.5,
  },
};

export const HR_ZONE_LIST: readonly HrZoneMeta[] = [
  HR_ZONES[1],
  HR_ZONES[2],
  HR_ZONES[3],
  HR_ZONES[4],
  HR_ZONES[5],
];

export const EQUIPMENT_PROFILES: readonly EquipmentProfileMeta[] = [
  {
    id: 'full-gym',
    label: 'Full Gym',
    shortLabel: 'Full Gym',
    description:
      'Functional gym with dumbbells, kettlebells, adjustable cable station, benches, treadmill, elliptical, and spin bike.',
  },
  {
    id: 'compact-studio',
    label: 'Compact Studio',
    shortLabel: 'Compact',
    description:
      'Smaller studio with lighter dumbbells or kettlebells, bench, bands, mat, and quiet cardio. No heavy dropping or cables.',
  },
  {
    id: 'home-minimal',
    label: 'Home / Minimal',
    shortLabel: 'Home',
    description:
      'Bodyweight training with a mat, wall, sturdy chair or low step, and a bath towel. Zero machines or dumbbells required.',
  },
];

export const EQUIPMENT_PROFILE_MAP: Readonly<Record<EquipmentProfile, EquipmentProfileMeta>> = {
  'full-gym': EQUIPMENT_PROFILES[0],
  'compact-studio': EQUIPMENT_PROFILES[1],
  'home-minimal': EQUIPMENT_PROFILES[2],
};

export const EQUIPMENT_LABELS: Readonly<Record<EquipmentItemId, string>> = {
  none: 'Bodyweight only',
  mat: 'Exercise mat',
  bench: 'Adjustable bench',
  'chair-or-bench': 'Sturdy chair or bench',
  'step-box': 'Low sturdy step or box',
  'dumbbell-single': 'Single dumbbell (left hand)',
  'kettlebell-single': 'Single kettlebell (left hand)',
  'mini-band': 'Pre-looped fabric mini-band',
  'anchored-band': 'Pre-anchored resistance band',
  'foam-roller': 'Foam roller',
  'wall-or-rack': 'Wall or sturdy rack',
  towel: 'Bath or gym towel',
  'cable-tower': 'Adjustable cable station (D-handle)',
  'ankle-strap': 'Cable ankle strap (ankles only)',
  'pin-leg-press': 'Pin-loaded leg press (optional)',
  'pin-leg-ext': 'Leg extension machine (optional)',
  'pin-leg-curl': 'Seated leg curl machine (optional)',
  'pin-hip-machine': 'Hip abduction machine (optional)',
  'pin-chest-press-iso': 'Iso-lateral chest press (optional)',
  'pin-row-chest-supp': 'Chest-supported row machine (optional)',
  'back-ext-45': '45-degree back extension (optional)',
  treadmill: 'Treadmill',
  'bike-upright': 'Seated spin or upright bike',
  'bike-recumbent': 'Recumbent bike (optional)',
  'stair-climber': 'Stair climber (optional)',
  elliptical: 'Elliptical cross-trainer',
};

/**
 * Equipment items never required as primary defaults in full-gym workouts.
 * Exercises using these items appear strictly inside swapPool as optional upgrades.
 */
export const OPTIONAL_ONLY_EQUIPMENT: ReadonlySet<EquipmentItemId> = new Set<EquipmentItemId>([
  'ankle-strap',
  'pin-leg-press',
  'pin-leg-ext',
  'pin-leg-curl',
  'pin-hip-machine',
  'pin-chest-press-iso',
  'pin-row-chest-supp',
  'back-ext-45',
  'bike-recumbent',
  'stair-climber',
]);

/** Equipment allowed for primary compact-studio exercises (no cables, no heavy machines). */
export const COMPACT_STUDIO_ALLOWED_EQUIPMENT: ReadonlySet<EquipmentItemId> =
  new Set<EquipmentItemId>([
    'none',
    'mat',
    'bench',
    'chair-or-bench',
    'step-box',
    'dumbbell-single',
    'kettlebell-single',
    'mini-band',
    'anchored-band',
    'foam-roller',
    'wall-or-rack',
    'towel',
    'treadmill',
    'bike-upright',
    'elliptical',
  ]);

/** Equipment allowed for home-minimal exercises (no machines or required dumbbells). */
export const HOME_MINIMAL_ALLOWED_EQUIPMENT: ReadonlySet<EquipmentItemId> =
  new Set<EquipmentItemId>([
    'none',
    'mat',
    'chair-or-bench',
    'step-box',
    'wall-or-rack',
    'towel',
  ]);

export interface IntensityPresetMeta {
  readonly id: IntensityLevel;
  readonly label: string;
  readonly rpeHint: string;
  readonly summary: string;
}

export const INTENSITY_PRESETS: Readonly<Record<IntensityLevel, IntensityPresetMeta>> = {
  gentle: {
    id: 'gentle',
    label: 'Gentle',
    rpeHint: 'RPE 5 to 6',
    summary: 'Shorter work, longer rest, and capped at Zone 3. Still 45:00 total.',
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    rpeHint: 'RPE 6 to 8',
    summary: 'Balanced prescribed work and rest tailored to each week.',
  },
  spicy: {
    id: 'spicy',
    label: 'Spicy',
    rpeHint: 'RPE 8 to 9',
    summary: 'Slightly longer work, tighter rest, still keeping your right wrist guarded and unloaded (45:00 total).',
  },
};
