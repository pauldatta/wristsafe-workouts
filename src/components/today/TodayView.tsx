import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Moon,
  Play,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { MouseEvent } from 'react';
import type { TimelineSegment, TodayViewProps } from '../../types/store';
import type {
  BlockExercise,
  CheckInTier,
  EquipmentItemId,
  Exercise,
  ExerciseId,
  HeartRateZone,
  IntensityLevel,
  WorkoutBlock,
} from '../../types/workout';
import { formatHashRoute } from '../../hooks/useHashRoute';
import {
  formatClock,
  formatDurationMinutes,
  formatShortDate,
  getAdjacentDate,
} from '../../utils/dateUtils';
import { resolveSlotExercise } from '../../utils/timerTimeline';
import { ArchetypeBadge } from '../common/ArchetypeBadge';
import { BodyFocusSvg } from '../common/BodyFocusSvg';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { HrSparklineSvg } from '../common/HrSparklineSvg';
import { HrZoneBadge } from '../common/HrZoneBadge';
import { StudioMedia } from '../common/StudioMedia';
import { TimelineBarSvg } from '../common/TimelineBarSvg';
import { WristSafeBadge } from '../common/WristSafeBadge';
import { ActionDock } from './ActionDock';
import { DaySwitcher } from './DaySwitcher';
import { ExerciseCard } from './ExerciseCard';
import { SwapSheet } from './SwapSheet';
import styles from './TodayView.module.css';

interface ResolvedSlot {
  readonly blockExercise: BlockExercise;
  readonly defaultExercise: Exercise | null;
  readonly exercise: Exercise | null;
  readonly isAmberSwap: boolean;
  readonly isCustomSwap: boolean;
  readonly candidateIds: readonly ExerciseId[];
}

interface ResolvedBlock {
  readonly block: WorkoutBlock;
  readonly slots: readonly ResolvedSlot[];
}

const INTENSITY_OPTIONS: readonly {
  readonly id: IntensityLevel;
  readonly label: string;
  readonly hint: string;
}[] = [
  { id: 'gentle', label: 'Gentle', hint: 'RPE 5 to 6 · extra rest, caps peaks at Z3' },
  { id: 'standard', label: 'Standard', hint: 'RPE 7 to 8 · programmed studio pacing' },
  { id: 'spicy', label: 'Spicy', hint: 'RPE 8 to 9 · crisp peaks, keep right wrist unloaded in guard' },
];

const CHECK_IN_OPTIONS: readonly { readonly tier: CheckInTier; readonly label: string }[] = [
  { tier: 'green', label: 'Comfy' },
  { tier: 'amber', label: 'Tired' },
  { tier: 'red', label: 'Sore or swollen' },
];

function collectCandidateIds(
  blockExercise: BlockExercise,
  defaultEx: Exercise | null,
  currentEx: Exercise | null,
): ExerciseId[] {
  const ids: ExerciseId[] = [];
  const push = (id?: ExerciseId) => {
    if (id && !ids.includes(id)) {
      ids.push(id);
    }
  };
  if (defaultEx) push(defaultEx.id);
  for (const id of blockExercise.swapOptionIds ?? []) push(id);
  for (const id of defaultEx?.swapPool ?? []) push(id);
  for (const id of currentEx?.swapPool ?? []) push(id);
  push(defaultEx?.amberSwapId);
  return ids;
}

