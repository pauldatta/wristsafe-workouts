import type { ReactNode } from 'react';
import type {
  ArchetypeId,
  ArchetypeMeta,
  BodyRegion,
  CheckInTier,
  EquipmentItemId,
  EquipmentProfile,
  EquipmentProfileMeta,
  Exercise,
  ExerciseId,
  HeartRateZone,
  HrZoneMeta,
  IntensityLevel,
  PhaseId,
  SafetyGuideData,
  SessionCategory,
  TimerStep,
  WeekPhase,
  WorkoutBlock,
  WorkoutDay,
} from './workout';

export type ThemeMode = 'light' | 'dark';

export type Route =
  | { readonly view: 'today'; readonly date?: string }
  | { readonly view: 'plan' }
  | { readonly view: 'remix'; readonly date?: string }
  | { readonly view: 'safety' };

export interface BraceCheckInEntry {
  readonly date: string;
  readonly tier: CheckInTier;
  readonly note?: string;
  readonly updatedAt: string;
}

export interface CustomDayOverride {
  readonly date: string;
  readonly slotSwaps: Readonly<Record<string, ExerciseId>>;
  readonly remixedArchetypeId?: ArchetypeId;
  readonly remixedTitle?: string;
  readonly remixedBlocks?: readonly WorkoutBlock[];
  readonly intensity?: IntensityLevel;
}

export interface RemixConfig {
  readonly targetDate: string;
  readonly equipmentProfile: EquipmentProfile;
  readonly archetypeId: ArchetypeId;
  readonly intensity: IntensityLevel;
  readonly noFloorTransitions: boolean;
  readonly pinnedSlotIds: readonly string[];
}

export interface AppState {
  readonly schemaVersion: 1;
  readonly equipmentProfile: EquipmentProfile;
  readonly intensity: IntensityLevel;
  readonly timerMuted: boolean;
  readonly completedDates: readonly string[];
  readonly restProtectedDates: readonly string[];
  /** Keyed by `${date}::${slotId}`. */
  readonly checkedSlots: Readonly<Record<string, boolean>>;
  readonly checkIns: Readonly<Record<string, BraceCheckInEntry>>;
  readonly customOverrides: Readonly<Record<string, CustomDayOverride>>;
}

export interface WeeklyProgressCount {
  readonly phaseId: PhaseId;
  readonly shortLabel: string;
  readonly completed: number;
  readonly restProtected: number;
  readonly total: number;
}

export interface ProgressSummary {
  readonly completedCount: number;
  readonly restProtectedCount: number;
  readonly totalDays: number;
  readonly totalMinutes: number;
  readonly currentStreak: number;
  readonly weeklyCounts: readonly WeeklyProgressCount[];
}

export interface ToastMessage {
  readonly id: string;
  readonly text: string;
  readonly tone?: 'info' | 'safe' | 'warn';
}

export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished';

export interface ActiveTimerSnapshot {
  readonly date: string;
  readonly status: TimerStatus;
  readonly isOpen: boolean;
  readonly stepIndex: number;
  readonly totalSteps: number;
  readonly stepRemainingSec: number;
  readonly stepDurationSec: number;
  readonly totalElapsedSec: number;
  readonly totalDurationSec: number;
  readonly wakeLockActive: boolean;
  readonly currentStep: TimerStep | null;
  readonly nextStep: TimerStep | null;
}

export interface ImportResult {
  readonly ok: boolean;
  readonly error?: string;
}

export interface AppStore {
  readonly state: AppState;
  readonly setEquipmentProfile: (profile: EquipmentProfile) => void;
  readonly cycleEquipmentProfile: () => void;
  readonly setIntensity: (intensity: IntensityLevel) => void;
  readonly setTimerMuted: (muted: boolean) => void;
  readonly toggleSlotChecked: (date: string, slotId: string) => void;
  readonly toggleDayCompleted: (date: string) => void;
  readonly markDayCompleted: (date: string) => void;
  readonly toggleRestProtected: (date: string) => void;
  readonly setSlotSwap: (date: string, slotId: string, exerciseId: ExerciseId | null) => void;
  readonly saveCustomOverride: (override: CustomDayOverride) => void;
  readonly clearCustomOverride: (date: string) => void;
  readonly saveCheckIn: (date: string, tier: CheckInTier, note?: string) => void;
  readonly exportStateJson: () => string;
  readonly importStateJson: (rawJson: string) => ImportResult;
  readonly resetAllState: () => void;
}

// ---------------------------------------------------------------------------
// Shared Common Component Prop Interfaces (stubs in Phase 0, owned by ui-core)
// ---------------------------------------------------------------------------

export interface StudioMediaProps {
  readonly posterFile: string;
  readonly videoFile?: string;
  readonly alt: string;
  readonly category: SessionCategory;
  readonly focal?: 'center' | 'upper' | 'lower';
  readonly priority?: 'high' | 'low';
  readonly ratio?: 'wide' | 'card';
  readonly className?: string;
}

export interface HrZoneBadgeProps {
  readonly zone: HeartRateZone;
  readonly maxZone?: HeartRateZone;
  readonly compact?: boolean;
  readonly showLabel?: boolean;
}

export interface ArchetypeBadgeProps {
  readonly name: string;
  readonly category: SessionCategory;
}

