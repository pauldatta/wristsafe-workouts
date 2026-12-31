import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  Footprints,
  Play,
  RotateCcw,
  Save,
  Shuffle,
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
import { ArchetypeBadge } from '../common/ArchetypeBadge';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { HrSparklineSvg } from '../common/HrSparklineSvg';
import { HrZoneBadge } from '../common/HrZoneBadge';
import { TimelineBarSvg } from '../common/TimelineBarSvg';
import { WristSafeBadge } from '../common/WristSafeBadge';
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
  onBuildRemix,
  onNavigate,
  onStartTimer,
  onNotify,
}: RemixViewProps) {
  const daySelectId = useId();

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
  const checkIn = store.state.checkIns[selectedDate];
  const isAmberDay = checkIn?.tier === 'amber';
  const isRedDay = checkIn?.tier === 'red';
  const archetypeChangedPendingShuffle = archetypeId !== previewArchetypeId;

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
        <h1>Workout remix builder</h1>
        <p className={styles.heroLead}>No January 2027 sessions are loaded yet.</p>
      </div>
    );
  }

  function handleShuffle() {
    if (!baseDay) {
      return;
    }
    const pinnedForRun = archetypeChangedPendingShuffle ? [] : pinnedSlotIds;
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
    for (const block of nextBlocks) {
      for (const slot of block.exercises) {
        validSlotIds.add(slot.slotId);
      }
    }
    const retainedPins = pinnedForRun.filter((id) => validSlotIds.has(id));
    const retainedSwaps: Record<string, ExerciseId> = {};
    for (const pinId of retainedPins) {
      if (slotSwaps[pinId]) {
        retainedSwaps[pinId] = slotSwaps[pinId];
      }
    }

    setBlocks(nextBlocks);
    setPreviewArchetypeId(archetypeId);
    setUsedRemixBlocks(true);
    setPinnedSlotIds(retainedPins);
    setSlotSwaps(retainedSwaps);
    setShuffleCount((c) => c + 1);

    const archName = archetypes[archetypeId]?.name ?? archetypeId;
    onNotify(`Built a fresh 45-minute ${archName} session.`, 'safe');
  }

  function handleTogglePin(slotId: string) {
    setPinnedSlotIds((prev) =>
      prev.includes(slotId) ? prev.filter((id) => id !== slotId) : [...prev, slotId],
    );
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
  }

  function persistCurrentWorkout(): string {
    if (!baseDay) {
      return selectedDate;
    }
    let finalBlocks = blocks;
    let finalSwaps = slotSwaps;
    let includeBlocks = usedRemixBlocks;

    if (archetypeChangedPendingShuffle) {
      const config: RemixConfig = {
        targetDate: selectedDate,
        equipmentProfile,
        archetypeId,
        intensity,
        noFloorTransitions,
        pinnedSlotIds: [],
      };
      finalBlocks = onBuildRemix(config, baseDay, blocks);
      finalSwaps = {};
      includeBlocks = true;
      setBlocks(finalBlocks);
      setPreviewArchetypeId(archetypeId);
      setUsedRemixBlocks(true);
      setSlotSwaps({});
      setPinnedSlotIds([]);
    }

    const archMeta = archetypes[archetypeId];
    const override: CustomDayOverride = includeBlocks
      ? {
          date: selectedDate,
          slotSwaps: { ...finalSwaps },
          remixedArchetypeId: archetypeId,
          remixedTitle: `${archMeta?.name ?? archetypeId}: Custom ${INTENSITY_LABELS[intensity]}`,
          remixedBlocks: finalBlocks,
          intensity,
        }
      : {
          date: selectedDate,
          slotSwaps: { ...finalSwaps },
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
    const archName = archetypes[archetypeId]?.name ?? archetypeId;
    onNotify(`Saved ${archName} remix to ${formatDayShort(savedDate)}.`, 'safe');
  }

  function handleSaveAndStart() {
    const savedDate = persistCurrentWorkout();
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
    onNotify(`Restored original workout for ${formatDayShort(selectedDate)}.`, 'info');
  }

  const previewArch = archetypes[previewArchetypeId];
  const selectedArch = archetypes[archetypeId];
  const orderedArchetypes = ARCHETYPE_ORDER.map((id) => archetypes[id]).filter(Boolean);
  const swapCount = Object.keys(slotSwaps).length;

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroMeta}>
          <span className="eyebrow">Custom Workout Builder</span>
          <WristSafeBadge label="0% Right Wrist Load · Locked 45:00" />
        </div>
        <h1>Remix a 45-minute session</h1>
        <p className={styles.heroLead}>
          Pick any January day, choose your focus, kit, and intensity, then shuffle or swap single
          drills. Every option in this builder guarantees zero right-wrist load.
        </p>
      </header>

      {isRedDay ? (
        <div className="note note-danger" role="status">
          <strong>Red brace check-in logged for {formatDayShort(selectedDate)}.</strong> Consider
          skipping today and logging a guilt-free rest day in the Safety playbook.
        </div>
      ) : isAmberDay ? (
        <div className="note note-warn" role="status">
          <strong>Amber brace check-in logged for {formatDayShort(selectedDate)}.</strong> Gentle
          mode is recommended today, and higher-demand drills are flagged below for easy swapping.
        </div>
      ) : null}

      <section className={styles.labFrame} aria-labelledby="remix-controls-heading">
        <span className={styles.labPill} aria-hidden="true">
          Interactive
        </span>

        <div className="section-head">
          <span className="sec-num">01</span>
          <h2 id="remix-controls-heading">Tune your session</h2>
        </div>

        <div className={styles.controlGrid}>
          <div className={styles.fieldGroup}>
            <label htmlFor={daySelectId} className={styles.fieldLabel}>
              Target January 2027 day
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
            <span className={styles.fieldLabel} id="remix-kit-label">
              Equipment profile
            </span>
            <div className={styles.kitRow} role="group" aria-labelledby="remix-kit-label">
              {equipmentProfiles.map((profile) => {
                const showSubtitle =
                  profile.label.trim().toLowerCase() !== profile.shortLabel.trim().toLowerCase();
                return (
                  <button
                    key={profile.id}
                    type="button"
                    className={styles.kitBtn}
                    aria-pressed={equipmentProfile === profile.id}
                    onClick={() => setEquipmentProfile(profile.id)}
                  >
                    <span className={styles.kitBtnTitle}>{profile.shortLabel}</span>
                    {showSubtitle ? (
                      <span className={styles.kitBtnDesc}>{profile.label}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className={styles.fieldGroup}>
          <span className={styles.fieldLabel} id="remix-arch-label">
            Focus archetype
          </span>
          <div className={styles.archGrid} role="group" aria-labelledby="remix-arch-label">
            {orderedArchetypes.map((arch) => (
              <button
                key={arch.id}
                type="button"
                className={styles.archBtn}
                data-category={arch.category}
                aria-pressed={archetypeId === arch.id}
                onClick={() => setArchetypeId(arch.id)}
              >
                <span className={styles.archBtnTop}>
                  <span className={styles.archBtnName}>{arch.name}</span>
                  <HrZoneBadge zone={arch.primaryHrZone} compact />
                </span>
                <span className={styles.archBtnSub}>{arch.subtitle}</span>
              </button>
            ))}
          </div>
        </div>

        <div className={styles.fieldGroup}>
          <span className={styles.fieldLabel}>Intensity dial</span>
          <IntensityPicker value={intensity} onChange={setIntensity} />
        </div>

        <div className={styles.shuffleRow}>
          <button
            type="button"
            className={styles.shuffleBtn}
            onClick={handleShuffle}
          >
            <Shuffle size={19} strokeWidth={2} aria-hidden="true" />
            <span>Shuffle Fresh 45-Min Workout</span>
          </button>

          <button
            type="button"
            className={styles.floorToggleBtn}
            aria-pressed={noFloorTransitions}
            onClick={() => setNoFloorTransitions((prev) => !prev)}
          >
            <Footprints size={17} strokeWidth={1.75} aria-hidden="true" />
            <span>Skip floor transitions</span>
          </button>
        </div>

        {archetypeChangedPendingShuffle ? (
          <p className={styles.pendingNote} role="status">
            Selected <strong>{selectedArch?.name}</strong>. Tap{' '}
            <strong>Shuffle Fresh 45-Min Workout</strong> to preview its drills now, or Save to
            generate and apply it directly.
          </p>
        ) : null}
      </section>

      <section className={styles.section} aria-labelledby="remix-preview-heading">
        <div className="section-head">
          <span className="sec-num">02</span>
          <h2 id="remix-preview-heading">Live 45-minute preview</h2>
        </div>

        <div className={`card ${styles.previewCard}`}>
          <div className={styles.previewTop}>
            <div className={styles.previewBadges}>
              {previewArch ? (
                <ArchetypeBadge name={previewArch.name} category={previewArch.category} />
              ) : null}
              <span className={styles.previewPill}>{INTENSITY_LABELS[intensity]}</span>
              <WristSafeBadge compact />
              {pinnedSlotIds.length > 0 ? (
                <span className={styles.previewPillMuted}>
                  {pinnedSlotIds.length} pinned
                </span>
              ) : null}
              {swapCount > 0 ? (
                <span className={styles.previewPillMuted}>{swapCount} swapped</span>
              ) : null}
              {shuffleCount > 0 ? (
                <span className={styles.previewPillMuted}>Fresh mix #{shuffleCount}</span>
              ) : null}
            </div>

            <div className={styles.durationLock}>
              <Clock size={16} strokeWidth={2} aria-hidden="true" />
              <span className="tabular">{formatMinutesSeconds(totalSeconds)}</span>
            </div>
          </div>

          <div className={styles.previewBody}>
            <div className={styles.previewTimelineCol}>
              <div className={styles.timelineBox}>
                <TimelineBarSvg
                  segments={timelineSegments}
                  totalSeconds={totalSeconds > 0 ? totalSeconds : 2700}
                  ariaLabel={`Remixed workout timeline totaling ${formatMinutesSeconds(totalSeconds)}`}
                />
              </div>

              <ul className={styles.zonePillList} role="list" aria-label="Time by heart rate zone">
                {zoneSummary.entries.map((entry) => (
                  <li key={entry.zone} className={styles.zonePillItem}>
                    <HrZoneBadge zone={entry.zone} compact />
                    <span className={styles.zoneMin}>{entry.minutes}m</span>
                  </li>
                ))}
              </ul>
            </div>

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
        </div>
      </section>

      <section className={styles.section} aria-labelledby="remix-blocks-heading">
        <div className="section-head">
          <span className="sec-num">03</span>
          <h2 id="remix-blocks-heading">Inspect, pin, or swap drills</h2>
        </div>

        <p className={styles.blocksHint}>
          Pin favorites before shuffling to keep them locked in. Swap any single drill for a
          verified wrist-safe option matching your selected kit.
        </p>

        <div className={styles.blockList}>
          {blocks.map((block, index) => {
            const profileNote = block.notesByProfile?.[equipmentProfile];
            const displayZone: HeartRateZone =
              intensity === 'gentle' && block.hrZone >= 4 ? 3 : block.hrZone;

            return (
              <article key={block.id} className={`card ${styles.blockCard}`}>
                <div className={styles.blockHeader}>
                  <div className={styles.blockTitleGroup}>
                    <span className={styles.blockNum}>
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <h3 className={styles.blockTitle}>{block.label}</h3>
                      <p className={styles.blockSummary}>{block.summary}</p>
                    </div>
                  </div>
                  <div className={styles.blockBadges}>
                    <span className={styles.blockDur}>
                      {formatBlockMinutes(block.durationSec)}
                    </span>
                    <HrZoneBadge zone={displayZone} maxZone={block.hrZoneMax} compact />
                    {block.rounds && block.rounds > 1 ? (
                      <span className={styles.blockRounds}>{`${block.rounds} rounds`}</span>
                    ) : null}
                  </div>
                </div>

                {profileNote ? <p className={styles.profileNote}>{profileNote}</p> : null}

                <ul className={styles.exerciseList} role="list">
                  {block.exercises.map((slot) => (
                    <li key={slot.slotId}>
                      <RemixExerciseRow
                        slot={slot}
                        equipmentProfile={equipmentProfile}
                        intensity={intensity}
                        noFloorTransitions={noFloorTransitions}
                        exercises={exercises}
                        swappedExerciseId={slotSwaps[slot.slotId]}
                        isPinned={pinnedSlotIds.includes(slot.slotId)}
                        isAmberDay={isAmberDay}
                        onTogglePin={handleTogglePin}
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

      <div className={styles.saveBar} role="region" aria-label="Save or restore remix">
        <div className={styles.savePrimaryGroup}>
          <button
            type="button"
            className={styles.saveBtn}
            onClick={handleSave}
          >
            <Save size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>Save to {formatDayShort(selectedDate)}</span>
          </button>

          <button
            type="button"
            className={styles.saveStartBtn}
            onClick={handleSaveAndStart}
          >
            <Play size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>Save &amp; Start Timer</span>
          </button>

          <button
            type="button"
            className={styles.openTodayBtn}
            onClick={() => onNavigate({ view: 'today', date: selectedDate })}
          >
            <span>Open in Today</span>
            <ArrowUpRight size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {isCustomized ? (
          <button
            type="button"
            className={styles.restoreBtn}
            onClick={() => setConfirmRestoreOpen(true)}
          >
            <RotateCcw size={17} strokeWidth={1.75} aria-hidden="true" />
            <span>Restore Original Day</span>
          </button>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmRestoreOpen}
        title={`Restore original ${formatDayShort(selectedDate)}?`}
        message="This removes your saved remix, swaps, and custom intensity for this day and brings back the default January 2027 session."
        confirmLabel="Restore Original"
        cancelLabel="Keep Custom"
        tone="danger"
        onConfirm={handleConfirmRestore}
        onCancel={() => setConfirmRestoreOpen(false)}
      />
    </div>
  );
}