export function TodayView({
  day,
  defaultDate,
  dateNotice,
  phases,
  plan,
  archetypes,
  hrZones,
  exercises,
  equipmentLabels,
  equipmentProfiles,
  store,
  timerSnapshot,
  timerOpen,
  onStartTimer,
  onNavigate,
  onNotify,
}: TodayViewProps) {
  const isTimerOpen = timerOpen ?? timerSnapshot.isOpen;
  const [expandedSlotId, setExpandedSlotId] = useState<string | null>(null);
  const [swapSlotId, setSwapSlotId] = useState<string | null>(null);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);

  const { state } = store;
  const equipmentProfile = state.equipmentProfile;
  const override = state.customOverrides[day.date];

  useEffect(() => {
    setExpandedSlotId(null);
    setSwapSlotId(null);
    setRestoreConfirmOpen(false);
  }, [day.date]);

  useEffect(() => {
    setExpandedSlotId(null);
  }, [override?.remixedBlocks]);
  const intensity = override?.intensity ?? state.intensity;
  const checkIn = state.checkIns[day.date];
  const isCompleted = state.completedDates.includes(day.date);
  const isRestProtected = state.restProtectedDates.includes(day.date);
  const isRedCheckIn = checkIn?.tier === 'red';
  const hasOverride = Boolean(override);

  const currentProfileMeta =
    equipmentProfiles.find((item) => item.id === equipmentProfile) ?? equipmentProfiles[0];
  const activeArchetypeId = override?.remixedArchetypeId ?? day.archetypeId;
  const archetype = archetypes[activeArchetypeId] ?? archetypes[day.archetypeId];
  const activeTitle = override?.remixedTitle ?? day.title;
  const activeBlocks = override?.remixedBlocks ?? day.blocks;
  const activePhase = phases.find((phase) => phase.id === day.phaseId) ?? phases[0];

  const { resolvedBlocks, amberSwapCount, totalSlots, checkedSlotsCount, requiredGear } =
    useMemo(() => {
      let amberCount = 0;
      let slotTotal = 0;
      let checkedTotal = 0;
      const gearSet = new Set<EquipmentItemId>();

      const blocks: ResolvedBlock[] = activeBlocks.map((block) => {
        const slots: ResolvedSlot[] = block.exercises.map((blockExercise) => {
          const resolvedSlot = resolveSlotExercise(
            blockExercise,
            equipmentProfile,
            override?.slotSwaps,
            checkIn?.tier ?? 'green',
            exercises,
          );
          const defaultExercise = exercises[resolvedSlot.originalExerciseId] ?? null;
          const resolved = resolvedSlot.exercise ?? defaultExercise;
          const isAmberSwap = resolvedSlot.isAmberSwap;
          if (isAmberSwap) {
            amberCount += 1;
          }
          const isCustomSwap = Boolean(resolvedSlot.isCustomSwap && !isAmberSwap);
          const candidateIds = collectCandidateIds(blockExercise, defaultExercise, resolved);

          if (resolved) {
            slotTotal += 1;
            if (state.checkedSlots[`${day.date}::${blockExercise.slotId}`]) {
              checkedTotal += 1;
            }
            for (const gear of resolved.equipment) {
              if (gear !== 'none') {
                gearSet.add(gear);
              }
            }
          }

          return {
            blockExercise,
            defaultExercise,
            exercise: resolved,
            isAmberSwap,
            isCustomSwap,
            candidateIds,
          };
        });
        return { block, slots };
      });

      return {
        resolvedBlocks: blocks,
        amberSwapCount: amberCount,
        totalSlots: slotTotal,
        checkedSlotsCount: checkedTotal,
        requiredGear: Array.from(gearSet),
      };
    }, [
      activeBlocks,
      checkIn?.tier,
      day.date,
      equipmentProfile,
      exercises,
      override?.slotSwaps,
      state.checkedSlots,
    ]);

  const { timelineSegments, zoneMinutes } = useMemo(() => {
    const mins: Record<HeartRateZone, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const segments: TimelineSegment[] = activeBlocks.map((block) => {
      const zone: HeartRateZone =
        intensity === 'gentle' ? (Math.min(block.hrZone, 3) as HeartRateZone) : block.hrZone;
      mins[zone] += block.durationSec / 60;
      return {
        id: block.id,
        label: block.label,
        seconds: block.durationSec,
        zone,
      };
    });
    return { timelineSegments: segments, zoneMinutes: mins };
  }, [activeBlocks, intensity]);

  const activeSwapSlot = useMemo(() => {
    if (!swapSlotId) {
      return null;
    }
    for (const entry of resolvedBlocks) {
      const found = entry.slots.find((slot) => slot.blockExercise.slotId === swapSlotId);
      if (found) {
        return found;
      }
    }
    return null;
  }, [resolvedBlocks, swapSlotId]);

  const isResumableForDay =
    !timerSnapshot.isOpen &&
    (timerSnapshot.status === 'running' || timerSnapshot.status === 'paused') &&
    timerSnapshot.date === day.date;
  const isResumableOtherDay =
    !timerSnapshot.isOpen &&
    (timerSnapshot.status === 'running' || timerSnapshot.status === 'paused') &&
    timerSnapshot.date !== day.date;
  const startCtaLabel = isResumableForDay
    ? `Resume · ${formatClock(timerSnapshot.stepRemainingSec)}`
    : 'Start 45-Min Timer';

  // Show the Gentle Kickoff intro loop on the default day only when no drill is selected
  // and no timer is active; StudioMedia handles reduced-motion, saveData, and pause control.
  const useDefaultCover = day.date === defaultDate && !override?.remixedArchetypeId;
  const posterFile = useDefaultCover
    ? 'hero-poster.webp'
    : archetype?.mediaFile ?? 'hero-poster.webp';
  const heroVideoFile =
    useDefaultCover && !expandedSlotId && !isTimerOpen ? 'hero-loop.mp4' : undefined;

  const displayPrimaryZone: HeartRateZone =
    intensity === 'gentle' ? (Math.min(day.primaryHrZone, 3) as HeartRateZone) : day.primaryHrZone;
  const primaryZoneMeta = hrZones[displayPrimaryZone];
  const activeIntensityMeta =
    INTENSITY_OPTIONS.find((item) => item.id === intensity) ?? INTENSITY_OPTIONS[1];
  const nextDate = getAdjacentDate(day.date, 1);

  const handleLinkNav = (
    event: MouseEvent<HTMLAnchorElement>,
    target: { readonly view: 'remix' | 'safety' | 'today'; readonly date?: string },
  ) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    onNavigate(target);
  };

  const handleCycleEquipment = () => {
    const idx = equipmentProfiles.findIndex((item) => item.id === equipmentProfile);
    const next = equipmentProfiles[(idx + 1) % equipmentProfiles.length];
    store.cycleEquipmentProfile();
    if (next) {
      onNotify(`Equipment switched to ${next.label}.`, 'info');
    }
  };

  const handleSelectIntensity = (next: IntensityLevel) => {
    store.setIntensity(next);
    if (override?.intensity !== undefined && override.intensity !== next) {
      store.saveCustomOverride({ ...override, intensity: next });
    }
  };

  const handleToggleComplete = () => {
    const wasCompleted = isCompleted;
    store.toggleDayCompleted(day.date);
    onNotify(
      wasCompleted
        ? `Day ${day.dayNumber} marked incomplete.`
        : `Day ${day.dayNumber} logged complete. Keep right wrist unloaded in guard.`,
      wasCompleted ? 'info' : 'safe',
    );
  };

  const handleSelectCheckIn = (tier: CheckInTier) => {
    store.saveCheckIn(day.date, tier, checkIn?.note);
    if (tier === 'green') {
      onNotify('Brace check-in saved: comfy.', 'safe');
    } else if (tier === 'amber') {
      onNotify(
        'Lighter option active. Gentler swaps apply when available; stop for new or worsening wrist symptoms.',
        'warn',
      );
    } else {
      onNotify('Rest is smart. Consider logging a guilt-free rest day.', 'warn');
    }
  };

  return (
    <div className={styles.layout}>
      <DaySwitcher
        day={day}
        defaultDate={defaultDate}
        dateNotice={dateNotice}
        phases={phases}
        plan={plan}
        completedDates={state.completedDates}
        restProtectedDates={state.restProtectedDates}
        customDates={Object.keys(state.customOverrides)}
        onSelectDate={(date) => onNavigate({ view: 'today', date })}
      />

      {isResumableOtherDay ? (
        <div className={`note ${styles.colMain}`}>
          <p>
            {`Timer is ${timerSnapshot.status === 'paused' ? 'paused' : 'running'} for ${formatShortDate(timerSnapshot.date)} (${formatClock(timerSnapshot.stepRemainingSec)} left in step).`}
          </p>
          <div className={styles.checkInBannerActions}>
            <button
              type="button"
              className={styles.inlineActionBtn}
              onClick={() => onStartTimer(timerSnapshot.date)}
            >
              <Play size={14} strokeWidth={2.1} aria-hidden="true" />
              <span>Return to active timer</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Editorial Cover Card */}
      <section className={`${styles.hero} ${styles.colMain}`} aria-labelledby="today-workout-title">
        <StudioMedia
          posterFile={posterFile}
          videoFile={heroVideoFile}
          alt={`${archetype?.name ?? 'WristSafe'} sunlit studio session cover`}
          category={archetype?.category ?? 'hybrid'}
          focal={archetype?.id === 'single-side-strong' && !useDefaultCover ? 'upper' : 'center'}
          priority="high"
          ratio="wide"
          className={styles.heroMedia}
        />

        <div className={styles.heroBody}>
          <div className={styles.heroBadges}>
            {archetype ? (
              <ArchetypeBadge name={archetype.name} category={archetype.category} />
            ) : null}
            <WristSafeBadge />
            {hasOverride ? <span className={styles.customPill}>Custom</span> : null}
            {isCompleted ? (
              <span className={styles.doneHeroPill}>
                <CheckCircle2 size={13} strokeWidth={2.3} aria-hidden="true" />
                <span>Completed</span>
              </span>
            ) : null}
          </div>

          <h1 id="today-workout-title" className={styles.heroTitle}>
            {activeTitle}
          </h1>

          <p className={styles.heroBrief}>{day.coachBrief}</p>

          {day.milestone ? (
            <p className={styles.heroMilestoneNote}>
              <Award size={16} strokeWidth={2} aria-hidden="true" />
              <span>
                <strong>{day.milestone.badge}:</strong> {day.milestone.message}
              </span>
            </p>
          ) : null}

          <div className={styles.heroMetrics}>
            <span className={styles.metricItem}>
              <Clock size={15} strokeWidth={2} aria-hidden="true" />
              <span>{`${day.totalMinutes} min`}</span>
            </span>
            <span className={styles.metricItem}>
              <Flame size={15} strokeWidth={2} aria-hidden="true" />
              <span>{`RPE ${day.rpeTarget}`}</span>
            </span>
            <HrZoneBadge zone={displayPrimaryZone} showLabel />
            {activePhase ? (
              <span className={styles.metricMuted}>{activePhase.title}</span>
            ) : null}
            {primaryZoneMeta?.rangeLabel ? (
              <span className={styles.metricMuted}>{primaryZoneMeta.rangeLabel}</span>
            ) : null}
            {day.talkTest ? <span className={styles.metricMuted}>{day.talkTest}</span> : null}
          </div>

          <div className={styles.heroMobileActions}>
            <a
              href={formatHashRoute({ view: 'remix', date: day.date })}
              className={styles.secondaryBtn}
              onClick={(event) => handleLinkNav(event, { view: 'remix', date: day.date })}
            >
              <Shuffle size={15} strokeWidth={2} aria-hidden="true" />
              <span>Remix This Day</span>
            </a>
            {hasOverride ? (
              <button
                type="button"
                className={styles.ghostDangerBtn}
                onClick={() => setRestoreConfirmOpen(true)}
              >
                <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                <span>Restore Original</span>
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Quick Brace Check-In Strip */}
      <section className={`${styles.checkInCard} ${styles.colMain}`} aria-labelledby="checkin-strip-title">
        <div className={styles.checkInHead}>
          <h2 id="checkin-strip-title" className={styles.railSectionTitle}>
            Brace check-in
          </h2>
          <a
            href={formatHashRoute({ view: 'safety' })}
            className={styles.checkInLink}
            onClick={(event) => handleLinkNav(event, { view: 'safety' })}
          >
            Safety guide
          </a>
        </div>

        <div className={styles.checkInButtons} role="group" aria-label="Right wrist comfort today">
          {CHECK_IN_OPTIONS.map((option) => (
            <button
              key={option.tier}
              type="button"
              className={styles.checkInBtn}
              data-tier={option.tier}
              aria-pressed={checkIn?.tier === option.tier}
              onClick={() => handleSelectCheckIn(option.tier)}
            >
              <span className={styles.tierDot} data-tier={option.tier} aria-hidden="true" />
              <span>{option.label}</span>
            </button>
          ))}
        </div>

        {checkIn?.tier === 'amber' ? (
          <div className="note note-warn">
            <p>
              {amberSwapCount > 0
                ? `${amberSwapCount} ${amberSwapCount === 1 ? 'drill' : 'drills'} auto-swapped to gentler wrist-safe alternatives. Lighter option only, not exercise clearance; stop for new or worsening wrist symptoms.`
                : 'Lighter option active (not exercise clearance). Stop for any new or worsening wrist symptoms; leave the brace as prescribed.'}
            </p>
            {intensity !== 'gentle' ? (
              <div className={styles.checkInBannerActions}>
                <button
                  type="button"
                  className={styles.inlineActionBtn}
                  onClick={() => {
                    handleSelectIntensity('gentle');
                    onNotify('Switched to Gentle intensity.', 'safe');
                  }}
                >
                  Dial down to Gentle
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {checkIn?.tier === 'red' ? (
          <div className="note note-danger">
            <p>
              Skip training if you feel sharp pain, numbness, tingling, or rising swelling. Check in
              with your doctor or physiotherapist.
            </p>
            <div className={styles.checkInBannerActions}>
              <button
                type="button"
                className={styles.inlineActionBtn}
                onClick={() => {
                  const wasRest = isRestProtected;
                  store.toggleRestProtected(day.date);
                  onNotify(
                    wasRest
                      ? 'Rest day removed.'
                      : 'Guilt-free rest day logged. Your streak stays protected.',
                    'info',
                  );
                }}
              >
                <Moon size={14} strokeWidth={2} aria-hidden="true" />
                <span>{isRestProtected ? 'Rest Day Logged' : 'Log Guilt-Free Rest Day'}</span>
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {/* Sticky Studio Rail (Desktop col 2; flows naturally before blocks on mobile) */}
      <aside className={styles.rail} aria-label="Session controls and overview">
        <div className={styles.launchCard}>
          <button
            type="button"
            className={styles.primaryBtn}
            aria-disabled={isRedCheckIn ? 'true' : undefined}
            onClick={() => onStartTimer(day.date)}
          >
            <Play size={18} strokeWidth={2.2} aria-hidden="true" />
            <span className="tabular">{startCtaLabel}</span>
          </button>
          {isRedCheckIn ? (
            <p className={styles.controlHint}>
              Timer paused for today&apos;s red wrist check. Log rest or update your check-in to start.
            </p>
          ) : null}

          <div className={styles.launchSecondaryRow}>
            <button
              type="button"
              className={
                isCompleted
                  ? `${styles.secondaryBtn} ${styles.secondaryBtnDone}`
                  : styles.secondaryBtn
              }
              aria-pressed={isCompleted}
              onClick={handleToggleComplete}
            >
              <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />
              <span>{isCompleted ? 'Completed' : 'Mark Complete'}</span>
            </button>

            <a
              href={formatHashRoute({ view: 'remix', date: day.date })}
              className={styles.secondaryBtn}
              onClick={(event) => handleLinkNav(event, { view: 'remix', date: day.date })}
            >
              <Shuffle size={15} strokeWidth={2} aria-hidden="true" />
              <span>Remix Day</span>
            </a>
          </div>

          {hasOverride ? (
            <button
              type="button"
              className={styles.ghostDangerBtn}
              onClick={() => setRestoreConfirmOpen(true)}
            >
              <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
              <span>Restore Original Day</span>
            </button>
          ) : null}
        </div>

        <div className={styles.railCard}>
          <div className={styles.controlGroup}>
            <h2 className={styles.railSectionTitle}>Equipment setup</h2>
            <div className={styles.segmented} role="group" aria-label="Equipment profile">
              {equipmentProfiles.map((profile) => (
                <button
                  key={profile.id}
                  type="button"
                  className={styles.segBtn}
                  aria-pressed={equipmentProfile === profile.id}
                  onClick={() => {
                    store.setEquipmentProfile(profile.id);
                    onNotify(`Equipment set to ${profile.label}.`, 'info');
                  }}
                >
                  {profile.shortLabel}
                </button>
              ))}
            </div>
            <ul role="list" className={styles.gearList}>
              {requiredGear.length > 0 ? (
                requiredGear.map((item) => (
                  <li key={item} className={styles.gearPill}>
                    {equipmentLabels[item] ?? item}
                  </li>
                ))
              ) : (
                <li className={styles.gearPill}>Bodyweight only</li>
              )}
            </ul>
          </div>

          <div className={styles.railDivider} />

          <div className={styles.controlGroup}>
            <h2 className={styles.railSectionTitle}>Intensity</h2>
            <div className={styles.segmented} role="group" aria-label="Session intensity">
              {INTENSITY_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={styles.segBtn}
                  aria-pressed={intensity === option.id}
                  onClick={() => handleSelectIntensity(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className={styles.controlHint}>{activeIntensityMeta.hint}</p>
          </div>
        </div>

        <div className={styles.railCard}>
          <h2 className={styles.railSectionTitle}>45-minute timeline</h2>
          <TimelineBarSvg
            segments={timelineSegments}
            totalSeconds={day.totalSeconds}
            ariaLabel={`45-minute workout timeline for ${activeTitle}`}
          />
          <div className={styles.railDivider} />
          <h2 className={styles.railSectionTitle}>Heart-rate zone split</h2>
          <HrSparklineSvg
            profile={day.hrZoneProfile}
            zoneMinutes={zoneMinutes}
            ariaLabel="Minutes spent in each heart-rate zone"
          />
        </div>

        <div className={styles.railCard}>
          <h2 className={styles.railSectionTitle}>Target focus</h2>
          <BodyFocusSvg regions={day.focusRegions} showLegend />
        </div>
      </aside>

      {/* Structured Workout Blocks */}
      <div className={`${styles.blocksSection} ${styles.colMain}`}>
        {resolvedBlocks.map(({ block, slots }, blockIndex) => {
          const num = String(blockIndex + 1).padStart(2, '0');
          const displayZone: HeartRateZone =
            intensity === 'gentle' ? (Math.min(block.hrZone, 3) as HeartRateZone) : block.hrZone;
          const displayMaxZone: HeartRateZone | undefined = block.hrZoneMax
            ? intensity === 'gentle'
              ? (Math.min(block.hrZoneMax, 3) as HeartRateZone)
              : block.hrZoneMax
            : undefined;
          const profileNote = block.notesByProfile?.[equipmentProfile];
          const headingId = `block-heading-${block.id}`;

          return (
            <section key={block.id} className={styles.block} aria-labelledby={headingId}>
              <div className="section-head">
                <span className="sec-num">{num}</span>
                <div className={styles.blockTitleWrap}>
                  <h2 id={headingId} className={styles.blockTitle}>
                    {block.label}
                  </h2>
                  <span className={styles.blockDuration}>
                    {formatDurationMinutes(block.durationSec)}
                  </span>
                </div>
              </div>

              <div className={styles.blockMeta}>
                <HrZoneBadge zone={displayZone} maxZone={displayMaxZone} compact showLabel />
                {block.rounds && block.rounds > 1 ? (
                  <span className={styles.blockMetaChip}>{`${block.rounds} rounds`}</span>
                ) : null}
                <span className={styles.blockMetaChip}>{`RPE ${block.rpeTarget}`}</span>
                <span>{block.talkTest}</span>
              </div>

              {block.summary ? <p className={styles.blockSummary}>{block.summary}</p> : null}
              {profileNote ? <p className="note">{profileNote}</p> : null}

              {slots.length > 0 ? (
                <ul role="list" className={styles.exerciseList}>
                  {slots.map((slot) => {
                    if (!slot.exercise) {
                      return null;
                    }
                    const slotKey = `${day.date}::${slot.blockExercise.slotId}`;
                    const checked = Boolean(state.checkedSlots[slotKey]);
                    const canSwap = slot.candidateIds.length > 1 || slot.isCustomSwap;

                    return (
                      <li key={slot.blockExercise.slotId}>
                        <ExerciseCard
                          blockExercise={slot.blockExercise}
                          exercise={slot.exercise}
                          blockHrZone={block.hrZone}
                          intensity={intensity}
                          checked={checked}
                          expanded={expandedSlotId === slot.blockExercise.slotId}
                          timerOpen={isTimerOpen}
                          isAmberSwap={slot.isAmberSwap}
                          isCustomSwap={slot.isCustomSwap}
                          canSwap={canSwap}
                          equipmentLabels={equipmentLabels}
                          onToggleChecked={() =>
                            store.toggleSlotChecked(day.date, slot.blockExercise.slotId)
                          }
                          onToggleExpanded={() =>
                            setExpandedSlotId((prev) =>
                              prev === slot.blockExercise.slotId
                                ? null
                                : slot.blockExercise.slotId,
                            )
                          }
                          onOpenSwap={() => setSwapSlotId(slot.blockExercise.slotId)}
                        />
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </section>
          );
        })}
      </div>

      {/* End-of-Day Completion Card */}
      <section
        className={`${styles.completionCard} ${styles.colMain}`}
        data-done={isCompleted ? 'true' : 'false'}
        aria-labelledby="completion-heading"
      >
        <div className={styles.completionHead}>
          <span className={styles.completionCount}>
            {totalSlots > 0
              ? `${checkedSlotsCount} of ${totalSlots} exercises checked`
              : '45-minute guided session'}
          </span>
          <h2 id="completion-heading">
            {isCompleted ? `Day ${day.dayNumber} complete` : `Finish Day ${day.dayNumber}`}
          </h2>
          <p className={styles.blockSummary}>
            {isCompleted
              ? 'Logged locally on this device. Keep your right wrist in its brace and unloaded.'
              : 'Check off movements as you go, or log the full day whenever you finish.'}
          </p>
        </div>

        <div className={styles.completionActions}>
          <button
            type="button"
            className={
              isCompleted
                ? `${styles.secondaryBtn} ${styles.secondaryBtnDone}`
                : styles.primaryBtn
            }
            aria-pressed={isCompleted}
            onClick={handleToggleComplete}
          >
            <CheckCircle2 size={18} strokeWidth={2.1} aria-hidden="true" />
            <span>{isCompleted ? 'Day Completed' : 'Mark Day Complete'}</span>
          </button>

          {isCompleted && nextDate ? (
            <a
              href={formatHashRoute({ view: 'today', date: nextDate })}
              className={styles.secondaryBtn}
              onClick={(event) => handleLinkNav(event, { view: 'today', date: nextDate })}
            >
              <span>Next Day</span>
              <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </a>
          ) : (
            <a
              href={formatHashRoute({ view: 'remix', date: day.date })}
              className={styles.secondaryBtn}
              onClick={(event) => handleLinkNav(event, { view: 'remix', date: day.date })}
            >
              <Shuffle size={16} strokeWidth={2} aria-hidden="true" />
              <span>Remix This Day</span>
            </a>
          )}
        </div>
      </section>

      {/* Mobile Fixed Left-Thumb Action Dock */}
      {currentProfileMeta ? (
        <ActionDock
          activeDate={day.date}
          currentProfile={currentProfileMeta}
          timerSnapshot={timerSnapshot}
          onStartTimer={() => onStartTimer(day.date)}
          onCycleEquipment={handleCycleEquipment}
        />
      ) : null}

      {/* Exercise Swap Bottom Sheet */}
      <SwapSheet
        open={Boolean(activeSwapSlot)}
        currentExercise={activeSwapSlot?.exercise ?? null}
        defaultExercise={activeSwapSlot?.defaultExercise ?? null}
        candidateIds={activeSwapSlot?.candidateIds ?? []}
        exercises={exercises}
        equipmentProfile={equipmentProfile}
        equipmentProfileLabel={currentProfileMeta?.label ?? 'your setup'}
        equipmentLabels={equipmentLabels}
        isCustomSwap={Boolean(activeSwapSlot?.isCustomSwap)}
        onSelectExercise={(exerciseId) => {
          if (!activeSwapSlot) {
            return;
          }
          store.setSlotSwap(day.date, activeSwapSlot.blockExercise.slotId, exerciseId);
          setSwapSlotId(null);
          if (exerciseId === null) {
            onNotify('Restored default exercise.', 'info');
          } else {
            const chosen = exercises[exerciseId];
            onNotify(`Swapped to ${chosen?.name ?? 'selected exercise'}.`, 'safe');
          }
        }}
        onClose={() => setSwapSlotId(null)}
      />

      <ConfirmDialog
        open={restoreConfirmOpen}
        title="Restore original workout?"
        message="This clears your custom swaps and remix changes for this day."
        confirmLabel="Restore original"
        cancelLabel="Keep custom"
        tone="danger"
        onConfirm={() => {
          store.clearCustomOverride(day.date);
          setRestoreConfirmOpen(false);
          onNotify(`Day ${day.dayNumber} restored to the original plan.`, 'info');
        }}
        onCancel={() => setRestoreConfirmOpen(false)}
      />
    </div>
  );
}