export interface WristSafeBadgeProps {
  readonly compact?: boolean;
  readonly label?: string;
}

export interface TimelineSegment {
  readonly id?: string;
  readonly label: string;
  readonly seconds: number;
  readonly zone: HeartRateZone;
}

export interface TimelineBarSvgProps {
  readonly segments: readonly TimelineSegment[];
  readonly totalSeconds?: number;
  readonly elapsedSeconds?: number;
  readonly compact?: boolean;
  readonly ariaLabel?: string;
}

export interface HrSparklineSvgProps {
  readonly profile: readonly HeartRateZone[];
  readonly zoneMinutes?: Partial<Record<HeartRateZone, number>>;
  readonly ariaLabel?: string;
}

export interface BodyFocusSvgProps {
  readonly regions: readonly BodyRegion[];
  readonly showLegend?: boolean;
}

export interface ConfirmDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly tone?: 'default' | 'danger';
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

// ---------------------------------------------------------------------------
// Shell, Timer & Top-Level View Prop Interfaces
// ---------------------------------------------------------------------------

export interface AppShellProps {
  readonly route: Route;
  readonly theme: ThemeMode;
  readonly equipmentProfile: EquipmentProfile;
  readonly equipmentProfiles: readonly EquipmentProfileMeta[];
  readonly progress: ProgressSummary;
  readonly isViewingDefaultDay: boolean;
  readonly onNavigate: (route: Route) => void;
  readonly onToggleTheme: () => void;
  readonly onSelectEquipment: (profile: EquipmentProfile) => void;
  readonly hasBottomDock?: boolean;
  readonly children: ReactNode;
}

export interface TimerOverlayProps {
  readonly open: boolean;
  readonly workoutTitle: string;
  readonly steps: readonly TimerStep[];
  readonly snapshot: ActiveTimerSnapshot;
  readonly muted: boolean;
  readonly isDayCompleted: boolean;
  readonly onTogglePlay: () => void;
  readonly onSkipNext: () => void;
  readonly onSkipPrev: () => void;
  readonly onAdjustSeconds: (deltaSec: number) => void;
  readonly onToggleMute: () => void;
  readonly onMinimize: () => void;
  readonly onEndTimer: () => void;
  readonly onCompleteAndClose: () => void;
  readonly exercises?: Readonly<Record<ExerciseId, Exercise>>;
}

export interface TodayViewProps {
  readonly day: WorkoutDay;
  readonly defaultDate: string;
  readonly dateNotice?: string | null;
  readonly phases: readonly WeekPhase[];
  readonly plan: readonly WorkoutDay[];
  readonly archetypes: Readonly<Record<ArchetypeId, ArchetypeMeta>>;
  readonly hrZones: Readonly<Record<HeartRateZone, HrZoneMeta>>;
  readonly exercises: Readonly<Record<ExerciseId, Exercise>>;
  readonly equipmentLabels: Readonly<Record<EquipmentItemId, string>>;
  readonly equipmentProfiles: readonly EquipmentProfileMeta[];
  readonly store: AppStore;
  readonly timerSnapshot: ActiveTimerSnapshot;
  readonly timerOpen?: boolean;
  readonly onStartTimer: (date: string) => void;
  readonly onNavigate: (route: Route) => void;
  readonly onNotify: (message: string, tone?: ToastMessage['tone']) => void;
}

export interface PlanViewProps {
  readonly plan: readonly WorkoutDay[];
  readonly phases: readonly WeekPhase[];
  readonly archetypes: Readonly<Record<ArchetypeId, ArchetypeMeta>>;
  readonly equipmentProfiles: readonly EquipmentProfileMeta[];
  readonly activeDate: string;
  readonly defaultDate: string;
  readonly store: AppStore;
  readonly progress: ProgressSummary;
  readonly onNavigate: (route: Route) => void;
}

export interface RemixViewProps {
  readonly targetDate: string;
  readonly plan: readonly WorkoutDay[];
  readonly archetypes: Readonly<Record<ArchetypeId, ArchetypeMeta>>;
  readonly exercises: Readonly<Record<ExerciseId, Exercise>>;
  readonly equipmentProfiles: readonly EquipmentProfileMeta[];
  readonly store: AppStore;
  readonly onBuildRemix: (
    config: RemixConfig,
    baseDay: WorkoutDay,
    currentBlocks?: readonly WorkoutBlock[],
  ) => readonly WorkoutBlock[];
  readonly onNavigate: (route: Route) => void;
  readonly onStartTimer: (date: string) => void;
  readonly onNotify: (message: string, tone?: ToastMessage['tone']) => void;
  readonly timerOpen?: boolean;
}

export interface SafetyViewProps {
  readonly safetyGuide: SafetyGuideData;
  readonly activeDate: string;
  readonly store: AppStore;
  readonly progress: ProgressSummary;
  readonly equipmentProfiles: readonly EquipmentProfileMeta[];
  readonly onNavigate: (route: Route) => void;
  readonly onNotify: (message: string, tone?: ToastMessage['tone']) => void;
}

export interface ProgressStripProps {
  readonly progress: ProgressSummary;
  readonly equipmentLabel: string;
  readonly compact?: boolean;
}

export interface DataPortabilityCardProps {
  readonly store: AppStore;
  readonly onNotify: (message: string, tone?: ToastMessage['tone']) => void;
}
