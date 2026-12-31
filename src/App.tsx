import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ToastRegion } from './components/common/ToastRegion';
import { AppShell } from './components/layout/AppShell';
import { PlanView } from './components/plan/PlanView';
import { RemixView } from './components/remix/RemixView';
import { SafetyView } from './components/safety/SafetyView';
import { TimerOverlay } from './components/timer/TimerOverlay';
import { TodayView } from './components/today/TodayView';
import {
  applyDayOverride,
  ARCHETYPES,
  EQUIPMENT_LABELS,
  EQUIPMENT_PROFILES,
  EXERCISES,
  getWorkoutDayByDate,
  HR_ZONES,
  PLAN_JAN_2027,
  SAFETY_GUIDE,
  WEEK_PHASES,
} from './data/planJan2027';
import { useAppStore } from './hooks/useAppStore';
import { useHashRoute } from './hooks/useHashRoute';
import { useTheme } from './hooks/useTheme';
import { useWorkoutTimer } from './hooks/useWorkoutTimer';
import type { RemixConfig, ToastMessage } from './types/store';
import type { EquipmentProfile, WorkoutBlock, WorkoutDay } from './types/workout';
import {
  computeProgressSummary,
  formatShortDate,
  getDayNumber,
  resolveDefaultProgramDate,
  sanitizeProgramDate,
} from './utils/dateUtils';
import { flattenWorkoutToTimerSteps } from './utils/timerTimeline';
import { buildRemixedWorkout } from './utils/workoutRemix';

const TOAST_DURATION_MS = 4200;
const MAX_VISIBLE_TOASTS = 3;

