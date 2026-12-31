import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Footprints,
  Play,
  RotateCcw,
  Save,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  ArchetypeId,
  EquipmentProfile,
  ExerciseId,
  HeartRateZone,
  IntensityLevel,
  WorkoutBlock,
} from '../../types/workout';
import type {
  CustomDayOverride,
  RemixConfig,
  RemixViewProps,
  TimelineSegment,
} from '../../types/store';
import { resolveSlotExercise } from '../../utils/timerTimeline';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { HrSparklineSvg } from '../common/HrSparklineSvg';
import { HrZoneBadge } from '../common/HrZoneBadge';
import { TimelineBarSvg } from '../common/TimelineBarSvg';
import { IntensityPicker } from './IntensityPicker';
import { RemixExerciseRow } from './RemixExerciseRow';
import styles from './RemixView.module.css';

const ARCHETYPE_ORDER: readonly ArchetypeId[] = [
  'lower-drive',
  'steady-pulse',
  'single-side-strong',
  'climb-surge',
  'engine-core',
  'stride-spark',
  'reset-flow',
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const INTENSITY_LABELS: Readonly<Record<IntensityLevel, string>> = {
  gentle: 'Gentle',
  standard: 'Standard',
  spicy: 'Spicy',
};

function formatDayShort(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) {
    return iso;
  }
  const dayNum = Number.parseInt(parts[2], 10);
  if (Number.isNaN(dayNum) || dayNum < 1 || dayNum > 31) {
    return iso;
  }
  return `Jan ${dayNum}`;
}

function formatDayFull(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) {
    return iso;
  }
  const dayNum = Number.parseInt(parts[2], 10);
  if (Number.isNaN(dayNum) || dayNum < 1 || dayNum > 31) {
    return iso;
  }
  const weekday = WEEKDAYS[(dayNum + 3) % 7];
  return `${weekday}, Jan ${dayNum}`;
}

