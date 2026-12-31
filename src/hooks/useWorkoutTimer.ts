import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ActiveTimerSnapshot, TimerStatus } from '../types/store';
import type { TimerStep, TimerStepPhase } from '../types/workout';
import { SESSION_SECONDS } from '../utils/dateUtils';

const TICK_INTERVAL_MS = 200;
const PREV_STEP_RESTART_THRESHOLD_MS = 3000;

interface WakeLockSentinelLike {
  readonly released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
  removeEventListener?: (type: 'release', listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  readonly wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

interface WindowWithWebkitAudio {
  readonly AudioContext?: typeof AudioContext;
  readonly webkitAudioContext?: typeof AudioContext;
}

function createAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const win = window as unknown as WindowWithWebkitAudio;
    const Ctor = win.AudioContext ?? win.webkitAudioContext;
    return Ctor ? new Ctor() : null;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  offsetSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = 'sine',
): void {
  const now = ctx.currentTime + offsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

interface StepOffset {
  readonly startMs: number;
  readonly endMs: number;
  readonly durationMs: number;
}

function buildOffsets(steps: readonly TimerStep[]): {
  readonly offsets: readonly StepOffset[];
  readonly totalDurationMs: number;
  readonly totalDurationSec: number;
} {
  let cursor = 0;
  const offsets: StepOffset[] = steps.map((step) => {
    const durationSec = Math.max(1, Math.round(step.durationSec));
    const durationMs = durationSec * 1000;
    const startMs = cursor;
    cursor += durationMs;
    return { startMs, endMs: cursor, durationMs };
  });
  return {
    offsets,
    totalDurationMs: cursor,
    totalDurationSec: Math.round(cursor / 1000),
  };
}

function findStepIndex(offsets: readonly StepOffset[], elapsedMs: number): number {
  if (offsets.length === 0) {
    return 0;
  }
  if (elapsedMs <= 0) {
    return 0;
  }
  for (let i = 0; i < offsets.length; i += 1) {
    if (elapsedMs < offsets[i].endMs) {
      return i;
    }
  }
  return offsets.length - 1;
}

export interface UseWorkoutTimerOptions {
  readonly date: string;
  readonly steps: readonly TimerStep[];
  readonly muted: boolean;
  readonly onComplete?: (date: string) => void;
}

export interface UseWorkoutTimerResult {
  readonly snapshot: ActiveTimerSnapshot;
  readonly openTimer: (targetDate?: string) => void;
  readonly start: (targetDate?: string) => void;
  readonly pause: () => void;
  readonly resume: () => void;
  readonly togglePlay: () => void;
  readonly skipNext: () => void;
  readonly skipPrev: () => void;
  /** Adjusts remaining time in seconds (+10 adds 10s remaining, -10 trims 10s remaining). */
  readonly adjustSeconds: (deltaSec: number) => void;
  readonly restart: () => void;
  readonly minimize: () => void;
  readonly reopen: () => void;
  readonly endTimer: () => void;
}

export function useWorkoutTimer({
  date,
  steps,
  muted,
  onComplete,
}: UseWorkoutTimerOptions): UseWorkoutTimerResult {
  const { offsets, totalDurationMs, totalDurationSec } = useMemo(
    () => buildOffsets(steps),
    [steps],
  );

  const [activeDate, setActiveDate] = useState<string>(date);
  const [status, setStatus] = useState<TimerStatus>('idle');
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [wakeLockActive, setWakeLockActive] = useState<boolean>(false);

  const anchorElapsedMsRef = useRef<number>(0);
  const anchorWallMsRef = useRef<number>(Date.now());
  const elapsedMsRef = useRef<number>(0);
  const statusRef = useRef<TimerStatus>('idle');
  const activeDateRef = useRef<string>(date);
  const mutedRef = useRef<boolean>(muted);
  const onCompleteRef = useRef(onComplete);
  const stepsRef = useRef(steps);
  const offsetsRef = useRef(offsets);
  const totalDurationMsRef = useRef(totalDurationMs);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastAnnouncedStepRef = useRef<number>(-1);
  const lastCountdownKeyRef = useRef<string>('');
  const completionFiredRef = useRef<boolean>(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  elapsedMsRef.current = elapsedMs;
  statusRef.current = status;
  activeDateRef.current = activeDate;
  mutedRef.current = muted;
  onCompleteRef.current = onComplete;
  stepsRef.current = steps;
  offsetsRef.current = offsets;
  totalDurationMsRef.current = totalDurationMs;

  const ensureAudioUnlocked = useCallback(() => {
    if (mutedRef.current) {
      return;
    }
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = createAudioContext();
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // Ignore audio restrictions.
    }
  }, []);

  const playPhaseChime = useCallback((phase: TimerStepPhase) => {
    if (mutedRef.current) {
      return;
    }
    try {
      const ctx = audioCtxRef.current;
      if (!ctx || ctx.state !== 'running') {
        return;
      }
      if (phase === 'work') {
        playTone(ctx, 523.25, 0, 0.16, 0.085, 'triangle');
        playTone(ctx, 659.25, 0.11, 0.24, 0.095, 'triangle');
      } else if (phase === 'rest') {
        playTone(ctx, 440, 0, 0.16, 0.075, 'sine');
        playTone(ctx, 349.23, 0.12, 0.26, 0.08, 'sine');
      } else {
        playTone(ctx, 493.88, 0, 0.2, 0.07, 'triangle');
      }
    } catch {
      // Ignore Web Audio errors.
    }
  }, []);

  const playCountdownTick = useCallback((secondsLeft: number) => {
    if (mutedRef.current) {
      return;
    }
    try {
      const ctx = audioCtxRef.current;
      if (!ctx || ctx.state !== 'running') {
        return;
      }
      const freq = secondsLeft === 1 ? 620 : 520;
      playTone(ctx, freq, 0, 0.08, 0.055, 'sine');
    } catch {
      // Ignore Web Audio errors.
    }
  }, []);

  const playFinishChord = useCallback(() => {
    if (mutedRef.current) {
      return;
    }
    try {
      const ctx = audioCtxRef.current;
      if (!ctx || ctx.state !== 'running') {
        return;
      }
      playTone(ctx, 523.25, 0, 0.35, 0.08, 'triangle');
      playTone(ctx, 659.25, 0.12, 0.38, 0.08, 'triangle');
      playTone(ctx, 783.99, 0.24, 0.55, 0.095, 'triangle');
    } catch {
      // Ignore Web Audio errors.
    }
  }, []);

  const getLiveElapsedMs = useCallback((): number => {
    if (statusRef.current !== 'running') {
      return elapsedMsRef.current;
    }
    const delta = Math.max(0, Date.now() - anchorWallMsRef.current);
    return Math.min(totalDurationMsRef.current, anchorElapsedMsRef.current + delta);
  }, []);

  const finishSession = useCallback(() => {
    const cap = totalDurationMsRef.current;
    anchorElapsedMsRef.current = cap;
    elapsedMsRef.current = cap;
    statusRef.current = 'finished';
    setElapsedMs(cap);
    setStatus('finished');
    if (!completionFiredRef.current) {
      completionFiredRef.current = true;
      playFinishChord();
      onCompleteRef.current?.(activeDateRef.current);
    }
  }, [playFinishChord]);

  // Keep activeDate aligned while idle.
  useEffect(() => {
    if (statusRef.current === 'idle') {
      setActiveDate(date);
      activeDateRef.current = date;
      setElapsedMs(0);
      elapsedMsRef.current = 0;
      anchorElapsedMsRef.current = 0;
    }
  }, [date]);

  // Clamp elapsedMs if steps change dynamically while active.
  useEffect(() => {
    if (totalDurationMs === 0) {
      return;
    }
    if (elapsedMsRef.current > totalDurationMs) {
      elapsedMsRef.current = totalDurationMs;
      anchorElapsedMsRef.current = totalDurationMs;
      setElapsedMs(totalDurationMs);
    }
  }, [totalDurationMs]);

  // Drift-corrected ticker + visibility resync.
  useEffect(() => {
    if (status !== 'running') {
      return;
    }

    const syncClock = () => {
      if (statusRef.current !== 'running') {
        return;
      }
      const maxMs = totalDurationMsRef.current;
      if (maxMs <= 0) {
        return;
      }
      const delta = Math.max(0, Date.now() - anchorWallMsRef.current);
      const nextElapsed = Math.min(maxMs, anchorElapsedMsRef.current + delta);
      elapsedMsRef.current = nextElapsed;
      setElapsedMs(nextElapsed);

      if (nextElapsed >= maxMs) {
        finishSession();
        return;
      }

      const curOffsets = offsetsRef.current;
      const curSteps = stepsRef.current;
      const idx = findStepIndex(curOffsets, nextElapsed);
      if (idx !== lastAnnouncedStepRef.current) {
        lastAnnouncedStepRef.current = idx;
        const step = curSteps[idx];
        if (step) {
          playPhaseChime(step.phase);
        }
      }

      const stepOffset = curOffsets[idx];
      const step = curSteps[idx];
      if (stepOffset && step && step.durationSec >= 5) {
        const remainingSec = Math.ceil((stepOffset.endMs - nextElapsed) / 1000);
        if (remainingSec >= 1 && remainingSec <= 3) {
          const key = `${idx}:${remainingSec}`;
          if (lastCountdownKeyRef.current !== key) {
            lastCountdownKeyRef.current = key;
            playCountdownTick(remainingSec);
          }
        }
      }
    };

    const intervalId = window.setInterval(syncClock, TICK_INTERVAL_MS);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [finishSession, playCountdownTick, playPhaseChime, status]);

  // Guarded Screen Wake Lock lifecycle.
  useEffect(() => {
    let cancelled = false;

    const releaseWakeLock = async () => {
      const sentinel = wakeLockRef.current;
      wakeLockRef.current = null;
      if (sentinel) {
        try {
          await sentinel.release();
        } catch {
          // Ignore release errors.
        }
      }
      if (!cancelled) {
        setWakeLockActive(false);
      }
    };

    const requestWakeLock = async () => {
      if (typeof navigator === 'undefined') {
        return;
      }
      const wakeLockApi = (navigator as unknown as NavigatorWithWakeLock).wakeLock;
      if (!wakeLockApi || typeof wakeLockApi.request !== 'function') {
        return;
      }
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      try {
        const sentinel = await wakeLockApi.request('screen');
        if (cancelled || statusRef.current !== 'running') {
          await sentinel.release().catch(() => {});
          return;
        }
        wakeLockRef.current = sentinel;
        setWakeLockActive(true);
        sentinel.addEventListener?.('release', () => {
          if (wakeLockRef.current === sentinel) {
            wakeLockRef.current = null;
          }
          setWakeLockActive(false);
        });
      } catch {
        if (!cancelled) {
          setWakeLockActive(false);
        }
      }
    };

    if (status === 'running') {
      void requestWakeLock();
    } else {
      void releaseWakeLock();
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && statusRef.current === 'running') {
        void requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      void releaseWakeLock();
    };
  }, [status]);

  // Clean up AudioContext on unmount.
  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const start = useCallback(
    (targetDate?: string) => {
      ensureAudioUnlocked();
      const nextDate = targetDate ?? date;
      activeDateRef.current = nextDate;
      setActiveDate(nextDate);
      completionFiredRef.current = false;
      anchorElapsedMsRef.current = 0;
      anchorWallMsRef.current = Date.now();
      elapsedMsRef.current = 0;
      lastAnnouncedStepRef.current = 0;
      lastCountdownKeyRef.current = '';
      setElapsedMs(0);
      statusRef.current = 'running';
      setStatus('running');
      setIsOpen(true);
    },
    [date, ensureAudioUnlocked],
  );

  const openTimer = useCallback(
    (targetDate?: string) => {
      ensureAudioUnlocked();
      const nextDate = targetDate ?? date;
      const isSameActive =
        activeDateRef.current === nextDate &&
        (statusRef.current === 'running' || statusRef.current === 'paused');

      if (isSameActive) {
        setIsOpen(true);
        return;
      }
      start(nextDate);
    },
    [date, ensureAudioUnlocked, start],
  );

  const pause = useCallback(() => {
    if (statusRef.current !== 'running') {
      return;
    }
    const current = getLiveElapsedMs();
    anchorElapsedMsRef.current = current;
    elapsedMsRef.current = current;
    statusRef.current = 'paused';
    setElapsedMs(current);
    setStatus('paused');
  }, [getLiveElapsedMs]);

  const resume = useCallback(() => {
    ensureAudioUnlocked();
    if (statusRef.current === 'finished') {
      start(activeDateRef.current);
      return;
    }
    if (statusRef.current === 'running') {
      return;
    }
    anchorElapsedMsRef.current = elapsedMsRef.current;
    anchorWallMsRef.current = Date.now();
    statusRef.current = 'running';
    setStatus('running');
    setIsOpen(true);
  }, [ensureAudioUnlocked, start]);

  const togglePlay = useCallback(() => {
    if (statusRef.current === 'running') {
      pause();
    } else if (statusRef.current === 'paused') {
      resume();
    } else {
      start(activeDateRef.current);
    }
  }, [pause, resume, start]);

  const seekToMs = useCallback(
    (nextMs: number) => {
      const clamped = Math.min(totalDurationMsRef.current, Math.max(0, nextMs));
      anchorElapsedMsRef.current = clamped;
      anchorWallMsRef.current = Date.now();
      elapsedMsRef.current = clamped;
      lastCountdownKeyRef.current = '';
      if (clamped >= totalDurationMsRef.current && totalDurationMsRef.current > 0) {
        finishSession();
        return;
      }
      const nextIdx = findStepIndex(offsetsRef.current, clamped);
      lastAnnouncedStepRef.current = nextIdx;
      setElapsedMs(clamped);
      if (statusRef.current === 'finished') {
        completionFiredRef.current = false;
        statusRef.current = 'paused';
        setStatus('paused');
      }
    },
    [finishSession],
  );

  const skipNext = useCallback(() => {
    ensureAudioUnlocked();
    const curOffsets = offsetsRef.current;
    if (curOffsets.length === 0) {
      return;
    }
    const current = getLiveElapsedMs();
    const idx = findStepIndex(curOffsets, current);
    if (idx + 1 >= curOffsets.length) {
      finishSession();
      return;
    }
    seekToMs(curOffsets[idx + 1].startMs);
    const nextStep = stepsRef.current[idx + 1];
    if (nextStep && statusRef.current === 'running') {
      playPhaseChime(nextStep.phase);
    }
  }, [ensureAudioUnlocked, finishSession, getLiveElapsedMs, playPhaseChime, seekToMs]);

  const skipPrev = useCallback(() => {
    ensureAudioUnlocked();
    const curOffsets = offsetsRef.current;
    if (curOffsets.length === 0) {
      return;
    }
    const current = getLiveElapsedMs();
    const idx = findStepIndex(curOffsets, current);
    const stepElapsed = current - curOffsets[idx].startMs;
    if (stepElapsed > PREV_STEP_RESTART_THRESHOLD_MS || idx === 0) {
      seekToMs(curOffsets[idx].startMs);
    } else {
      seekToMs(curOffsets[idx - 1].startMs);
    }
  }, [ensureAudioUnlocked, getLiveElapsedMs, seekToMs]);

  const adjustSeconds = useCallback(
    (deltaSec: number) => {
      if (!Number.isFinite(deltaSec) || deltaSec === 0) {
        return;
      }
      const current = getLiveElapsedMs();
      // Positive deltaSec grants more remaining time (moves elapsed backward).
      const nextElapsed = current - Math.round(deltaSec) * 1000;
      seekToMs(nextElapsed);
    },
    [getLiveElapsedMs, seekToMs],
  );

  const restart = useCallback(() => {
    start(activeDateRef.current);
  }, [start]);

  const minimize = useCallback(() => {
    setIsOpen(false);
  }, []);

  const reopen = useCallback(() => {
    if (statusRef.current === 'running' || statusRef.current === 'paused') {
      setIsOpen(true);
    }
  }, []);

  const endTimer = useCallback(() => {
    completionFiredRef.current = false;
    anchorElapsedMsRef.current = 0;
    elapsedMsRef.current = 0;
    lastAnnouncedStepRef.current = -1;
    lastCountdownKeyRef.current = '';
    statusRef.current = 'idle';
    setStatus('idle');
    setElapsedMs(0);
    setIsOpen(false);
  }, []);

  const snapshot = useMemo<ActiveTimerSnapshot>(() => {
    if (steps.length === 0 || offsets.length === 0) {
      return {
        date: activeDate,
        status,
        isOpen,
        stepIndex: 0,
        totalSteps: 0,
        stepRemainingSec: 0,
        stepDurationSec: 0,
        totalElapsedSec: 0,
        totalDurationSec: SESSION_SECONDS,
        wakeLockActive,
        currentStep: null,
        nextStep: null,
      };
    }

    const stepIndex = findStepIndex(offsets, elapsedMs);
    const stepOffset = offsets[stepIndex];
    const currentStep = steps[stepIndex] ?? null;
    const nextStep = stepIndex + 1 < steps.length ? steps[stepIndex + 1] : null;
    const stepDurationSec = Math.round(stepOffset.durationMs / 1000);
    const stepRemainingSec =
      status === 'finished'
        ? 0
        : Math.min(stepDurationSec, Math.max(0, Math.ceil((stepOffset.endMs - elapsedMs) / 1000)));
    const totalElapsedSec =
      status === 'finished'
        ? totalDurationSec
        : Math.min(totalDurationSec, Math.floor(elapsedMs / 1000));

    return {
      date: activeDate,
      status,
      isOpen,
      stepIndex,
      totalSteps: steps.length,
      stepRemainingSec,
      stepDurationSec,
      totalElapsedSec,
      totalDurationSec,
      wakeLockActive,
      currentStep,
      nextStep,
    };
  }, [activeDate, elapsedMs, isOpen, offsets, status, steps, totalDurationSec, wakeLockActive]);

  return {
    snapshot,
    openTimer,
    start,
    pause,
    resume,
    togglePlay,
    skipNext,
    skipPrev,
    adjustSeconds,
    restart,
    minimize,
    reopen,
    endTimer,
  };
}
