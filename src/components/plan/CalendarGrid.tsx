import { useMemo, useState } from 'react';
import { CalendarDays, Check, List, Moon, Star, X } from 'lucide-react';
import type {
  ArchetypeId,
  ArchetypeMeta,
  PhaseId,
  SessionCategory,
  WeekPhase,
  WorkoutDay,
} from '../../types/workout';
import type { CustomDayOverride } from '../../types/store';
import { HrZoneBadge } from '../common/HrZoneBadge';
import styles from './PlanView.module.css';

export interface CalendarGridProps {
  readonly plan: readonly WorkoutDay[];
  readonly phases: readonly WeekPhase[];
  readonly archetypes: Readonly<Record<ArchetypeId, ArchetypeMeta>>;
  readonly activeDate: string;
  readonly defaultDate: string;
  readonly completedDates: ReadonlySet<string>;
  readonly restProtectedDates: ReadonlySet<string>;
  readonly customOverrides: Readonly<Record<string, CustomDayOverride>>;
  readonly categoryFilter: SessionCategory | 'all';
  readonly selectedArchetypeId: ArchetypeId | null;
  readonly onClearFilters: () => void;
  readonly onSelectDay: (date: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

interface CalendarRowDef {
  readonly phaseId: PhaseId;
  readonly fallbackLabel: string;
  readonly rangeLabel: string;
  readonly leadingBlanks: number;
  readonly dayNumbers: readonly number[];
}

/** Verified Mon to Sun January 2027 layout: Fri Jan 1 to Sun Jan 31 (31 days). */
const JAN_2027_ROWS: readonly CalendarRowDef[] = [
  {
    phaseId: 'ramp-in',
    fallbackLabel: 'Ramp-In',
    rangeLabel: 'Jan 1 to 3',
    leadingBlanks: 4,
    dayNumbers: [1, 2, 3],
  },
  {
    phaseId: 'week-1',
    fallbackLabel: 'W1 · Foundation',
    rangeLabel: 'Jan 4 to 10',
    leadingBlanks: 0,
    dayNumbers: [4, 5, 6, 7, 8, 9, 10],
  },
  {
    phaseId: 'week-2',
    fallbackLabel: 'W2 · Build',
    rangeLabel: 'Jan 11 to 17',
    leadingBlanks: 0,
    dayNumbers: [11, 12, 13, 14, 15, 16, 17],
  },
  {
    phaseId: 'week-3',
    fallbackLabel: 'W3 · Peak',
    rangeLabel: 'Jan 18 to 24',
    leadingBlanks: 0,
    dayNumbers: [18, 19, 20, 21, 22, 23, 24],
  },
  {
    phaseId: 'week-4',
    fallbackLabel: 'W4 · Consolidate',
    rangeLabel: 'Jan 25 to 31',
    leadingBlanks: 0,
    dayNumbers: [25, 26, 27, 28, 29, 30, 31],
  },
];

const SHORT_ARCHETYPE_LABEL: Readonly<Record<ArchetypeId, string>> = {
  'lower-drive': 'Lower',
  'steady-pulse': 'Pulse',
  'single-side-strong': '1-Side',
  'climb-surge': 'Climb',
  'engine-core': 'Engine',
  'stride-spark': 'Stride',
  'reset-flow': 'Reset',
};

function toJanDate(dayNum: number): string {
  return `2027-01-${String(dayNum).padStart(2, '0')}`;
}

function getWeekdayForJan2027(dayNum: number): (typeof WEEKDAYS)[number] {
  return WEEKDAYS[(dayNum + 3) % 7];
}

function formatRpe(value: string): string {
  const trimmed = value.trim();
  return /^rpe\b/i.test(trimmed) ? trimmed : `RPE ${trimmed}`;
}

function hasCustomOverride(override: CustomDayOverride | undefined): boolean {
  if (!override) {
    return false;
  }
  return (
    Boolean(override.remixedBlocks && override.remixedBlocks.length > 0) ||
    Boolean(override.remixedArchetypeId) ||
    Boolean(override.intensity) ||
    Object.keys(override.slotSwaps).length > 0
  );
}

export function CalendarGrid({
  plan,
  phases,
  archetypes,
  activeDate,
  defaultDate,
  completedDates,
  restProtectedDates,
  customOverrides,
  categoryFilter,
  selectedArchetypeId,
  onClearFilters,
  onSelectDay,
}: CalendarGridProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const dayByDate = useMemo(() => {
    const map = new Map<string, WorkoutDay>();
    for (const day of plan) {
      map.set(day.date, day);
    }
    return map;
  }, [plan]);

  const phaseById = useMemo(() => {
    const map = new Map<PhaseId, WeekPhase>();
    for (const phase of phases) {
      map.set(phase.id, phase);
    }
    return map;
  }, [phases]);

  const isFiltered = categoryFilter !== 'all' || selectedArchetypeId !== null;
  const activeFilterLabel = selectedArchetypeId
    ? archetypes[selectedArchetypeId]?.name ?? selectedArchetypeId
    : categoryFilter !== 'all'
      ? categoryFilter.charAt(0).toUpperCase() + categoryFilter.slice(1)
      : null;

  return (
    <div className={styles.calendarWrap}>
      <div className={styles.calendarToolbar}>
        <div className={styles.viewToggle} role="group" aria-label="Calendar display mode">
          <button
            type="button"
            className={styles.viewToggleBtn}
            aria-pressed={viewMode === 'grid'}
            onClick={() => setViewMode('grid')}
          >
            <CalendarDays size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Grid</span>
          </button>
          <button
            type="button"
            className={styles.viewToggleBtn}
            aria-pressed={viewMode === 'list'}
            onClick={() => setViewMode('list')}
          >
            <List size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>List</span>
          </button>
        </div>

        {isFiltered && activeFilterLabel ? (
          <button
            type="button"
            className={styles.clearFilterBtn}
            onClick={onClearFilters}
          >
            <span>Highlighting: {activeFilterLabel}</span>
            <X size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : (
          <p className={styles.calendarHint}>Tap any day to open its 45-minute session.</p>
        )}
      </div>

      {viewMode === 'grid' ? (
        <div className={styles.weekdayHeader} aria-hidden="true">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className={styles.weekdayCell}>
              {wd}
            </div>
          ))}
        </div>
      ) : null}

      <div className={styles.weekRows}>
        {JAN_2027_ROWS.map((row) => {
          const phase = phaseById.get(row.phaseId);
          const rowTitle = phase ? phase.title : row.fallbackLabel;
          const rowDone = row.dayNumbers.filter((n) => completedDates.has(toJanDate(n))).length;

          return (
            <div key={row.phaseId} className={styles.weekRow}>
              <div className={styles.weekRowHeader}>
                <div className={styles.weekRowTitleGroup}>
                  <h3 className={styles.weekRowTitle}>{rowTitle}</h3>
                  <span className={styles.weekRowRange}>{row.rangeLabel}</span>
                  {phase?.targetRpe ? (
                    <span className={styles.weekRowRpe}>{formatRpe(phase.targetRpe)}</span>
                  ) : null}
                </div>
                <span className={styles.weekRowCount}>
                  <span className="tabular">
                    {rowDone}/{row.dayNumbers.length}
                  </span>{' '}
                  done
                </span>
              </div>

              {viewMode === 'grid' ? (
                <div className={styles.gridSeven}>
                  {Array.from({ length: row.leadingBlanks }).map((_, idx) => (
                    <div
                      key={`blank-${row.phaseId}-${idx}`}
                      className={styles.blankTile}
                      aria-hidden="true"
                    />
                  ))}

                  {row.dayNumbers.map((dayNum) => {
                    const date = toJanDate(dayNum);
                    const day = dayByDate.get(date);
                    const override = customOverrides[date];
                    const effectiveArchetypeId =
                      override?.remixedArchetypeId ?? day?.archetypeId ?? 'lower-drive';
                    const archetype = archetypes[effectiveArchetypeId];
                    const category: SessionCategory = archetype?.category ?? 'strength';
                    const isDone = completedDates.has(date);
                    const isRest = restProtectedDates.has(date) && !isDone;
                    const isCustom = hasCustomOverride(override);
                    const isActive = date === activeDate;
                    const isToday = date === defaultDate;
                    const isDay28 = dayNum === 28;
                    const weekday = day?.dayOfWeek ?? getWeekdayForJan2027(dayNum);

                    const matchesCategory =
                      categoryFilter === 'all' || category === categoryFilter;
                    const matchesArchetype =
                      selectedArchetypeId === null ||
                      effectiveArchetypeId === selectedArchetypeId;
                    const isMatch = matchesCategory && matchesArchetype;
                    const isDimmed = isFiltered && !isMatch;

                    const statusParts: string[] = [
                      `${weekday} Jan ${dayNum}`,
                      `Day ${dayNum}`,
                      archetype?.name ?? effectiveArchetypeId,
                    ];
                    if (isToday) statusParts.push('today');
                    if (isDay28) statusParts.push('4-week milestone');
                    if (isDone) statusParts.push('completed');
                    if (isRest) statusParts.push('rest day logged');
                    if (isCustom) statusParts.push('customized');

                    return (
                      <button
                        key={date}
                        type="button"
                        className={styles.dayTile}
                        data-category={category}
                        data-done={isDone ? 'true' : 'false'}
                        data-rest={isRest ? 'true' : 'false'}
                        data-active={isActive ? 'true' : 'false'}
                        data-today={isToday ? 'true' : 'false'}
                        data-milestone={isDay28 ? 'true' : 'false'}
                        data-dimmed={isDimmed ? 'true' : 'false'}
                        data-highlighted={isFiltered && isMatch ? 'true' : 'false'}
                        aria-label={statusParts.join(', ')}
                        aria-current={isActive ? 'date' : undefined}
                        onClick={() => onSelectDay(date)}
                      >
                        <span className={styles.tileAccentBar} aria-hidden="true" />
                        <span className={styles.tileTop}>
                          <span className={styles.tileNum}>{dayNum}</span>
                          <span className={styles.tileIcons} aria-hidden="true">
                            {isDay28 ? (
                              <Star
                                className={styles.milestoneStar}
                                size={12}
                                strokeWidth={2}
                                fill="currentColor"
                              />
                            ) : null}
                            {isCustom ? <span className={styles.customDot} /> : null}
                            {isDone ? (
                              <span className={styles.doneBadgeIcon}>
                                <Check size={11} strokeWidth={2.75} />
                              </span>
                            ) : isRest ? (
                              <span className={styles.restBadgeIcon}>
                                <Moon size={10} strokeWidth={2.25} />
                              </span>
                            ) : null}
                          </span>
                        </span>

                        <span className={styles.tileArchFull}>
                          {archetype?.name ?? SHORT_ARCHETYPE_LABEL[effectiveArchetypeId]}
                        </span>
                        <span className={styles.tileArchShort} aria-hidden="true">
                          {SHORT_ARCHETYPE_LABEL[effectiveArchetypeId]}
                        </span>

                        {isDay28 ? (
                          <span className={styles.milestoneTag}>Day 28</span>
                        ) : isToday ? (
                          <span className={styles.todayTag}>Today</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <ul className={styles.listStack} role="list">
                  {row.dayNumbers.map((dayNum) => {
                    const date = toJanDate(dayNum);
                    const day = dayByDate.get(date);
                    const override = customOverrides[date];
                    const effectiveArchetypeId =
                      override?.remixedArchetypeId ?? day?.archetypeId ?? 'lower-drive';
                    const archetype = archetypes[effectiveArchetypeId];
                    const category: SessionCategory = archetype?.category ?? 'strength';
                    const isDone = completedDates.has(date);
                    const isRest = restProtectedDates.has(date) && !isDone;
                    const isCustom = hasCustomOverride(override);
                    const isActive = date === activeDate;
                    const isToday = date === defaultDate;
                    const isDay28 = dayNum === 28;
                    const weekday = day?.dayOfWeek ?? getWeekdayForJan2027(dayNum);

                    const matchesCategory =
                      categoryFilter === 'all' || category === categoryFilter;
                    const matchesArchetype =
                      selectedArchetypeId === null ||
                      effectiveArchetypeId === selectedArchetypeId;
                    const isDimmed = isFiltered && !(matchesCategory && matchesArchetype);

                    const displayTitle =
                      override?.remixedTitle ?? day?.title ?? archetype?.name ?? `Day ${dayNum}`;

                    return (
                      <li key={date}>
                        <button
                          type="button"
                          className={styles.listDayBtn}
                          data-category={category}
                          data-done={isDone ? 'true' : 'false'}
                          data-active={isActive ? 'true' : 'false'}
                          data-dimmed={isDimmed ? 'true' : 'false'}
                          aria-current={isActive ? 'date' : undefined}
                          onClick={() => onSelectDay(date)}
                        >
                          <span className={styles.listDateCol}>
                            <span className={styles.listWeekday}>{weekday}</span>
                            <span className={styles.listDayNum}>Jan {dayNum}</span>
                          </span>

                          <span className={styles.listMainCol}>
                            <span className={styles.listTitle}>{displayTitle}</span>
                            <span className={styles.listSubRow}>
                              <span className={styles.listCatPill} data-category={category}>
                                {archetype?.name ?? effectiveArchetypeId}
                              </span>
                              {day ? <HrZoneBadge zone={day.primaryHrZone} compact /> : null}
                              {isToday ? <span className={styles.listTag}>Today</span> : null}
                              {isDay28 ? (
                                <span className={styles.listMilestonePill}>
                                  <Star size={12} strokeWidth={2} fill="currentColor" aria-hidden="true" />
                                  <span>Day 28 milestone</span>
                                </span>
                              ) : null}
                              {isCustom ? <span className={styles.listTag}>Custom</span> : null}
                            </span>
                          </span>

                          <span className={styles.listStatusCol}>
                            {isDone ? (
                              <span className={styles.listStatusDone}>
                                <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                                <span>Done</span>
                              </span>
                            ) : isRest ? (
                              <span className={styles.listStatusRest}>
                                <Moon size={14} strokeWidth={2} aria-hidden="true" />
                                <span>Rest</span>
                              </span>
                            ) : (
                              <span className={styles.listStatusOpen}>45 min</span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <ul className={styles.legend} role="list" aria-label="Calendar symbol legend">
        <li className={styles.legendItem}>
          <span className={styles.doneBadgeIcon} aria-hidden="true">
            <Check size={11} strokeWidth={2.75} />
          </span>
          <span>Completed</span>
        </li>
        <li className={styles.legendItem}>
          <span className={styles.restBadgeIcon} aria-hidden="true">
            <Moon size={10} strokeWidth={2.25} />
          </span>
          <span>Rest protected</span>
        </li>
        <li className={styles.legendItem}>
          <span className={styles.customDot} aria-hidden="true" />
          <span>Custom remixed</span>
        </li>
        <li className={styles.legendItem}>
          <Star
            className={styles.milestoneStar}
            size={13}
            strokeWidth={2}
            fill="currentColor"
            aria-hidden="true"
          />
          <span>Day 28 four-week milestone (Jan 29 to 31 stay unloaded)</span>
        </li>
      </ul>
    </div>
  );
}