export function App() {
  const defaultResolved = useMemo(() => resolveDefaultProgramDate(), []);
  const defaultDate = defaultResolved.date;

  const { route, navigate } = useHashRoute();
  const { theme, toggleTheme } = useTheme();
  const store = useAppStore();

  const [lastViewedDate, setLastViewedDate] = useState<string>(() => {
    if (route.view === 'today' || route.view === 'remix') {
      return sanitizeProgramDate(route.date, defaultDate);
    }
    return defaultDate;
  });

  const [timerDate, setTimerDate] = useState<string>(() => {
    if (route.view === 'today' && route.date) {
      return sanitizeProgramDate(route.date, defaultDate);
    }
    return defaultDate;
  });

  const [toasts, setToasts] = useState<readonly ToastMessage[]>([]);
  const toastSeqRef = useRef(0);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const handle = toastTimersRef.current.get(id);
    if (handle !== undefined) {
      window.clearTimeout(handle);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      toastSeqRef.current += 1;
      const id = `toast-${toastSeqRef.current}`;
      setToasts((prev) => {
        const next = [...prev, { id, text, tone }];
        if (next.length > MAX_VISIBLE_TOASTS) {
          const evicted = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
          for (const item of evicted) {
            const handle = toastTimersRef.current.get(item.id);
            if (handle !== undefined) {
              window.clearTimeout(handle);
              toastTimersRef.current.delete(item.id);
            }
          }
          return next.slice(-MAX_VISIBLE_TOASTS);
        }
        return next;
      });
      const handle = window.setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, TOAST_DURATION_MS);
      toastTimersRef.current.set(id, handle);
    },
    [],
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const handle of timers.values()) {
        window.clearTimeout(handle);
      }
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (route.view === 'today') {
      setLastViewedDate(sanitizeProgramDate(route.date, defaultDate));
    } else if (route.view === 'remix' && route.date) {
      setLastViewedDate(sanitizeProgramDate(route.date, defaultDate));
    }
  }, [defaultDate, route]);

  const activeTodayDate =
    route.view === 'today' ? sanitizeProgramDate(route.date, defaultDate) : lastViewedDate;
  const activeTodayDay = getWorkoutDayByDate(activeTodayDate) ?? PLAN_JAN_2027[0];
  const remixTargetDate =
    route.view === 'remix' ? sanitizeProgramDate(route.date, lastViewedDate) : lastViewedDate;
  const isViewingDefaultDay = route.view === 'today' && activeTodayDate === defaultDate;

  const progress = useMemo(
    () =>
      computeProgressSummary(
        store.state.completedDates,
        store.state.restProtectedDates,
        WEEK_PHASES,
        defaultDate,
      ),
    [defaultDate, store.state.completedDates, store.state.restProtectedDates],
  );

  // Keep timer steps strictly bound to timerDate so browsing another day while
  // minimized never swaps the active workout out from under the running clock.
  const timerDayBase = getWorkoutDayByDate(timerDate) ?? PLAN_JAN_2027[0];
  const timerOverride = store.state.customOverrides[timerDate];
  const timerEffectiveDay = useMemo(
    () => applyDayOverride(timerDayBase, timerOverride),
    [timerDayBase, timerOverride],
  );
  const timerCheckInTier = store.state.checkIns[timerDate]?.tier ?? 'green';
  const timerIntensity = timerOverride?.intensity ?? store.state.intensity;

  const timerSteps = useMemo(
    () =>
      flattenWorkoutToTimerSteps(timerDayBase, {
        profile: store.state.equipmentProfile,
        intensity: timerIntensity,
        checkInTier: timerCheckInTier,
        slotSwaps: timerOverride?.slotSwaps,
        blocksOverride: timerOverride?.remixedBlocks,
        exercises: EXERCISES,
      }),
    [
      store.state.equipmentProfile,
      timerCheckInTier,
      timerDayBase,
      timerIntensity,
      timerOverride?.remixedBlocks,
      timerOverride?.slotSwaps,
    ],
  );

  const handleTimerComplete = useCallback(
    (completedDate: string) => {
      const dayNumber = getDayNumber(completedDate);
      notify(
        `45:00 complete for Day ${dayNumber}. Tap Log Workout Complete to save.`,
        'safe',
      );
    },
    [notify],
  );

  const timer = useWorkoutTimer({
    date: timerDate,
    steps: timerSteps,
    muted: store.state.timerMuted,
    onComplete: handleTimerComplete,
  });

  const timerPause = timer.pause;
  const timerStatus = timer.snapshot.status;
  const timerSnapshotDate = timer.snapshot.date;

  // Auto-pause an active timer if its own day is switched to a red check-in.
  // Unrelated days remain unaffected.
  useEffect(() => {
    if (timerStatus === 'running' && store.state.checkIns[timerSnapshotDate]?.tier === 'red') {
      timerPause();
      notify(
        `Timer paused for ${formatShortDate(timerSnapshotDate)} after a sore or swollen check-in. End the timer, log a rest day, or update Wrist check.`,
        'warn',
      );
    }
  }, [notify, store.state.checkIns, timerPause, timerSnapshotDate, timerStatus]);

  const handleTogglePlay = useCallback(() => {
    if (
      timer.snapshot.status !== 'running' &&
      store.state.checkIns[timer.snapshot.date]?.tier === 'red'
    ) {
      notify(
        `Sore or swollen check-in logged for ${formatShortDate(timer.snapshot.date)}. End the timer, log a rest day, or update Wrist check before continuing.`,
        'warn',
      );
      return;
    }
    timer.togglePlay();
  }, [notify, store.state.checkIns, timer]);

  const handleStartTimer = useCallback(
    (targetDate: string) => {
      const safeDate = sanitizeProgramDate(targetDate, defaultDate);
      if (store.state.checkIns[safeDate]?.tier === 'red') {
        notify(
          `Sore or swollen check-in logged for ${formatShortDate(safeDate)}. Log a rest day or update Wrist check before starting.`,
          'warn',
        );
        return;
      }
      setTimerDate(safeDate);
      timer.openTimer(safeDate);
    },
    [defaultDate, notify, store.state.checkIns, timer],
  );

  const handleCompleteAndClose = useCallback(() => {
    const completedDate = timer.snapshot.date;
    const alreadyDone = store.state.completedDates.includes(completedDate);
    store.markDayCompleted(completedDate);
    timer.endTimer();
    if (!alreadyDone) {
      notify(
        `Day ${getDayNumber(completedDate)} logged complete. Guard on; no right-hand support.`,
        'safe',
      );
    }
  }, [notify, store, timer]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !store.state.timerMuted;
    store.setTimerMuted(nextMuted);
    notify(nextMuted ? 'Timer audio chimes muted.' : 'Timer audio chimes enabled.', 'info');
  }, [notify, store]);

  const handleSelectEquipment = useCallback(
    (profile: EquipmentProfile) => {
      if (profile === store.state.equipmentProfile) {
        return;
      }
      store.setEquipmentProfile(profile);
      const meta = EQUIPMENT_PROFILES.find((item) => item.id === profile);
      notify(`Equipment switched to ${meta?.label ?? profile}.`, 'info');
    },
    [notify, store],
  );

  const handleBuildRemix = useCallback(
    (
      config: RemixConfig,
      baseDay: WorkoutDay,
      currentBlocks?: readonly WorkoutBlock[],
    ): readonly WorkoutBlock[] => {
      const checkInTier = store.state.checkIns[config.targetDate]?.tier;
      return buildRemixedWorkout(
        config,
        baseDay,
        currentBlocks,
        checkInTier ? { checkInTier } : undefined,
      );
    },
    [store.state.checkIns],
  );

  const activeTodayTitle =
    store.state.customOverrides[activeTodayDay.date]?.remixedTitle ?? activeTodayDay.title;

  useEffect(() => {
    if (route.view === 'plan') {
      document.title = 'January 2027 Plan | WristSafe Workouts';
    } else if (route.view === 'remix') {
      document.title = 'Remix Workout | WristSafe Workouts';
    } else if (route.view === 'safety') {
      document.title = 'Wrist-Safe Playbook | WristSafe Workouts';
    } else {
      document.title = `Day ${activeTodayDay.dayNumber}: ${activeTodayTitle} | WristSafe Workouts`;
    }
  }, [activeTodayDay.dayNumber, activeTodayTitle, route.view]);

  const hasBottomDock = route.view === 'today';
  const isTimerDayCompleted = store.state.completedDates.includes(timer.snapshot.date);

  return (
    <>
      <AppShell
        route={route}
        theme={theme}
        equipmentProfile={store.state.equipmentProfile}
        equipmentProfiles={EQUIPMENT_PROFILES}
        progress={progress}
        isViewingDefaultDay={isViewingDefaultDay}
        onNavigate={navigate}
        onToggleTheme={toggleTheme}
        onSelectEquipment={handleSelectEquipment}
        hasBottomDock={hasBottomDock}
        minimizedTimer={timer.snapshot}
        onResumeTimer={timer.reopen}
      >
        {route.view === 'plan' ? (
          <PlanView
            plan={PLAN_JAN_2027}
            phases={WEEK_PHASES}
            archetypes={ARCHETYPES}
            equipmentProfiles={EQUIPMENT_PROFILES}
            activeDate={lastViewedDate}
            defaultDate={defaultDate}
            store={store}
            progress={progress}
            onNavigate={navigate}
          />
        ) : route.view === 'remix' ? (
          <RemixView
            targetDate={remixTargetDate}
            plan={PLAN_JAN_2027}
            archetypes={ARCHETYPES}
            exercises={EXERCISES}
            equipmentProfiles={EQUIPMENT_PROFILES}
            store={store}
            onBuildRemix={handleBuildRemix}
            onNavigate={navigate}
            onStartTimer={handleStartTimer}
            onNotify={notify}
            timerOpen={timer.snapshot.isOpen}
          />
        ) : route.view === 'safety' ? (
          <SafetyView
            safetyGuide={SAFETY_GUIDE}
            activeDate={lastViewedDate}
            store={store}
            progress={progress}
            equipmentProfiles={EQUIPMENT_PROFILES}
            onNavigate={navigate}
            onNotify={notify}
          />
        ) : (
          <TodayView
            day={activeTodayDay}
            defaultDate={defaultDate}
            dateNotice={isViewingDefaultDay ? defaultResolved.notice : null}
            phases={WEEK_PHASES}
            plan={PLAN_JAN_2027}
            archetypes={ARCHETYPES}
            hrZones={HR_ZONES}
            exercises={EXERCISES}
            equipmentLabels={EQUIPMENT_LABELS}
            equipmentProfiles={EQUIPMENT_PROFILES}
            store={store}
            timerSnapshot={timer.snapshot}
            timerOpen={timer.snapshot.isOpen}
            onStartTimer={handleStartTimer}
            onNavigate={navigate}
            onNotify={notify}
          />
        )}
      </AppShell>

      <TimerOverlay
        open={timer.snapshot.isOpen}
        workoutTitle={timerEffectiveDay.title}
        steps={timerSteps}
        snapshot={timer.snapshot}
        muted={store.state.timerMuted}
        isDayCompleted={isTimerDayCompleted}
        exercises={EXERCISES}
        onTogglePlay={handleTogglePlay}
        onSkipNext={timer.skipNext}
        onSkipPrev={timer.skipPrev}
        onAdjustSeconds={timer.adjustSeconds}
        onToggleMute={handleToggleMute}
        onMinimize={timer.minimize}
        onEndTimer={timer.endTimer}
        onCompleteAndClose={handleCompleteAndClose}
      />

      <ToastRegion
        toasts={toasts}
        onDismiss={dismissToast}
        hasBottomDock={hasBottomDock}
      />
    </>
  );
}
