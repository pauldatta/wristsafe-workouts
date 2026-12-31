import {
  CheckCircle2,
  Minimize2,
  Pause,
  Play,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { getExerciseDemo } from '../../data/exerciseDemos';
import { getExerciseById } from '../../data/exercises';
import type { TimelineSegment, TimerOverlayProps } from '../../types/store';
import type { TimerStep } from '../../types/workout';
import { formatClock } from '../../utils/dateUtils';
import { mediaUrl } from '../../utils/mediaUrl';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ExerciseDemo } from '../common/ExerciseDemo';
import { HrZoneBadge } from '../common/HrZoneBadge';
import { TimelineBarSvg } from '../common/TimelineBarSvg';
import { getPhaseTone, ProgressRing } from './ProgressRing';
import styles from './TimerOverlay.module.css';

const CLOSE_REQUEST_ONLY_ATTRS = { closedby: 'closerequest' } as Record<string, string>;

function parseStepSide(subtitle?: string): { readonly side: 'Left' | 'Right'; readonly unit: 'leg' | 'side' } | null {
  if (!subtitle) {
    return null;
  }
  const match = /^(Left|Right) (leg|side)\b/i.exec(subtitle.trim());
  if (!match) {
    return null;
  }
  return {
    side: match[1].toLowerCase() === 'left' ? 'Left' : 'Right',
    unit: match[2].toLowerCase() === 'leg' ? 'leg' : 'side',
  };
}

function getUpNextDisplayTitle(step: TimerStep, nextStep: TimerStep | null): string {
  if (!nextStep) {
    return 'Final interval, finish strong';
  }
  const currentSide = parseStepSide(step.subtitle);
  const nextSide = parseStepSide(nextStep.subtitle);
  if (
    currentSide &&
    nextSide &&
    currentSide.side !== nextSide.side &&
    step.exerciseId &&
    step.exerciseId === nextStep.exerciseId &&
    step.slotId === nextStep.slotId
  ) {
    return nextSide.unit === 'leg'
      ? `Switch legs · ${nextSide.side} leg`
      : `Switch sides · ${nextSide.side} side`;
  }
  return nextStep.title;
}

function formatSubtitleWithoutSide(subtitle?: string): string | undefined {
  if (!subtitle) {
    return undefined;
  }
  const stripped = subtitle.replace(/^(Left|Right) (leg|side)\s*·\s*/i, '').trim();
  return stripped.length > 0 ? stripped : undefined;
}

function getPhaseDisplayLabel(step: TimerStep): string {
  if (step.blockKind === 'intro') {
    return 'Intro';
  }
  if (step.blockKind === 'warmup' && step.phase === 'steady') {
    return 'Warm-Up';
  }
  if (step.blockKind === 'cooldown') {
    return 'Cooldown';
  }
  switch (step.phase) {
    case 'work':
      return 'Work';
    case 'rest':
      return 'Rest';
    case 'prep':
      return 'Prep';
    case 'transition':
      return 'Transition';
    case 'steady':
    default:
      return 'Steady';
  }
}

function buildBlockSegments(steps: readonly TimerStep[]): TimelineSegment[] {
  const segments: TimelineSegment[] = [];
  for (const step of steps) {
    const last = segments[segments.length - 1];
    if (last && last.id === step.blockId) {
      segments[segments.length - 1] = {
        ...last,
        seconds: last.seconds + step.durationSec,
      };
    } else {
      segments.push({
        id: step.blockId,
        label: step.blockLabel,
        seconds: step.durationSec,
        zone: step.hrZone,
      });
    }
  }
  return segments;
}

