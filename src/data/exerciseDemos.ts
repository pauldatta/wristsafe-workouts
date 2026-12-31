import type { ExerciseId } from '../types/workout';
import { getExerciseById } from './exercises';

export interface ExerciseDemoAsset {
  /** Path relative to `public/media/`, resolved via `mediaUrl()`. */
  readonly videoFile: string;
  /** Path relative to `public/media/`, resolved via `mediaUrl()`. */
  readonly posterFile: string;
}

/**
 * Canonical non-machine exercises eligible for AI-illustrated form demos.
 * Excludes cardio machines, pin-loaded strength machines, and fixed cable-tower work.
 */
export const ELIGIBLE_DEMO_EXERCISE_IDS: ReadonlySet<ExerciseId> = new Set<ExerciseId>([
  // Lower body (25)
  'lb-bw-squat',
  'lb-chair-squat-pause',
  'lb-box-squat-lh',
  'lb-front-rack-squat-lh',
  'lb-split-squat-bw',
  'lb-split-squat-lh',
  'lb-bulgarian-bw',
  'lb-rev-lunge-bw',
  'lb-rev-lunge-lh',
  'lb-step-up-low',
  'lb-wall-sit',
  'lb-sl-rdl-lh',
  'lb-hinge-bw',
  'lb-glute-bridge',
  'lb-glute-bridge-sl',
  'lb-hip-thrust-elev',
  'lb-ham-walkout',
  'lb-towel-ham-curl',
  'lb-frog-pump',
  'lb-adductor-squeeze',
  'lb-band-walk',
  'lb-stand-hip-abd',
  'lb-stand-kickback',
  'lb-calf-raise-stand',
  'lb-calf-raise-sl',

  // Upper-left strength (13)
  'ub-lh-db-press',
  'ub-lh-wall-press',
  'ub-lh-db-row-incl',
  'ub-lh-band-row',
  'ub-lh-towel-row-iso',
  'ub-lh-ohp-db',
  'ub-lh-wall-ohp-iso',
  'ub-lh-lat-raise',
  'ub-lh-towel-lat-iso',
  'ub-lh-bicep-curl',
  'ub-lh-towel-curl-iso',
  'ub-lh-tri-ext-db',
  'ub-lh-wrist-ecc',

  // Posture (6)
  'up-prone-ytwa',
  'up-prone-ytwa-floor',
  'up-wall-angels',
  'up-scap-squeeze',
  'up-prone-swimmers',
  'up-superman-hold',

  // Core (11)
  'co-dead-bug',
  'co-reverse-crunch',
  'co-hollow-hold',
  'co-crunch-mod',
  'co-bicycle-mod',
  'co-side-plank-l',
  'co-bridge-march',
  'co-leg-lower',
  'co-suitcase-carry',
  'co-stand-knee-tuck',
  'co-stand-side-crunch',

  // Non-machine cardio (10)
  'ca-walk-easy',
  'ca-brisk-walk',
  'ca-hill-walk-home',
  'ca-high-knee-march',
  'ca-step-out-jack',
  'ca-squat-calf',
  'ca-lateral-step-tap',
  'ca-step-up-fast',
  'ca-lh-thruster',
  'ca-power-march-tempo',

  // Mobility & recovery (13)
  'mo-cat-cow-stand',
  'mo-leg-swings',
  'mo-ankle-circles',
  'mo-arm-circles',
  'mo-tspine-roller',
  'mo-tspine-seat',
  'mo-figure4-seat',
  'mo-hip-flexor-hk',
  'mo-quad-elevated',
  'mo-calf-wall',
  'mo-hamstring-seat',
  'mo-chest-open',
  'mo-breath-elevate',
]);

/**
 * Exercises intentionally excluded from generated demos because they rely on
 * fixed cardio machines, selectorized pin machines, or cable-tower stacks.
 */
export const EXCLUDED_MACHINE_EXERCISE_IDS: ReadonlySet<ExerciseId> = new Set<ExerciseId>([
  'lb-cable-kickback-opt',
  'lb-leg-ext-opt',
  'lb-leg-curl-opt',
  'ub-lh-cable-press',
  'ub-lh-cable-row',
  'ub-lh-pulldown',
  'ub-lh-face-pull',
  'ub-lh-tri-pushdown',
  'co-pallof-lh',
  'co-woodchop-lh',
  'ca-incline-walk',
  'ca-bike-upright',
  'ca-elliptical',
]);

/**
 * Explicit allowlist of approved demo clips actually shipped under
 * `public/media/demos/<id>.mp4` and `public/media/demos/<id>.webp`.
 * Only add IDs after form review approves the final compressed assets.
 */
