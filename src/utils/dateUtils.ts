import type { ProgressSummary, WeeklyProgressCount } from '../types/store';
import type { DayOfWeek, PhaseId, WeekPhase } from '../types/workout';

export const PROGRAM_YEAR = 2027;
export const PROGRAM_MONTH = 1;
export const PROGRAM_DAYS = 31;
export const PROGRAM_START = '2027-01-01';
export const PROGRAM_END = '2027-01-31';
export const SESSION_MINUTES = 45;
export const SESSION_SECONDS = 2700;

const DAYS_OF_WEEK: readonly DayOfWeek[] = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

const LONG_DAYS_OF_WEEK: Readonly<Record<DayOfWeek, string>> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

/** Jan 1, 2027 is Friday (index 4 in Monday-first array). */
const JAN_1_2027_WEEKDAY_INDEX = 4;

export interface ProgramPhaseSpan {
  readonly id: PhaseId;
  readonly shortLabel: string;
  readonly startDate: string;
  readonly endDate: string;
}

export const DEFAULT_PHASE_SPANS: readonly ProgramPhaseSpan[] = [
  { id: 'ramp-in', shortLabel: 'Ramp', startDate: '2027-01-01', endDate: '2027-01-03' },
  { id: 'week-1', shortLabel: 'W1', startDate: '2027-01-04', endDate: '2027-01-10' },
  { id: 'week-2', shortLabel: 'W2', startDate: '2027-01-11', endDate: '2027-01-17' },
  { id: 'week-3', shortLabel: 'W3', startDate: '2027-01-18', endDate: '2027-01-24' },
  { id: 'week-4', shortLabel: 'W4', startDate: '2027-01-25', endDate: '2027-01-31' },
];

export const JAN_2027_DATES: readonly string[] = Array.from(
  { length: PROGRAM_DAYS },
  (_, index) => `2027-01-${String(index + 1).padStart(2, '0')}`,
);

export const JAN_2027_DATE_SET: ReadonlySet<string> = new Set(JAN_2027_DATES);

export interface ResolvedProgramDate {
  readonly date: string;
  readonly dayNumber: number;
  readonly status: 'before' | 'active' | 'after';
  readonly notice: string | null;
}

interface TemporalLike {
  readonly Now?: {
    readonly plainDateISO?: () => { readonly toString: () => string };
  };
}

export function isProgramDate(value: unknown): value is string {
  return typeof value === 'string' && JAN_2027_DATE_SET.has(value);
}

/**
 * Returns the user's local calendar date as YYYY-MM-DD without UTC conversion drift.
 */
export function getLocalTodayIso(referenceDate?: Date): string {
  if (!referenceDate) {
    try {
      const temporal = (globalThis as { readonly Temporal?: TemporalLike }).Temporal;
      const iso = temporal?.Now?.plainDateISO?.().toString();
      if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        return iso;
      }
    } catch {
      // Fall back to local Date getters below.
    }
  }

  const now = referenceDate ?? new Date();
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDayNumber(date: string): number {
  if (!isProgramDate(date)) {
    return 1;
  }
  return Number.parseInt(date.slice(8, 10), 10);
}

export function dateFromDayNumber(dayNumber: number): string {
  const clamped = Math.min(PROGRAM_DAYS, Math.max(1, Math.trunc(dayNumber)));
  return JAN_2027_DATES[clamped - 1];
}

export function sanitizeProgramDate(
  value: string | null | undefined,
  fallback: string = PROGRAM_START,
): string {
  if (isProgramDate(value)) {
    return value;
  }
  return isProgramDate(fallback) ? fallback : PROGRAM_START;
}

export function resolveDefaultProgramDate(localTodayIso?: string): ResolvedProgramDate {
  const today =
    localTodayIso && /^\d{4}-\d{2}-\d{2}$/.test(localTodayIso)
      ? localTodayIso
      : getLocalTodayIso();

  if (today < PROGRAM_START) {
    return {
      date: PROGRAM_START,
      dayNumber: 1,
      status: 'before',
      notice: 'Previewing Day 1 · Fri, Jan 1',
    };
  }

  if (today > PROGRAM_END) {
    return {
      date: PROGRAM_END,
      dayNumber: PROGRAM_DAYS,
      status: 'after',
      notice: 'Program complete · Viewing Day 31',
    };
  }

  return {
    date: today,
    dayNumber: getDayNumber(today),
    status: 'active',
    notice: null,
  };
}

export function getDayOfWeek(date: string): DayOfWeek {
  const dayNumber = getDayNumber(date);
  return DAYS_OF_WEEK[(dayNumber - 1 + JAN_1_2027_WEEKDAY_INDEX) % 7];
}

