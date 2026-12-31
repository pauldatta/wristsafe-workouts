// Shared domain and compile-time wrist-safety contract for WristSafe Workouts.
// Phase 0 contract: do not edit inside parallel feature workers without coordinator approval.

export type EquipmentProfile = 'full-gym' | 'compact-studio' | 'home-minimal';
export type EquipmentProfileId = EquipmentProfile;

export type IntensityLevel = 'gentle' | 'standard' | 'spicy';

export type HeartRateZone = 1 | 2 | 3 | 4 | 5;

export type SessionCategory = 'strength' | 'cardio' | 'hybrid' | 'recovery';

export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export type PhaseId = 'ramp-in' | 'week-1' | 'week-2' | 'week-3' | 'week-4';

/** Original daily session archetype IDs matching public/media/archetype-*.webp. */
export type ArchetypeId =
  | 'lower-drive'
  | 'steady-pulse'
  | 'single-side-strong'
  | 'climb-surge'
  | 'engine-core'
  | 'stride-spark'
  | 'reset-flow';

export type SessionArchetypeId = ArchetypeId;

/** Compile-time guarantee: no exercise in this app may ever load the right wrist. */
export type WristLoad = 'none';

export type RightArmState =
  | 'relaxed-neutral'
  | 'unloaded-postural'
  | 'hands-free'
  | 'elevated-rest';

export type LoadingSide =
  | 'none'
  | 'left-only'
  | 'lower-bilateral'
  | 'lower-unilateral';

/** High-impact plyometrics are excluded by default at the type level. */
export type ImpactLevel = 'zero' | 'low';

/** Controls automatic swaps when a user logs amber tightness in the brace check-in. */
export type BraceComfortTier = 'all' | 'green-only';

/** Three-tier pre-workout brace and swelling check-in. */
export type CheckInTier = 'green' | 'amber' | 'red';

export type BodyRegion =
  | 'left-upper'
  | 'posture-upper-back'
  | 'core'
  | 'quads-glutes'
  | 'hamstrings-glutes'
  | 'calves'
  | 'cardio'
  | 'mobility';

export type EquipmentItemId =
  | 'none'
  | 'mat'
  | 'bench'
  | 'chair-or-bench'
  | 'step-box'
  | 'dumbbell-single'
  | 'kettlebell-single'
  | 'mini-band'
  | 'anchored-band'
  | 'foam-roller'
  | 'wall-or-rack'
  | 'towel'
  | 'cable-tower'
  | 'ankle-strap'
  | 'pin-leg-press'
  | 'pin-leg-ext'
  | 'pin-leg-curl'
  | 'pin-hip-machine'
  | 'pin-chest-press-iso'
  | 'pin-row-chest-supp'
  | 'back-ext-45'
  | 'treadmill'
  | 'bike-upright'
  | 'bike-recumbent'
  | 'stair-climber'
  | 'elliptical';

export type ExerciseCategory =
  | 'lower'
  | 'upper-left'
  | 'posture'
  | 'core'
  | 'cardio'
  | 'mobility';

export type ExerciseId = string;

export interface EquipmentProfileMeta {
  readonly id: EquipmentProfile;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
}

export interface ArchetypeMeta {
  readonly id: ArchetypeId;
  readonly name: string;
  readonly category: SessionCategory;
  readonly subtitle: string;
  readonly focusSummary: string;
  readonly primaryHrZone: HeartRateZone;
  readonly secondaryHrZone?: HeartRateZone;
  readonly mediaFile: string;
  readonly defaultDayOfWeek: DayOfWeek;
}

export interface HrZoneMeta {
  readonly zone: HeartRateZone;
  readonly code: `Z${HeartRateZone}`;
  readonly label: string;
  readonly rangeLabel: string;
  readonly rpeHint: string;
  readonly talkTest: string;
  readonly pointsPerMin: number;
}

export interface Exercise {
  readonly id: ExerciseId;
  readonly name: string;
  readonly shortName: string;
  readonly category: ExerciseCategory;
  readonly profiles: readonly EquipmentProfile[];
  readonly equipment: readonly EquipmentItemId[];

  // Mandatory wrist-safety metadata
  readonly wristLoad: WristLoad;
  readonly rightArmState: RightArmState;
  readonly loadingSide: LoadingSide;
  readonly impactLevel: ImpactLevel;
  readonly floorTransition: boolean;
  readonly braceComfortTier: BraceComfortTier;
  readonly greenOnly?: boolean;
  readonly setupTip: string;
  readonly whySafe: string;
  readonly watchOut: string;
  readonly rightArmCue: string;

  // Coaching and anatomy
  readonly formCues: readonly string[];
  readonly targetMuscles: readonly string[];
  readonly bodyRegions: readonly BodyRegion[];
  readonly tempo?: string;
  readonly crossEducationNote?: string;

  // Verified safe swaps and opt-in progressions
  readonly swapPool: readonly ExerciseId[];
  readonly amberSwapId?: ExerciseId;
  readonly optionalRunProgression?: string;
}

export type BlockKind =
  | 'intro'
  | 'warmup'
  | 'strength'
  | 'superset'
  | 'intervals'
  | 'steady-cardio'
  | 'circuit'
  | 'core'
  | 'posture'
  | 'finisher'
  | 'mobility'
  | 'cooldown';

export type TimingMode =
  | 'sets-guided'
  | 'interval'
  | 'emom'
  | 'steady'
  | 'flow';