export const SHIPPED_EXERCISE_DEMO_IDS: readonly ExerciseId[] = Object.freeze([
  // Pilot
  'mo-calf-wall',
  // Batch 1 (approved)
  'mo-cat-cow-stand',
  'mo-leg-swings',
  'mo-arm-circles',
  'mo-ankle-circles',
  'mo-breath-elevate',
  'mo-chest-open',
  'mo-quad-elevated',
  'mo-tspine-seat',
  'mo-hip-flexor-hk',
  'mo-figure4-seat',
  'mo-hamstring-seat',
  'mo-tspine-roller',
  // Batch 2 (approved)
  'ca-walk-easy',
  'ca-brisk-walk',
  'ca-high-knee-march',
  'co-dead-bug',
  'co-bridge-march',
  'co-stand-knee-tuck',
  'up-prone-ytwa',
  'lb-glute-bridge',
  'ub-lh-db-row-incl',
  'ub-lh-towel-row-iso',
  // Batch 3 (approved)
  'ub-lh-db-press',
  'ub-lh-wall-press',
  'ub-lh-band-row',
  'ub-lh-ohp-db',
  'ub-lh-wall-ohp-iso',
  'ub-lh-towel-lat-iso',
  'ub-lh-tri-ext-db',
  'up-prone-ytwa-floor',
  'up-prone-swimmers',
  // Batch 4 (approved)
  'lb-front-rack-squat-lh',
  'lb-rev-lunge-bw',
  'lb-rev-lunge-lh',
  'lb-hinge-bw',
  'lb-glute-bridge-sl',
  'lb-wall-sit',
  // Retries (approved)
  'up-scap-squeeze',
  'lb-chair-squat-pause',
  'ub-lh-lat-raise',
  'ub-lh-bicep-curl',
  'ub-lh-towel-curl-iso',
  // Batch 5 (approved)
  'lb-hip-thrust-elev',
  'lb-ham-walkout',
  'lb-towel-ham-curl',
  'lb-frog-pump',
  'lb-adductor-squeeze',
  'lb-band-walk',
  'lb-stand-hip-abd',
  'lb-calf-raise-stand',
  'up-superman-hold',
  'co-reverse-crunch',
  'co-hollow-hold',
  // Batch 6 (approved)
  'lb-box-squat-lh',
  'co-crunch-mod',
  'co-bicycle-mod',
  'co-side-plank-l',
  'co-leg-lower',
  'co-suitcase-carry',
  'co-stand-side-crunch',
  'ca-hill-walk-home',
  'ca-squat-calf',
  'ca-lateral-step-tap',
  'ca-power-march-tempo',
  // Final retries (approved)
  'lb-bw-squat',
  'lb-split-squat-lh',
  'lb-sl-rdl-lh',
  'lb-split-squat-bw',
  'lb-bulgarian-bw',
  'up-wall-angels',
  'lb-stand-kickback',
  'lb-calf-raise-sl',
  'ca-step-out-jack',
  'ca-lh-thruster',
  'lb-step-up-low',
  'ca-step-up-fast',
  'ub-lh-wrist-ecc',
]);

/**
 * Builds an immutable own-property map from shipped IDs intersected with
 * the checked catalog and non-machine eligibility list.
 */
export function createExerciseDemoMap(
  shippedIds: readonly ExerciseId[],
): Readonly<Record<ExerciseId, ExerciseDemoAsset>> {
  const map: Record<ExerciseId, ExerciseDemoAsset> = Object.create(null) as Record<
    ExerciseId,
    ExerciseDemoAsset
  >;

  for (const id of shippedIds) {
    if (
      typeof id !== 'string' ||
      !/^[a-z0-9-]+$/.test(id) ||
      EXCLUDED_MACHINE_EXERCISE_IDS.has(id) ||
      !ELIGIBLE_DEMO_EXERCISE_IDS.has(id) ||
      !getExerciseById(id)
    ) {
      continue;
    }

    map[id] = Object.freeze({
      videoFile: `demos/${id}.mp4`,
      posterFile: `demos/${id}.webp`,
    });
  }

  return Object.freeze(map);
}

export const EXERCISE_DEMO_MAP: Readonly<Record<ExerciseId, ExerciseDemoAsset>> =
  createExerciseDemoMap(SHIPPED_EXERCISE_DEMO_IDS);

/**
 * Returns relative `mediaUrl()` filenames for an eligible, approved, shipped
 * demo clip, or `undefined` for machines, unknown IDs, unapproved IDs, or
 * missing clips.
 */
export function getExerciseDemo(id: string): ExerciseDemoAsset | undefined {
  if (typeof id !== 'string' || id.length === 0) {
    return undefined;
  }
  return Object.prototype.hasOwnProperty.call(EXERCISE_DEMO_MAP, id)
    ? EXERCISE_DEMO_MAP[id]
    : undefined;
}
