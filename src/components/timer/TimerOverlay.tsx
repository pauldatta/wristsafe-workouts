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
import type { TimelineSegment, TimerOverlayProps } from '../../types/store';
import type { TimerStep } from '../../types/workout';
import { formatClock } from '../../utils/dateUtils';
import { mediaUrl } from '../../utils/mediaUrl';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { HrZoneBadge } from '../common/HrZoneBadge';
import { TimelineBarSvg } from '../common/TimelineBarSvg';
import { getPhaseTone, ProgressRing } from './ProgressRing';
import styles from './TimerOverlay.module.css';

const CLOSE_REQUEST_ONLY_ATTRS = { closedby: 'closerequest' } as Record<string, string>;

interface NavigatorWithConnection {
  readonly connection?: {
    readonly saveData?: boolean;
  };
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
  } catch {
    return false;
  }
}

function readSaveData(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  try {
    return Boolean((navigator as unknown as NavigatorWithConnection).connection?.saveData);
  } catch {
    return false;
  }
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
  const [reducedMotion, setReducedMotion] = useState(readReducedMotion);
  const [saveData] = useState(readSaveData);
  const [ambientVideoFailed, setAmbientVideoFailed] = useState(false);
  const [ambientPosterOk, setAmbientPosterOk] = useState(true);
  const [announcement, setAnnouncement] = useState('');
  const lastAnnouncedKeyRef = useRef('');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
    };
    setReducedMotion(mediaQuery.matches);
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    return undefined;
  }, []);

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
        setAnnouncement('Workout complete. 45 minutes finished with zero right wrist load.');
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
      <div className={styles.shell} data-phase-tone={isFinished ? 'work' : phaseTone}>
        <div className={styles.ambientLayer} aria-hidden="true">
          {!reducedMotion && !saveData && !ambientVideoFailed ? (
            <video
              className={styles.ambientMedia}
              src={mediaUrl('ambient-flow.mp4')}
              poster={mediaUrl('ambient-flow-poster.webp')}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              onError={() => setAmbientVideoFailed(true)}
            />
          ) : ambientPosterOk ? (
            <img
              className={styles.ambientMedia}
              src={mediaUrl('ambient-flow-poster.webp')}
              alt=""
              width={1280}
              height={720}
              onError={() => setAmbientPosterOk(false)}
            />
          ) : null}
        </div>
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
                <span className={styles.awakePill}>
                  <Sun size={12} strokeWidth={2} aria-hidden="true" />
                  <span>Screen awake</span>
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
        <div className={styles.stage}>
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
                45:00 complete · 0% right wrist load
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
            <>
              <div className={styles.phaseRow}>
                <span className={styles.phasePill} data-phase-tone={phaseTone}>
                  {getPhaseDisplayLabel(step)}
                </span>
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
                {step.subtitle ? (
                  <p className={styles.exerciseSubtitle}>{step.subtitle}</p>
                ) : null}
                <span className={styles.rightArmChip}>
                  <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{step.rightArmCue ?? 'Right wrist relaxed and unloaded in guard'}</span>
                </span>
              </div>

              <div className={styles.upNextBar}>
                <div className={styles.upNextLeft}>
                  <span className={styles.upNextLabel}>Up next</span>
                  <span className={styles.upNextTitle}>
                    {nextStep ? nextStep.title : 'Final interval, finish strong'}
                  </span>
                </div>
                {nextStep ? (
                  <span className={styles.upNextDur}>
                    {formatClock(nextStep.durationSec)}
                  </span>
                ) : null}
              </div>
            </>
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