export function getAdjacentDate(date: string, delta: number): string | null {
  if (!isProgramDate(date) || !Number.isFinite(delta)) {
    return null;
  }
  const nextDay = getDayNumber(date) + Math.trunc(delta);
  if (nextDay < 1 || nextDay > PROGRAM_DAYS) {
    return null;
  }
  return JAN_2027_DATES[nextDay - 1];
}

export function formatMonthDay(date: string): string {
  return `Jan ${getDayNumber(date)}`;
}

export function formatShortDate(date: string): string {
  return `${getDayOfWeek(date)}, Jan ${getDayNumber(date)}`;
}

export function formatLongDate(date: string): string {
  const dow = getDayOfWeek(date);
  return `${LONG_DAYS_OF_WEEK[dow]}, January ${getDayNumber(date)}, ${PROGRAM_YEAR}`;
}

export function formatClock(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.round(totalSeconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatDurationMinutes(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  if (safe < 60) {
    return `${safe}s`;
  }
  const minutes = safe / 60;
  if (Number.isInteger(minutes)) {
    return `${minutes} min`;
  }
  return `${Number(minutes.toFixed(1))} min`;
}

export function formatMinutesShort(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  const minutes = safe / 60;
  if (Number.isInteger(minutes)) {
    return `${minutes}m`;
  }
  return `${Number(minutes.toFixed(1))}m`;
}

export function formatCompactSeconds(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  if (safe >= 60 && safe % 60 === 0) {
    return `${safe / 60} min`;
  }
  if (safe >= 60) {
    const mins = Math.floor(safe / 60);
    const rem = safe % 60;
    return `${mins}m ${rem}s`;
  }
  return `${safe}s`;
}

/**
 * Counts consecutive completed workout days ending at the active anchor date.
 * Guilt-free rest-protected days bridge a streak without breaking or inflating it.
 */
export function computeCurrentStreak(
  completedDates: readonly string[],
  restProtectedDates: readonly string[],
  anchorDate: string = PROGRAM_START,
): number {
  const completed = new Set(completedDates.filter(isProgramDate));
  if (completed.size === 0) {
    return 0;
  }

  const restProtected = new Set(
    restProtectedDates.filter((d) => isProgramDate(d) && !completed.has(d)),
  );

  const anchorDay = getDayNumber(sanitizeProgramDate(anchorDate));
  let latestCompletedDay = 0;
  for (const date of completed) {
    const day = getDayNumber(date);
    if (day > latestCompletedDay) {
      latestCompletedDay = day;
    }
  }

  // If the user is previewing ahead of the anchor date, measure from their latest completion.
  let cursor = latestCompletedDay >= anchorDay ? latestCompletedDay : anchorDay;
  if (!completed.has(dateFromDayNumber(cursor)) && !restProtected.has(dateFromDayNumber(cursor))) {
    cursor -= 1;
  }

  let streak = 0;
  while (cursor >= 1) {
    const iso = dateFromDayNumber(cursor);
    if (completed.has(iso)) {
      streak += 1;
      cursor -= 1;
    } else if (restProtected.has(iso)) {
      cursor -= 1;
    } else {
      break;
    }
  }

  return streak;
}

export function computeProgressSummary(
  completedDates: readonly string[],
  restProtectedDates: readonly string[],
  phases: readonly Pick<WeekPhase, 'id' | 'shortLabel' | 'startDate' | 'endDate'>[] = DEFAULT_PHASE_SPANS,
  anchorDate: string = PROGRAM_START,
): ProgressSummary {
  const completed = new Set(completedDates.filter(isProgramDate));
  const restProtected = new Set(
    restProtectedDates.filter((d) => isProgramDate(d) && !completed.has(d)),
  );

  const spans = phases.length > 0 ? phases : DEFAULT_PHASE_SPANS;
  const weeklyCounts: WeeklyProgressCount[] = spans.map((phase) => {
    let phaseCompleted = 0;
    let phaseRest = 0;
    let phaseTotal = 0;

    for (const date of JAN_2027_DATES) {
      if (date >= phase.startDate && date <= phase.endDate) {
        phaseTotal += 1;
        if (completed.has(date)) {
          phaseCompleted += 1;
        } else if (restProtected.has(date)) {
          phaseRest += 1;
        }
      }
    }

    return {
      phaseId: phase.id,
      shortLabel: phase.shortLabel,
      completed: phaseCompleted,
      restProtected: phaseRest,
      total: phaseTotal,
    };
  });

  return {
    completedCount: completed.size,
    restProtectedCount: restProtected.size,
    totalDays: PROGRAM_DAYS,
    totalMinutes: completed.size * SESSION_MINUTES,
    currentStreak: computeCurrentStreak(completedDates, restProtectedDates, anchorDate),
    weeklyCounts,
  };
}