function formatMinutesSeconds(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatBlockMinutes(durationSec: number): string {
  const mins = durationSec / 60;
  if (Number.isInteger(mins)) {
    return `${mins} min`;
  }
  return `${Math.round(mins * 10) / 10} min`;
}

function hasOverrideData(override: CustomDayOverride | undefined): boolean {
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

export function RemixView({
  targetDate,
  plan,
  archetypes,
  exercises,
  equipmentProfiles,
  store,
  timerOpen = false,
  onBuildRemix,
  onNavigate,
  onStartTimer,
  onNotify,
}: RemixViewProps) {
  const daySelectId = useId();
  const controlsPanelId = useId();
  const redNoticeId = useId();
  const shufflePromptId = useId();

  const resolveDay = useCallback(
    (date: string) => plan.find((d) => d.date === date) ?? plan[0],
    [plan],
  );

  const initialDay = resolveDay(targetDate);
  const initialDate = initialDay?.date ?? targetDate;
  const initialOverride = store.state.customOverrides[initialDate];

  const [selectedDate, setSelectedDate] = useState<string>(initialDate);
  const [equipmentProfile, setEquipmentProfile] = useState<EquipmentProfile>(
    store.state.equipmentProfile,
  );
  const [archetypeId, setArchetypeId] = useState<ArchetypeId>(
    initialOverride?.remixedArchetypeId ?? initialDay?.archetypeId ?? 'lower-drive',
  );
  const [previewArchetypeId, setPreviewArchetypeId] = useState<ArchetypeId>(
    initialOverride?.remixedArchetypeId ?? initialDay?.archetypeId ?? 'lower-drive',
  );
  const [intensity, setIntensity] = useState<IntensityLevel>(
    initialOverride?.intensity ?? store.state.intensity,
  );
  const [noFloorTransitions, setNoFloorTransitions] = useState(false);
  const [blocks, setBlocks] = useState<readonly WorkoutBlock[]>(
    initialOverride?.remixedBlocks ?? initialDay?.blocks ?? [],
  );
  const [usedRemixBlocks, setUsedRemixBlocks] = useState<boolean>(
    Boolean(initialOverride?.remixedBlocks && initialOverride.remixedBlocks.length > 0),
  );
  const [slotSwaps, setSlotSwaps] = useState<Record<string, ExerciseId>>({
    ...(initialOverride?.slotSwaps ?? {}),
  });
  const [pinnedSlotIds, setPinnedSlotIds] = useState<readonly string[]>([]);
  const [shuffleCount, setShuffleCount] = useState(0);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [expandedSlotId, setExpandedSlotId] = useState<string | null>(null);
  const [swappingSlotId, setSwappingSlotId] = useState<string | null>(null);

  const lastTargetDateRef = useRef(targetDate);

  const loadDateState = useCallback(
    (nextDate: string) => {
      const nextDay = resolveDay(nextDate);
      if (!nextDay) {
        return;
      }
      const override = store.state.customOverrides[nextDay.date];
      const nextArch = override?.remixedArchetypeId ?? nextDay.archetypeId;
      setSelectedDate(nextDay.date);
      setArchetypeId(nextArch);
      setPreviewArchetypeId(nextArch);
      setIntensity(override?.intensity ?? store.state.intensity);
      setBlocks(override?.remixedBlocks ?? nextDay.blocks);
      setUsedRemixBlocks(Boolean(override?.remixedBlocks && override.remixedBlocks.length > 0));
      setSlotSwaps({ ...(override?.slotSwaps ?? {}) });
      setPinnedSlotIds([]);
      setExpandedSlotId(null);
      setSwappingSlotId(null);
    },
    [resolveDay, store.state.customOverrides, store.state.intensity],
  );

  useEffect(() => {
    if (targetDate !== lastTargetDateRef.current) {
      lastTargetDateRef.current = targetDate;
      loadDateState(targetDate);
    }
  }, [loadDateState, targetDate]);

  const baseDay = resolveDay(selectedDate);
  const existingOverride = store.state.customOverrides[selectedDate];
  const isCustomized = hasOverrideData(existingOverride);
  const checkInTier = store.state.checkIns[selectedDate]?.tier ?? 'green';
  const isAmberDay = checkInTier === 'amber';
  const isRedDay = checkInTier === 'red';
  const archetypeChangedPendingShuffle = archetypeId !== previewArchetypeId;

  const floorSlotsInPreview = useMemo(() => {
    const hits: string[] = [];
    for (const block of blocks) {
      for (const slot of block.exercises) {
        const resolved = resolveSlotExercise(
          slot,
          equipmentProfile,
          slotSwaps,
          checkInTier,
          exercises,
        );
        if (resolved.exercise?.floorTransition) {
          hits.push(slot.slotId);
        }
      }
    }
    return hits;
  }, [blocks, checkInTier, equipmentProfile, exercises, slotSwaps]);

  const floorViolation = noFloorTransitions && floorSlotsInPreview.length > 0;
  const needsReshuffle = archetypeChangedPendingShuffle || floorViolation;

  const totalSeconds = useMemo(
    () => blocks.reduce((sum, block) => sum + block.durationSec, 0),
    [blocks],
  );

  const timelineSegments = useMemo<readonly TimelineSegment[]>(
    () =>
      blocks.map((block) => ({
        id: block.id,
        label: block.label,
        seconds: block.durationSec,
        zone: intensity === 'gentle' && block.hrZone >= 4 ? 3 : block.hrZone,
      })),
    [blocks, intensity],
  );

  const zoneSummary = useMemo(() => {
    const minutesByZone: Partial<Record<HeartRateZone, number>> = {};
    const profile: HeartRateZone[] = [];
    for (const block of blocks) {
      const effectiveZone: HeartRateZone =
        intensity === 'gentle' && block.hrZone >= 4 ? 3 : block.hrZone;
      const mins = Math.round((block.durationSec / 60) * 10) / 10;
      minutesByZone[effectiveZone] =
        Math.round(((minutesByZone[effectiveZone] ?? 0) + mins) * 10) / 10;
      profile.push(effectiveZone);
    }
    const entries = ([1, 2, 3, 4, 5] as const)
      .map((zone) => ({ zone, minutes: minutesByZone[zone] ?? 0 }))
      .filter((entry) => entry.minutes > 0);
    return { minutesByZone, profile, entries };
  }, [blocks, intensity]);

  if (!baseDay) {
    return (
      <div className={styles.page}>
        <h1>Remix a session</h1>
        <p className={styles.emptyState}>No January 2027 sessions are loaded yet.</p>
      </div>
    );
  }

  function handleToggleNoFloor() {
    const next = !noFloorTransitions;
    setNoFloorTransitions(next);
    if (next && floorSlotsInPreview.length > 0) {
      const floorSet = new Set(floorSlotsInPreview);
      const removedPins = pinnedSlotIds.filter((id) => floorSet.has(id));
      if (removedPins.length > 0) {
        setPinnedSlotIds((prev) => prev.filter((id) => !floorSet.has(id)));
        onNotify(
          `Unpinned ${removedPins.length} floor drill${removedPins.length === 1 ? '' : 's'} to match Skip floor transitions. Shuffle to replace.`,
          'info',
        );
      }
    }
  }

  function handleShuffle() {
    if (!baseDay) {
      return;
    }
    const floorSet = new Set(floorSlotsInPreview);
    const pinnedForRun = archetypeChangedPendingShuffle
      ? []
      : noFloorTransitions
        ? pinnedSlotIds.filter((id) => !floorSet.has(id))
        : pinnedSlotIds;

    const config: RemixConfig = {
      targetDate: selectedDate,
      equipmentProfile,
      archetypeId,
      intensity,
      noFloorTransitions,
      pinnedSlotIds: pinnedForRun,
    };
    const nextBlocks = onBuildRemix(config, baseDay, blocks);
    const validSlotIds = new Set<string>();
    const retainedPins: string[] = [];
    const retainedSwaps: Record<string, ExerciseId> = {};
    const pinnedSet = new Set(pinnedForRun);
    let remainingFloor = 0;

    for (const block of nextBlocks) {
      for (const slot of block.exercises) {
        validSlotIds.add(slot.slotId);
        const candidateSwap = pinnedSet.has(slot.slotId) ? slotSwaps[slot.slotId] : undefined;
        const resolved = resolveSlotExercise(
          slot,
          equipmentProfile,
          candidateSwap ? { [slot.slotId]: candidateSwap } : undefined,
          checkInTier,
          exercises,
        );
        const isFloor = Boolean(resolved.exercise?.floorTransition);
        if (noFloorTransitions && isFloor) {
          remainingFloor += 1;
          continue;
        }
        if (pinnedSet.has(slot.slotId)) {
          retainedPins.push(slot.slotId);
          if (candidateSwap) {
            retainedSwaps[slot.slotId] = candidateSwap;
          }
        }
      }
    }

    setBlocks(nextBlocks);
    setPreviewArchetypeId(archetypeId);
    setUsedRemixBlocks(true);
    setPinnedSlotIds(retainedPins);
    setSlotSwaps(retainedSwaps);
    setExpandedSlotId((prev) => (prev && validSlotIds.has(prev) ? prev : null));
    setSwappingSlotId(null);
    setShuffleCount((c) => c + 1);

    const archName = archetypes[archetypeId]?.name ?? archetypeId;
    if (noFloorTransitions && remainingFloor > 0) {
      onNotify(
        `Shuffled ${archName}, but ${remainingFloor} floor drill${remainingFloor === 1 ? '' : 's'} remain. Swap them out or turn off Skip floor transitions.`,
        'warn',
      );
      return;
    }
    onNotify(`Shuffled ${archName} for ${formatDayShort(selectedDate)}.`, 'safe');
  }

  function handleTogglePin(slotId: string) {
    const isCurrentlyPinned = pinnedSlotIds.includes(slotId);
    if (!isCurrentlyPinned && noFloorTransitions && floorSlotsInPreview.includes(slotId)) {
      onNotify('Turn off Skip floor transitions before pinning a floor drill.', 'info');
      return;
    }
    setPinnedSlotIds((prev) =>
      prev.includes(slotId) ? prev.filter((id) => id !== slotId) : [...prev, slotId],
    );
  }

  function handleToggleExpand(slotId: string) {
    setExpandedSlotId((prev) => (prev === slotId ? null : slotId));
  }

  function handleToggleSwap(slotId: string) {
    setSwappingSlotId((prev) => (prev === slotId ? null : slotId));
  }

  function handleSwapSlot(slotId: string, exerciseId: ExerciseId | null) {
    setSlotSwaps((prev) => {
      const next = { ...prev };
      if (exerciseId === null) {
        delete next[slotId];
      } else {
        next[slotId] = exerciseId;
      }
      return next;
    });
    setSwappingSlotId(null);
  }

  function persistCurrentWorkout(): string | null {
    if (!baseDay || needsReshuffle) {
      return null;
    }

    const archMeta = archetypes[previewArchetypeId];
    const override: CustomDayOverride = usedRemixBlocks
      ? {
          date: selectedDate,
          slotSwaps: { ...slotSwaps },
          remixedArchetypeId: previewArchetypeId,
          remixedTitle: `${archMeta?.name ?? previewArchetypeId}: Custom ${INTENSITY_LABELS[intensity]}`,
          remixedBlocks: blocks,
          intensity,
        }
      : {
          date: selectedDate,
          slotSwaps: { ...slotSwaps },
          intensity,
        };

    if (equipmentProfile !== store.state.equipmentProfile) {
      store.setEquipmentProfile(equipmentProfile);
    }
    if (intensity !== store.state.intensity) {
      store.setIntensity(intensity);
    }
    store.saveCustomOverride(override);
    return selectedDate;
  }

  function handleSave() {
    const savedDate = persistCurrentWorkout();
    if (!savedDate) {
      onNotify(
        archetypeChangedPendingShuffle
          ? 'Shuffle to preview your new focus before saving.'
          : 'Shuffle or swap out floor drills before saving.',
        'warn',
      );
      return;
    }
    const archName = archetypes[previewArchetypeId]?.name ?? previewArchetypeId;
    onNotify(`Saved ${archName} remix to ${formatDayShort(savedDate)}.`, 'safe');
  }

  function handleSaveAndStart() {
    if (needsReshuffle) {
      onNotify(
        archetypeChangedPendingShuffle
          ? 'Shuffle to preview your new focus before starting.'
          : 'Shuffle or swap out floor drills before starting.',
        'warn',
      );
      return;
    }
    if (isRedDay) {
      const savedDate = persistCurrentWorkout();
      if (savedDate) {
        onNotify(
          `Saved remix to ${formatDayShort(savedDate)}. Timer paused because a Red check-in is logged.`,
          'warn',
        );
      }
      return;
    }
    const savedDate = persistCurrentWorkout();
    if (!savedDate) {
      return;
    }
    onNotify(`Saved remix to ${formatDayShort(savedDate)}. Starting timer.`, 'safe');
    onStartTimer(savedDate);
  }

  function handleConfirmRestore() {
    if (!baseDay) {
      return;
    }
    store.clearCustomOverride(selectedDate);
    setConfirmRestoreOpen(false);
    setArchetypeId(baseDay.archetypeId);
    setPreviewArchetypeId(baseDay.archetypeId);
    setBlocks(baseDay.blocks);
    setUsedRemixBlocks(false);
    setSlotSwaps({});
    setPinnedSlotIds([]);
    setExpandedSlotId(null);
    setSwappingSlotId(null);
    onNotify(`Restored original workout for ${formatDayShort(selectedDate)}.`, 'info');
  }

  const previewArch = archetypes[previewArchetypeId];
  const selectedArch = archetypes[archetypeId];
  const orderedArchetypes = ARCHETYPE_ORDER.map((id) => archetypes[id]).filter(Boolean);
  const swapCount = Object.keys(slotSwaps).length;
  const activeKitMeta = equipmentProfiles.find((p) => p.id === equipmentProfile);

  const previewStatusParts = [
    formatDayShort(selectedDate),
    INTENSITY_LABELS[intensity],
    shuffleCount > 0 ? `Fresh mix #${shuffleCount}` : null,
    pinnedSlotIds.length > 0 ? `${pinnedSlotIds.length} pinned` : null,
    swapCount > 0 ? `${swapCount} swapped` : null,
  ].filter(Boolean);

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1>Remix a session</h1>
      </header>

      {isRedDay ? (
        <div id={redNoticeId} className="note note-danger" role="status">
          <strong>Red check-in logged for {formatDayShort(selectedDate)}.</strong> Pause
          training today and follow your clinician&apos;s guidance. You can still save edits
          for later, or update your check-in in Safety.
        </div>
      ) : isAmberDay ? (
        <div className="note note-warn" role="status">
          <strong>Amber check-in logged for {formatDayShort(selectedDate)}.</strong> Gentler
          swaps are applied automatically where available, and Gentle effort is recommended.
        </div>
      ) : null}

      <div className={styles.splitLayout}>
        <aside className={styles.controlsRail} aria-label="Session preferences">
          <div className={styles.mobileSummaryBar}>
            <div className={styles.mobileSummaryCopy}>
              <span className={styles.mobileSummaryMain}>
                {formatDayShort(selectedDate)} · {selectedArch?.name ?? archetypeId}
              </span>
              <span className={styles.mobileSummarySub}>
                {activeKitMeta?.shortLabel ?? equipmentProfile} · {INTENSITY_LABELS[intensity]}
                {noFloorTransitions ? ' · No floor' : ''}
              </span>
            </div>
            <button
              type="button"
              className={styles.mobileEditBtn}
              aria-expanded={controlsOpen}
              aria-controls={controlsPanelId}
              onClick={() => setControlsOpen((prev) => !prev)}
            >
              <SlidersHorizontal size={15} strokeWidth={2} aria-hidden="true" />
              <span>{controlsOpen ? 'Done' : 'Edit'}</span>
            </button>
          </div>

          <div
            id={controlsPanelId}
            className={styles.controlsFields}
            data-open={controlsOpen ? 'true' : 'false'}
          >
            <div className={styles.fieldGroup}>
              <label htmlFor={daySelectId} className={styles.fieldLabel}>
                Day
              </label>
              <select
                id={daySelectId}
                className={styles.daySelect}
                value={selectedDate}
                onChange={(event) => loadDateState(event.target.value)}
              >
                {plan.map((day) => {
                  const overridden = hasOverrideData(store.state.customOverrides[day.date]);
                  const archName = archetypes[day.archetypeId]?.name ?? day.archetypeId;
                  return (
                    <option key={day.date} value={day.date}>
                      {formatDayFull(day.date)} · Day {day.dayNumber} · {archName}
                      {overridden ? ' (Custom)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel} id="remix-arch-label">
                Focus
              </span>
              <div className={styles.focusGrid} role="group" aria-labelledby="remix-arch-label">
                {orderedArchetypes.map((arch) => (
                  <button
                    key={arch.id}
                    type="button"
                    className={styles.focusBtn}
                    aria-pressed={archetypeId === arch.id}
                    onClick={() => setArchetypeId(arch.id)}
                  >
                    {arch.name}
                  </button>
                ))}
              </div>
              {selectedArch ? (
                <p className={styles.controlNote}>{selectedArch.subtitle}</p>
              ) : null}
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel} id="remix-kit-label">
                Equipment
              </span>
              <div className={styles.segmented} role="group" aria-labelledby="remix-kit-label">
                {equipmentProfiles.map((profile) => (
                  <button
                    key={profile.id}
                    type="button"
                    className={styles.segmentBtn}
                    aria-pressed={equipmentProfile === profile.id}
                    onClick={() => setEquipmentProfile(profile.id)}
                  >
                    {profile.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Effort</span>
              <IntensityPicker value={intensity} onChange={setIntensity} />
            </div>

            <button
              type="button"
              className={styles.floorToggleBtn}
              aria-pressed={noFloorTransitions}
              onClick={handleToggleNoFloor}
            >
              <Footprints size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Skip floor transitions</span>
            </button>
          </div>

          <div className={styles.shuffleWrap}>
            <button
              type="button"
              className={styles.shuffleBtn}
              aria-label="Shuffle session"
              onClick={handleShuffle}
            >
              <Shuffle size={18} strokeWidth={2} aria-hidden="true" />
              <span>Shuffle</span>
            </button>

            {needsReshuffle ? (
              <p id={shufflePromptId} className={styles.pendingNote} role="status">
                {archetypeChangedPendingShuffle && floorViolation ? (
                  <>
                    <strong>{selectedArch?.name}</strong> selected and{' '}
                    <strong>{floorSlotsInPreview.length}</strong> floor{' '}
                    {floorSlotsInPreview.length === 1 ? 'drill remains' : 'drills remain'}.
                    Shuffle to preview before saving or starting.
                  </>
                ) : archetypeChangedPendingShuffle ? (
                  <>
                    <strong>{selectedArch?.name}</strong> selected. Shuffle to preview before
                    saving or starting.
                  </>
                ) : (
                  <>
                    <strong>{floorSlotsInPreview.length}</strong> floor{' '}
                    {floorSlotsInPreview.length === 1 ? 'drill is' : 'drills are'} still in
                    this preview. Shuffle or swap them out before saving or starting.
                  </>
                )}
              </p>
            ) : null}
          </div>
        </aside>

        <section className={styles.previewCol} aria-labelledby="remix-preview-title">
          <div className={styles.previewHeader}>
            <div className={styles.previewTitleGroup}>
              <h2 id="remix-preview-title" className={styles.previewTitle}>
                {previewArch?.name ?? previewArchetypeId}
              </h2>
              <p className={styles.previewMeta}>{previewStatusParts.join(' · ')}</p>
            </div>
            <span className={styles.durationReadout}>
              {formatMinutesSeconds(totalSeconds)}
            </span>
          </div>

          <div className={styles.timelineSection}>
            <TimelineBarSvg
              segments={timelineSegments}
              totalSeconds={totalSeconds > 0 ? totalSeconds : 2700}
              compact
              ariaLabel={`Remixed workout timeline totaling ${formatMinutesSeconds(totalSeconds)}`}
            />

            <details className={styles.zoneDisclosure}>
              <summary className={styles.zoneSummary}>
                <span>Zone details</span>
                <ChevronDown className={styles.zoneChevron} size={15} strokeWidth={2} aria-hidden="true" />
              </summary>
              <div className={styles.zoneDetailsBody}>
                <ul className={styles.zoneList} role="list" aria-label="Time by heart rate zone">
                  {zoneSummary.entries.map((entry) => (
                    <li key={entry.zone} className={styles.zoneItem}>
                      <HrZoneBadge zone={entry.zone} compact />
                      <span className={styles.zoneMin}>{entry.minutes}m</span>
                    </li>
                  ))}
                </ul>
                {zoneSummary.profile.length > 0 ? (
                  <div className={styles.sparkWrap}>
                    <HrSparklineSvg
                      profile={zoneSummary.profile}
                      zoneMinutes={zoneSummary.minutesByZone}
                      ariaLabel="Heart rate zone profile across blocks"
                    />
                  </div>
                ) : null}
              </div>
            </details>
          </div>

          <div className={styles.actionStrip} role="region" aria-label="Save or start remix">
            <button
              type="button"
              className={styles.saveBtn}
              disabled={needsReshuffle}
              aria-describedby={needsReshuffle ? shufflePromptId : undefined}
              onClick={handleSave}
            >
              <Save size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Save to {formatDayShort(selectedDate)}</span>
            </button>

            <button
              type="button"
              className={styles.saveStartBtn}
              disabled={isRedDay || needsReshuffle}
              aria-describedby={
                isRedDay && needsReshuffle
                  ? `${redNoticeId} ${shufflePromptId}`
                  : isRedDay
                    ? redNoticeId
                    : needsReshuffle
                      ? shufflePromptId
                      : undefined
              }
              onClick={handleSaveAndStart}
            >
              <Play size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Save &amp; Start</span>
            </button>

            <button
              type="button"
              className={styles.openIconBtn}
              aria-label="Open in Today"
              title="Open in Today"
              onClick={() => onNavigate({ view: 'today', date: selectedDate })}
            >
              <span className={styles.openBtnText}>Open</span>
              <ArrowUpRight size={16} strokeWidth={2} aria-hidden="true" />
            </button>

            {isCustomized ? (
              <button
                type="button"
                className={styles.textActionBtn}
                onClick={() => setConfirmRestoreOpen(true)}
              >
                <RotateCcw size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Restore original</span>
              </button>
            ) : null}
          </div>

          <div className={styles.blockList}>
            {blocks.map((block) => {
              const profileNote = block.notesByProfile?.[equipmentProfile];
              const displayZone: HeartRateZone =
                intensity === 'gentle' && block.hrZone >= 4 ? 3 : block.hrZone;

              return (
                <article key={block.id} className={styles.blockSection}>
                  <div className={styles.blockHeader}>
                    <h3 className={styles.blockTitle}>{block.label}</h3>
                    <div className={styles.blockMeta}>
                      <span className={styles.blockDur}>
                        {formatBlockMinutes(block.durationSec)}
                      </span>
                      <HrZoneBadge zone={displayZone} maxZone={block.hrZoneMax} compact />
                      {block.rounds && block.rounds > 1 ? (
                        <span className={styles.blockRounds}>{`${block.rounds} rds`}</span>
                      ) : null}
                    </div>
                  </div>

                  {profileNote ? <p className={styles.profileNote}>{profileNote}</p> : null}

                  <ul className={styles.exerciseList} role="list">
                    {block.exercises.map((slot) => (
                      <li key={slot.slotId} className={styles.exerciseListItem}>
                        <RemixExerciseRow
                          slot={slot}
                          equipmentProfile={equipmentProfile}
                          intensity={intensity}
                          checkInTier={checkInTier}
                          noFloorTransitions={noFloorTransitions}
                          exercises={exercises}
                          swappedExerciseId={slotSwaps[slot.slotId]}
                          isPinned={pinnedSlotIds.includes(slot.slotId)}
                          isExpanded={expandedSlotId === slot.slotId}
                          isSwapOpen={swappingSlotId === slot.slotId}
                          timerOpen={timerOpen}
                          onToggleExpand={handleToggleExpand}
                          onTogglePin={handleTogglePin}
                          onToggleSwap={handleToggleSwap}
                          onSwap={handleSwapSlot}
                        />
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmRestoreOpen}
        title={`Restore original ${formatDayShort(selectedDate)}?`}
        message="This removes your saved remix, swaps, and custom effort for this day and brings back the default January 2027 session."
        confirmLabel="Restore original"
        cancelLabel="Keep custom"
        tone="danger"
        onConfirm={handleConfirmRestore}
        onCancel={() => setConfirmRestoreOpen(false)}
      />
    </div>
  );
}