/** Keeps workSec + restSec constant so total session duration remains locked at 2700s. */
export interface IntensityOverride {
  readonly reps?: string;
  readonly workSec?: number;
  readonly restSec?: number;
  readonly rpeTarget?: string;
  readonly talkTest?: string;
  readonly hrZone?: HeartRateZone;
  readonly note?: string;
}

export interface BlockExercise {
  readonly slotId: string;
  readonly exerciseByProfile: Readonly<Record<EquipmentProfile, ExerciseId>>;
  readonly sets?: number;
  readonly reps?: string;
  readonly workSec?: number;
  readonly restSec?: number;
  readonly tempo?: string;
  readonly rpeTarget?: string;
  readonly talkTest?: string;
  readonly hrZone?: HeartRateZone;
  readonly isPerSide?: boolean;
  readonly coachNote?: string;
  readonly swapOptionIds?: readonly ExerciseId[];
  readonly intensityOverrides?: Partial<
    Record<Exclude<IntensityLevel, 'standard'>, IntensityOverride>
  >;
}

export interface WorkoutBlock {
  readonly id: string;
  readonly label: string;
  readonly kind: BlockKind;
  readonly timingMode: TimingMode;
  /** Exact seconds. Sum across all blocks in a WorkoutDay must equal 2700 (45:00). */
  readonly durationSec: number;
  readonly hrZone: HeartRateZone;
  readonly hrZoneMax?: HeartRateZone;
  readonly rpeTarget: string;
  readonly talkTest: string;
  readonly rounds?: number;
  readonly roundRestSec?: number;
  readonly transitionSec?: number;
  readonly summary: string;
  readonly notesByProfile?: Partial<Record<EquipmentProfile, string>>;
  readonly exercises: readonly BlockExercise[];
}

export type TimerStepPhase = 'prep' | 'work' | 'rest' | 'transition' | 'steady';

/** Atomic step consumed by the live guided 45-minute timer. Total must equal 2700s. */
export interface TimerStep {
  readonly index: number;
  readonly blockId: string;
  readonly blockLabel: string;
  readonly blockKind: BlockKind;
  readonly phase: TimerStepPhase;
  readonly title: string;
  readonly subtitle?: string;
  readonly durationSec: number;
  readonly hrZone: HeartRateZone;
  readonly exerciseId?: ExerciseId;
  readonly slotId?: string;
  readonly rightArmCue?: string;
  readonly round?: number;
  readonly totalRounds?: number;
}

export interface WeekPhase {
  readonly id: PhaseId;
  readonly shortLabel: string;
  readonly title: string;
  readonly theme: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly targetRpe: string;
  readonly progressionNote: string;
  readonly volumeIndex: number;
}

export interface WorkoutMilestone {
  readonly badge: string;
  readonly message: string;
  readonly kind: 'start' | 'midpoint' | 'four-week-check' | 'finish';
}

export interface WorkoutDay {
  readonly date: string;
  readonly dayNumber: number;
  readonly dayOfWeek: DayOfWeek;
  readonly phaseId: PhaseId;
  readonly weekDayIndex: number;
  readonly archetypeId: ArchetypeId;
  readonly title: string;
  readonly subtitle: string;
  readonly totalMinutes: 45;
  readonly totalSeconds: 2700;
  readonly primaryHrZone: HeartRateZone;
  readonly rpeTarget: string;
  readonly talkTest: string;
  readonly hrZoneProfile: readonly HeartRateZone[];
  readonly focusRegions: readonly BodyRegion[];
  readonly wristLoad: WristLoad;
  readonly coachBrief: string;
  readonly milestone?: WorkoutMilestone;
  readonly blocks: readonly WorkoutBlock[];
  readonly remixable?: boolean;
}

export interface SafetyRule {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly cue?: string;
}

export interface GreenLightItem {
  readonly id: string;
  readonly category: string;
  readonly movement: string;
  readonly whySafe: string;
}

export interface HardNoItem {
  readonly id: string;
  readonly category: string;
  readonly movement: string;
  readonly reason: string;
  readonly safeReplacement: string;
}

export interface CheatSheetItem {
  readonly id: string;
  readonly title: string;
  readonly iconKey: 'pin' | 'weight' | 'cable' | 'floor' | 'bottle' | 'phone' | 'bag' | 'bench';
  readonly tip: string;
}

export interface CheckInGuidanceItem {
  readonly tier: CheckInTier;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly actionText: string;
}

export interface SafetyGuideData {
  readonly disclaimer: string;
  readonly sixRules: readonly SafetyRule[];
  readonly greenLightItems: readonly GreenLightItem[];
  readonly hardNoItems: readonly HardNoItem[];
  readonly cheatSheet: readonly CheatSheetItem[];
  readonly floorTransitionSteps: {
    readonly gettingDown: readonly string[];
    readonly gettingUp: readonly string[];
  };
  readonly crossEducation: {
    readonly title: string;
    readonly summary: string;
    readonly keyPoints: readonly string[];
    readonly mythBuster: string;
  };
  readonly cuffExclusionNote: string;
  readonly braceHygiene: readonly string[];
  readonly swellingTips: readonly string[];
  readonly redFlags: readonly string[];
  readonly optionalRunChecklist: readonly string[];
  readonly checkInGuidance: readonly CheckInGuidanceItem[];
}