export function TimerOverlay({
  open,
  workoutTitle,
  steps,
  snapshot,
  muted,
  isDayCompleted,
  exercises,
  onTogglePlay,
  onSkipNext,
  onSkipPrev,
  onAdjustSeconds,
  onToggleMute,
  onMinimize,
  onEndTimer,
  onCompleteAndClose,
}: TimerOverlayProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [ambientPosterOk, setAmbientPosterOk] = useState(true);
  const [announcement, setAnnouncement] = useState('');
  const lastAnnouncedKeyRef = useRef('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          try {
            dialog.showModal();
          } catch {
            dialog.setAttribute('open', '');
          }
        } else {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      setConfirmEndOpen(false);
    }
  }, [open]);

  // Announce phase transitions and finish only (never every second tick).
  useEffect(() => {
    if (!open) {
      return;
    }
    if (snapshot.status === 'finished') {
      if (lastAnnouncedKeyRef.current !== 'finished') {
        lastAnnouncedKeyRef.current = 'finished';
        setAnnouncement('Workout complete. 45 minutes finished.');
      }
      return;
    }
    const step = snapshot.currentStep;
    if (!step) {
      return;
    }
    const key = `${snapshot.stepIndex}:${step.phase}:${step.title}`;
    if (lastAnnouncedKeyRef.current !== key) {
      lastAnnouncedKeyRef.current = key;
      const phaseLabel = getPhaseDisplayLabel(step);
      setAnnouncement(`${phaseLabel}: ${step.title}, ${formatClock(step.durationSec)}.`);
    }
  }, [open, snapshot.currentStep, snapshot.status, snapshot.stepIndex]);

  const segments = useMemo(() => buildBlockSegments(steps), [steps]);

  if (!open) {
    return null;
  }

  const step = snapshot.currentStep;
  const nextStep = snapshot.nextStep;
  const isFinished = snapshot.status === 'finished';
  const isRunning = snapshot.status === 'running';
  const isActive = snapshot.status === 'running' || snapshot.status === 'paused';
  const phaseTone = step ? getPhaseTone(step.phase) : 'prep';
  const totalRemainingSec = Math.max(0, snapshot.totalDurationSec - snapshot.totalElapsedSec);

  const isMovementStep =
    !isFinished && Boolean(step) && (step!.phase === 'work' || step!.phase === 'steady');
  const activeExercise =
    isMovementStep && step?.exerciseId
      ? exercises && Object.prototype.hasOwnProperty.call(exercises, step.exerciseId)
        ? exercises[step.exerciseId]
        : getExerciseById(step.exerciseId)
      : undefined;
  const activeDemo = activeExercise ? getExerciseDemo(activeExercise.id) : undefined;
  const showActiveDemo = Boolean(isMovementStep && activeExercise && activeDemo);
  const showMachineTextFallback = Boolean(isMovementStep && activeExercise && !activeDemo);
  const currentSide = step ? parseStepSide(step.subtitle) : null;
  const subtitleDetail = step ? formatSubtitleWithoutSide(step.subtitle) : undefined;
  const upNextTitle = step ? getUpNextDisplayTitle(step, nextStep) : '';

  const handleRequestExit = () => {
    if (isActive) {
      setConfirmEndOpen(true);
    } else {
      onEndTimer();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        handleRequestExit();
      }}
      {...CLOSE_REQUEST_ONLY_ATTRS}
    >
      <div
        className={styles.shell}
        data-phase-tone={isFinished ? 'work' : phaseTone}
        data-has-demo={showActiveDemo ? 'true' : 'false'}
      >
        {!showActiveDemo && ambientPosterOk ? (
          <div className={styles.ambientLayer} aria-hidden="true">
            <img
              className={styles.ambientMedia}
              src={mediaUrl('ambient-flow-poster.webp')}
              alt=""
              width={1280}
              height={720}
              onError={() => setAmbientPosterOk(false)}
            />
          </div>
        ) : null}
        <div className={styles.ambientScrim} aria-hidden="true" />

        <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
          {announcement}
        </div>

        {/* Top Strip */}
        <div className={styles.topStrip}>
          <TimelineBarSvg
            segments={segments}
            totalSeconds={snapshot.totalDurationSec}
            elapsedSeconds={snapshot.totalElapsedSec}
            compact
            ariaLabel={`Overall session progress: ${formatClock(snapshot.totalElapsedSec)} of ${formatClock(snapshot.totalDurationSec)}`}
          />
          <div className={styles.topMeta}>
            <div className={styles.topMetaLeft}>
              <span className={styles.totalClock}>
                {`${formatClock(totalRemainingSec)} left`}
              </span>
              <span className={styles.blockLabel}>
                {step ? step.blockLabel : workoutTitle}
              </span>
            </div>
            <div className={styles.topMetaRight}>
              {snapshot.wakeLockActive ? (
                <span className={styles.awakePill} title="Screen awake" aria-label="Screen awake">
                  <Sun size={12} strokeWidth={2} aria-hidden="true" />
                  <span className={styles.awakeLabel}>Screen awake</span>
                </span>
              ) : null}
              {snapshot.totalSteps > 0 ? (
                <span className={styles.stepCounter}>
                  {`${Math.min(snapshot.totalSteps, snapshot.stepIndex + 1)}/${snapshot.totalSteps}`}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Center Glanceable Stage */}
        <div className={styles.stage} data-has-demo={showActiveDemo ? 'true' : 'false'}>
          {isFinished ? (
            <div className={styles.finishCard}>
              <span className={styles.finishIconWrap} aria-hidden="true">
                <CheckCircle2 size={36} strokeWidth={2} />
              </span>
              <h2 id={titleId} className={styles.finishTitle}>
                Session complete
              </h2>
              <p className={styles.finishSub}>{workoutTitle}</p>
              <span className={styles.finishStats}>
                45:00 complete · right wrist unloaded
              </span>
              <div className={styles.finishActions}>
                <button
                  type="button"
                  className={styles.playBtn}
                  onClick={onCompleteAndClose}
                >
                  <CheckCircle2 size={20} strokeWidth={2} aria-hidden="true" />
                  <span>
                    {isDayCompleted ? 'Done · Close Timer' : 'Log Workout Complete'}
                  </span>
                </button>
                {!isDayCompleted ? (
                  <button
                    type="button"
                    className={styles.finishSecondary}
                    onClick={onEndTimer}
                  >
                    Close without logging
                  </button>
                ) : null}
              </div>
            </div>
          ) : step ? (
            showActiveDemo && activeExercise ? (
              <>
                <div className={styles.demoColumn}>
                  <ExerciseDemo
                    key={activeExercise.id}
                    exercise={activeExercise}
                    variant="timer"
                    autoPlay={isRunning}
                    paused={!isRunning}
                  />
                </div>

                <div className={styles.infoColumn}>
                  <div className={styles.phaseRow}>
                    <span className={styles.phasePill} data-phase-tone={phaseTone}>
                      {getPhaseDisplayLabel(step)}
                    </span>
                    {currentSide ? (
                      <span className={styles.sidePill}>
                        {`${currentSide.side} ${currentSide.unit}`}
                      </span>
                    ) : null}
                    <HrZoneBadge zone={step.hrZone} showLabel />
                    {snapshot.status === 'paused' ? (
                      <span className={styles.pausedTag}>Paused</span>
                    ) : null}
                  </div>

                  <div className={styles.timerReadoutRow}>
                    <ProgressRing
                      remainingSec={snapshot.stepRemainingSec}
                      durationSec={snapshot.stepDurationSec}
                      phase={step.phase}
                      round={step.round}
                      totalRounds={step.totalRounds}
                    />
                    <div className={styles.exerciseInfo}>
                      <h2 id={titleId} className={styles.exerciseTitle}>
                        {step.title}
                      </h2>
                      {subtitleDetail ? (
                        <p className={styles.exerciseSubtitle}>{subtitleDetail}</p>
                      ) : null}
                      {currentSide ? (
                        <p className={styles.singleSideNote}>
                          Example side shown · keep guard on right wrist
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className={styles.upNextBar}>
                    <div className={styles.upNextLeft}>
                      <span className={styles.upNextLabel}>Up next</span>
                      <span className={styles.upNextTitle}>{upNextTitle}</span>
                    </div>
                    {nextStep ? (
                      <span className={styles.upNextDur}>
                        {formatClock(nextStep.durationSec)}
                      </span>
                    ) : null}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className={styles.phaseRow}>
                  <span className={styles.phasePill} data-phase-tone={phaseTone}>
                    {getPhaseDisplayLabel(step)}
                  </span>
                  {currentSide ? (
                    <span className={styles.sidePill}>
                      {`${currentSide.side} ${currentSide.unit}`}
                    </span>
                  ) : null}
                  <HrZoneBadge zone={step.hrZone} showLabel />
                  {snapshot.status === 'paused' ? (
                    <span className={styles.pausedTag}>Paused</span>
                  ) : null}
                </div>

                <ProgressRing
                  remainingSec={snapshot.stepRemainingSec}
                  durationSec={snapshot.stepDurationSec}
                  phase={step.phase}
                  round={step.round}
                  totalRounds={step.totalRounds}
                />

                <div className={styles.exerciseInfo}>
                  <h2 id={titleId} className={styles.exerciseTitle}>
                    {step.title}
                  </h2>
                  {subtitleDetail ? (
                    <p className={styles.exerciseSubtitle}>{subtitleDetail}</p>
                  ) : null}
                  <span className={styles.rightArmChip}>
                    <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
                    <span>{step.rightArmCue ?? 'Right wrist relaxed and unloaded in guard'}</span>
                  </span>
                </div>

                {showMachineTextFallback && activeExercise ? (
                  <div className={styles.machineCueCard} aria-label="Setup and form cues">
                    <p className={styles.machineSetup}>
                      <strong>Setup:</strong> {activeExercise.setupTip}
                    </p>
                    {activeExercise.formCues.length > 0 ? (
                      <ul role="list" className={styles.machineCueList}>
                        {activeExercise.formCues.slice(0, 2).map((cue, idx) => (
                          <li key={`${activeExercise.id}-mcue-${idx}`}>{cue}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : null}

                <div className={styles.upNextBar}>
                  <div className={styles.upNextLeft}>
                    <span className={styles.upNextLabel}>Up next</span>
                    <span className={styles.upNextTitle}>{upNextTitle}</span>
                  </div>
                  {nextStep ? (
                    <span className={styles.upNextDur}>
                      {formatClock(nextStep.durationSec)}
                    </span>
                  ) : null}
                </div>
              </>
            )
          ) : (
            <h2 id={titleId} className={styles.exerciseTitle}>
              {workoutTitle}
            </h2>
          )}
        </div>

        {/* Bottom Left-Thumb Cockpit */}
        {!isFinished ? (
          <div className={styles.cockpit}>
            <div className={styles.primaryRow}>
              <button
                type="button"
                className={styles.playBtn}
                onClick={onTogglePlay}
              >
                {isRunning ? (
                  <>
                    <Pause size={22} strokeWidth={2.2} aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play size={22} strokeWidth={2.2} aria-hidden="true" />
                    <span>{snapshot.status === 'paused' ? 'Resume' : 'Start'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                className={styles.nextBtn}
                onClick={onSkipNext}
                aria-label="Skip to next step"
              >
                <span>Next</span>
                <SkipForward size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.utilityRow}>
              <button
                type="button"
                className={styles.utilBtn}
                onClick={() => onAdjustSeconds(-10)}
                aria-label="Subtract 10 seconds"
              >
                <span>-10s</span>
              </button>
              <button
                type="button"
                className={styles.utilBtn}
                onClick={() => onAdjustSeconds(10)}
                aria-label="Add 10 seconds"
              >
                <span>+10s</span>
              </button>
              <button
                type="button"
                className={styles.utilBtn}
                onClick={onSkipPrev}
                aria-label="Previous step"
              >
                <SkipBack size={16} strokeWidth={2} aria-hidden="true" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                className={styles.utilBtn}
                onClick={onToggleMute}
                aria-label="Timer audio chimes"
                aria-pressed={!muted}
              >
                {muted ? (
                  <VolumeX size={16} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Volume2 size={16} strokeWidth={2} aria-hidden="true" />
                )}
                <span>{muted ? 'Muted' : 'Sound'}</span>
              </button>
              <button
                type="button"
                className={styles.utilBtn}
                onClick={onMinimize}
                aria-label="Minimize timer"
              >
                <Minimize2 size={16} strokeWidth={2} aria-hidden="true" />
                <span>Hide</span>
              </button>
              <button
                type="button"
                className={`${styles.utilBtn} ${styles.utilBtnEnd}`}
                onClick={handleRequestExit}
                aria-label="End workout timer"
              >
                <X size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>End</span>
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.cockpit} />
        )}
      </div>

      <ConfirmDialog
        open={confirmEndOpen}
        title="End workout timer?"
        message="This stops and resets the 45-minute clock. Tap Hide instead if you want to browse while the timer keeps running."
        confirmLabel="End timer"
        cancelLabel="Keep going"
        tone="danger"
        onConfirm={() => {
          setConfirmEndOpen(false);
          onEndTimer();
        }}
        onCancel={() => setConfirmEndOpen(false)}
      />
    </dialog>
  );
}
