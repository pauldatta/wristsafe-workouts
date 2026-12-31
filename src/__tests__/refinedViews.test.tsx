import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ARCHETYPES,
  EQUIPMENT_PROFILES,
  EXERCISES,
  PLAN_JAN_2027,
  SAFETY_GUIDE,
} from '../data/planJan2027';
import { RemixView } from '../components/remix/RemixView';
import { SafetyView } from '../components/safety/SafetyView';
import type { AppState, AppStore, CustomDayOverride, ProgressSummary } from '../types/store';
import type { CheckInTier, EquipmentProfile, ExerciseId, IntensityLevel } from '../types/workout';
import { createDefaultAppState } from '../utils/storageValidation';
import { buildRemixedWorkout } from '../utils/workoutRemix';

function createMemoryStore(initial?: Partial<AppState>): AppStore {
  let state: AppState = {
    ...createDefaultAppState(),
    ...initial,
  };
  const listeners = new Set<() => void>();
  void listeners;

  const store: AppStore = {
    get state() {
      return state;
    },
    setEquipmentProfile: vi.fn((profile: EquipmentProfile) => {
      state = { ...state, equipmentProfile: profile };
    }),
    cycleEquipmentProfile: vi.fn(),
    setIntensity: vi.fn((intensity: IntensityLevel) => {
      state = { ...state, intensity };
    }),
    setTimerMuted: vi.fn(),
    toggleSlotChecked: vi.fn(),
    toggleDayCompleted: vi.fn(),
    markDayCompleted: vi.fn(),
    toggleRestProtected: vi.fn((date: string) => {
      const exists = state.restProtectedDates.includes(date);
      state = {
        ...state,
        restProtectedDates: exists
          ? state.restProtectedDates.filter((d) => d !== date)
          : [...state.restProtectedDates, date],
      };
    }),
    setSlotSwap: vi.fn((date: string, slotId: string, exerciseId: ExerciseId | null) => {
      const current = state.customOverrides[date] ?? { date, slotSwaps: {} };
      const swaps = { ...current.slotSwaps };
      if (exerciseId === null) {
        delete swaps[slotId];
      } else {
        swaps[slotId] = exerciseId;
      }
      state = {
        ...state,
        customOverrides: { ...state.customOverrides, [date]: { ...current, slotSwaps: swaps } },
      };
    }),
    saveCustomOverride: vi.fn((override: CustomDayOverride) => {
      state = {
        ...state,
        customOverrides: { ...state.customOverrides, [override.date]: override },
      };
    }),
    clearCustomOverride: vi.fn((date: string) => {
      const next = { ...state.customOverrides };
      delete next[date];
      state = { ...state, customOverrides: next };
    }),
    saveCheckIn: vi.fn((date: string, tier: CheckInTier, note?: string) => {
      state = {
        ...state,
        checkIns: {
          ...state.checkIns,
          [date]: {
            date,
            tier,
            ...(note ? { note } : {}),
            updatedAt: '2027-01-05T08:00:00Z',
          },
        },
      };
    }),
    exportStateJson: vi.fn(() => JSON.stringify(state)),
    importStateJson: vi.fn(() => ({ ok: true })),
    resetAllState: vi.fn(() => {
      state = createDefaultAppState();
    }),
  };

  return store;
}

const SAMPLE_PROGRESS: ProgressSummary = {
  completedCount: 3,
  restProtectedCount: 1,
  totalDays: 31,
  totalMinutes: 135,
  currentStreak: 2,
  weeklyCounts: [
    { phaseId: 'ramp-in', shortLabel: 'Ramp', completed: 2, restProtected: 0, total: 3 },
    { phaseId: 'week-1', shortLabel: 'W1', completed: 1, restProtected: 1, total: 7 },
  ],
};

function findDayWithGreenOnlySlot(): { date: string; slotId: string; defaultId: ExerciseId; amberId: ExerciseId } {
  for (const day of PLAN_JAN_2027) {
    for (const block of day.blocks) {
      for (const slot of block.exercises) {
        const defaultId = slot.exerciseByProfile['full-gym'];
        const ex = EXERCISES[defaultId];
        if (ex && (ex.greenOnly || ex.braceComfortTier === 'green-only') && ex.amberSwapId) {
          return { date: day.date, slotId: slot.slotId, defaultId, amberId: ex.amberSwapId };
        }
      }
    }
  }
  throw new Error('No green-only slot found in PLAN_JAN_2027');
}

function findDayWithSwappableSlot(): { date: string; slotId: string; exerciseName: string; defaultId: ExerciseId } {
  for (const day of PLAN_JAN_2027) {
    for (const block of day.blocks) {
      for (const slot of block.exercises) {
        const defaultId = slot.exerciseByProfile['full-gym'];
        const ex = EXERCISES[defaultId];
        if (ex && ex.swapPool.length > 0) {
          return { date: day.date, slotId: slot.slotId, exerciseName: ex.name, defaultId };
        }
      }
    }
  }
  throw new Error('No swappable slot found in PLAN_JAN_2027');
}

beforeAll(() => {
  if (typeof HTMLDialogElement !== 'undefined') {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
      Object.defineProperty(this, 'open', { value: true, configurable: true });
    };
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open');
      Object.defineProperty(this, 'open', { value: false, configurable: true });
      this.dispatchEvent(new Event('close'));
    };
  }
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  if (typeof Element !== 'undefined') {
    Element.prototype.scrollIntoView = vi.fn();
  }
  if (typeof HTMLMediaElement !== 'undefined') {
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'load', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      configurable: true,
      writable: true,
      value: vi.fn(() => Promise.resolve()),
    });
  }
});

afterEach(() => {
  cleanup();
});

describe('RemixView refined editorial UI', () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('uses a single concise heading without numbered sections or safety guarantees', () => {
    const store = createMemoryStore();
    const { container } = render(
      <RemixView
        targetDate="2027-01-05"
        plan={PLAN_JAN_2027}
        archetypes={ARCHETYPES}
        exercises={EXERCISES}
        equipmentProfiles={EQUIPMENT_PROFILES}
        store={store}
        onBuildRemix={(cfg, baseDay, current) => buildRemixedWorkout(cfg, baseDay, current, { seed: 42 })}
        onNavigate={vi.fn()}
        onStartTimer={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Remix a session');
    expect(container.querySelector('.sec-num')).toBeNull();
    expect(screen.queryByText(/Interactive/i)).not.toBeInTheDocument();
    expect(container.textContent?.toLowerCase()).not.toContain('guarantees zero');
    expect(container.querySelectorAll('[style]').length).toBe(0);
    expect(screen.getByText('45:00')).toBeInTheDocument();
  });

  it('toggles mobile preferences disclosure and renders all 7 focuses, 3 kits, 3 efforts, and skip floor', () => {
    const store = createMemoryStore();
    const onBuildRemix = vi.fn((cfg, baseDay, current) =>
      buildRemixedWorkout(cfg, baseDay, current, { seed: 7 }),
    );
    render(
      <RemixView
        targetDate="2027-01-05"
        plan={PLAN_JAN_2027}
        archetypes={ARCHETYPES}
        exercises={EXERCISES}
        equipmentProfiles={EQUIPMENT_PROFILES}
        store={store}
        onBuildRemix={onBuildRemix}
        onNavigate={vi.fn()}
        onStartTimer={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    const editBtn = screen.getByRole('button', { name: 'Edit' });
    expect(editBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(editBtn);
    expect(screen.getByRole('button', { name: 'Done' })).toHaveAttribute('aria-expanded', 'true');

    const focusGroup = screen.getByRole('group', { name: 'Focus' });
    expect(within(focusGroup).getAllByRole('button').length).toBe(7);

    fireEvent.click(within(focusGroup).getByRole('button', { name: 'Reset & Flow' }));
    expect(screen.getByText(ARCHETYPES['reset-flow'].subtitle)).toBeInTheDocument();
    expect(screen.getByText(/Shuffle to preview before saving or starting/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save to Jan 5' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save & Start' })).toBeDisabled();
    expect(store.saveCustomOverride).not.toHaveBeenCalled();

    const kitGroup = screen.getByRole('group', { name: 'Equipment' });
    fireEvent.click(within(kitGroup).getByRole('button', { name: 'Home' }));
    expect(within(kitGroup).getByRole('button', { name: 'Home' })).toHaveAttribute('aria-pressed', 'true');

    const effortGroup = screen.getByRole('group', { name: 'Workout effort preset' });
    fireEvent.click(within(effortGroup).getByRole('button', { name: 'Gentle' }));
    expect(screen.getByText(/Caps Z4–Z5 at Z3/i)).toBeInTheDocument();

    const floorBtn = screen.getByRole('button', { name: 'Skip floor transitions' });
    fireEvent.click(floorBtn);
    expect(floorBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Shuffle session' }));
    expect(onBuildRemix).toHaveBeenCalledTimes(1);
    expect(onBuildRemix.mock.calls[0][0]).toMatchObject({
      archetypeId: 'reset-flow',
      equipmentProfile: 'home-minimal',
      intensity: 'gentle',
      noFloorTransitions: true,
    });
    expect(screen.getByText(/Fresh mix #1/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save to Jan 5' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save & Start' })).toBeEnabled();
  });

  it('prevents pinned or remaining floor drills from sneaking into saved workouts when Skip floor transitions is enabled', () => {
    // Pick a day whose default blocks include at least one floor-transition exercise.
    const dayWithFloor = PLAN_JAN_2027.find((d) =>
      d.blocks.some((b) =>
        b.exercises.some((s) => EXERCISES[s.exerciseByProfile['full-gym']]?.floorTransition),
      ),
    );
    expect(dayWithFloor).toBeDefined();
    const floorSlot = dayWithFloor!.blocks
      .flatMap((b) => b.exercises)
      .find((s) => EXERCISES[s.exerciseByProfile['full-gym']]?.floorTransition)!;
    const floorExerciseName = EXERCISES[floorSlot.exerciseByProfile['full-gym']].name;

    const store = createMemoryStore();
    const onBuildRemix = vi.fn((cfg, baseDay, current) =>
      buildRemixedWorkout(cfg, baseDay, current, { seed: 21 }),
    );
    const onNotify = vi.fn();

    render(
      <RemixView
        targetDate={dayWithFloor!.date}
        plan={PLAN_JAN_2027}
        archetypes={ARCHETYPES}
        exercises={EXERCISES}
        equipmentProfiles={EQUIPMENT_PROFILES}
        store={store}
        onBuildRemix={onBuildRemix}
        onNavigate={vi.fn()}
        onStartTimer={vi.fn()}
        onNotify={onNotify}
      />,
    );

    // Pin the floor drill first while Skip floor transitions is off.
    const pinFloorBtn = screen.getAllByRole('button', {
      name: `Pin ${floorExerciseName} during shuffle`,
    })[0];
    fireEvent.click(pinFloorBtn);
    expect(screen.getByText(/1 pinned/)).toBeInTheDocument();

    // Turning Skip floor transitions ON unpins the floor drill and gates Save & Save & Start.
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Skip floor transitions' }));
    expect(screen.queryByText(/1 pinned/)).not.toBeInTheDocument();
    expect(onNotify).toHaveBeenCalledWith(
      expect.stringMatching(/Unpinned 1 floor drill/i),
      'info',
    );
    expect(screen.getByText(/still in this preview/i)).toBeInTheDocument();
    const dayNum = Number.parseInt(dayWithFloor!.date.split('-')[2], 10);
    expect(screen.getByRole('button', { name: `Save to Jan ${dayNum}` })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save & Start' })).toBeDisabled();

    // Refuses re-pinning a floor drill while Skip floor transitions is ON.
    fireEvent.click(
      screen.getAllByRole('button', { name: `Pin ${floorExerciseName} during shuffle` })[0],
    );
    expect(screen.queryByText(/1 pinned/)).not.toBeInTheDocument();

    // Shuffle replaces floor drills; none remain in pinnedSlotIds or saved override.
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle session' }));
    expect(onBuildRemix.mock.calls[0][0].pinnedSlotIds).not.toContain(floorSlot.slotId);
    expect(screen.getByRole('button', { name: `Save to Jan ${dayNum}` })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: `Save to Jan ${dayNum}` }));
    expect(store.saveCustomOverride).toHaveBeenCalledTimes(1);
    const saved = (store.saveCustomOverride as ReturnType<typeof vi.fn>).mock.calls[0][0] as CustomDayOverride;
    for (const block of saved.remixedBlocks ?? []) {
      for (const slot of block.exercises) {
        expect(EXERCISES[slot.exerciseByProfile['full-gym']]?.floorTransition).toBe(false);
      }
    }
  });

  it('expands strictly one exercise demo at a time, updates demo on swap, and unmounts when timerOpen is true', () => {
    const target = findDayWithSwappableSlot();
    const store = createMemoryStore();
    const commonProps = {
      targetDate: target.date,
      plan: PLAN_JAN_2027,
      archetypes: ARCHETYPES,
      exercises: EXERCISES,
      equipmentProfiles: EQUIPMENT_PROFILES,
      store,
      onBuildRemix: (cfg: Parameters<typeof buildRemixedWorkout>[0], baseDay: Parameters<typeof buildRemixedWorkout>[1], current?: Parameters<typeof buildRemixedWorkout>[2]) =>
        buildRemixedWorkout(cfg, baseDay, current, { seed: 9 }),
      onNavigate: vi.fn(),
      onStartTimer: vi.fn(),
      onNotify: vi.fn(),
    };

    const { container, rerender } = render(<RemixView {...commonProps} timerOpen={false} />);
    expect(container.querySelectorAll('[data-exercise-id]').length).toBe(0);

    const blockLists = container.querySelectorAll('article ul button[aria-controls]');
    const expandButtons = Array.from(blockLists).filter(
      (btn) => !btn.getAttribute('aria-label')?.startsWith('Swap '),
    );
    expect(expandButtons.length).toBeGreaterThanOrEqual(2);

    fireEvent.click(expandButtons[0]);
    const demos1 = container.querySelectorAll('[data-exercise-id]');
    expect(demos1.length).toBe(1);

    // Expanding second row collapses the first
    fireEvent.click(expandButtons[1]);
    const demos2 = container.querySelectorAll('[data-exercise-id]');
    expect(demos2.length).toBe(1);
    expect(demos2[0].getAttribute('data-exercise-id')).not.toBe(
      demos1[0].getAttribute('data-exercise-id'),
    );

    // Expand target swappable row and swap its drill
    const targetTrigger = screen.getAllByRole('button', { name: new RegExp(target.exerciseName) })
      .find((el) => !el.getAttribute('aria-label')?.startsWith('Swap ') && !el.getAttribute('aria-label')?.startsWith('Pin '));
    expect(targetTrigger).toBeDefined();
    fireEvent.click(targetTrigger!);

    const demoBeforeSwap = container.querySelector('[data-exercise-id]');
    expect(demoBeforeSwap?.getAttribute('data-exercise-id')).toBe(target.defaultId);

    const swapBtn = screen.getAllByRole('button', { name: `Swap ${target.exerciseName}` })[0];
    fireEvent.click(swapBtn);
    const swapRegion = screen.getByRole('region', { name: `Swap alternatives for ${target.exerciseName}` });
    const swapOption = within(swapRegion).getAllByRole('button').find(
      (btn) => btn.textContent !== 'Done' && !btn.textContent?.startsWith('Use default'),
    );
    expect(swapOption).toBeDefined();
    fireEvent.click(swapOption!);

    const demoAfterSwap = container.querySelector('[data-exercise-id]');
    expect(demoAfterSwap).not.toBeNull();
    expect(demoAfterSwap?.getAttribute('data-exercise-id')).not.toBe(target.defaultId);

    // Opening the timer unmounts the inline demo from Remix
    rerender(<RemixView {...commonProps} timerOpen={true} />);
    expect(container.querySelectorAll('[data-exercise-id]').length).toBe(0);
  });

  it('resolves amber auto-swaps using resolveSlotExercise parity and pins exercises through shuffle', () => {
    const amberSlot = findDayWithGreenOnlySlot();
    const store = createMemoryStore({
      checkIns: {
        [amberSlot.date]: {
          date: amberSlot.date,
          tier: 'amber',
          updatedAt: '2027-01-01T08:00:00Z',
        },
      },
    });
    const { container } = render(
      <RemixView
        targetDate={amberSlot.date}
        plan={PLAN_JAN_2027}
        archetypes={ARCHETYPES}
        exercises={EXERCISES}
        equipmentProfiles={EQUIPMENT_PROFILES}
        store={store}
        onBuildRemix={(cfg, baseDay, current) => buildRemixedWorkout(cfg, baseDay, current, { seed: 3, checkInTier: 'amber' })}
        onNavigate={vi.fn()}
        onStartTimer={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    expect(screen.getByText(/Amber check-in logged/i)).toBeInTheDocument();
    const amberName = EXERCISES[amberSlot.amberId].name;
    expect(screen.getAllByText(amberName).length).toBeGreaterThan(0);

    const pinButtons = container.querySelectorAll<HTMLButtonElement>('button[aria-label^="Pin "]');
    fireEvent.click(pinButtons[0]);
    expect(screen.getByText(/1 pinned/)).toBeInTheDocument();
  });

  it('blocks Save & Start on a Red check-in day without announcing timer start', () => {
    const store = createMemoryStore({
      checkIns: {
        '2027-01-05': {
          date: '2027-01-05',
          tier: 'red',
          updatedAt: '2027-01-05T08:00:00Z',
        },
      },
    });
    const onStartTimer = vi.fn();
    const onNotify = vi.fn();
    render(
      <RemixView
        targetDate="2027-01-05"
        plan={PLAN_JAN_2027}
        archetypes={ARCHETYPES}
        exercises={EXERCISES}
        equipmentProfiles={EQUIPMENT_PROFILES}
        store={store}
        onBuildRemix={(cfg, baseDay, current) => buildRemixedWorkout(cfg, baseDay, current, { seed: 5 })}
        onNavigate={vi.fn()}
        onStartTimer={onStartTimer}
        onNotify={onNotify}
      />,
    );

    expect(screen.getByText(/Red check-in logged/i)).toBeInTheDocument();
    const saveStartBtn = screen.getByRole('button', { name: 'Save & Start' });
    expect(saveStartBtn).toBeDisabled();
    expect(onStartTimer).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Save to Jan 5' }));
    expect(store.saveCustomOverride).toHaveBeenCalledTimes(1);
    expect(onNotify).toHaveBeenCalledWith('Saved Steady Pulse remix to Jan 5.', 'safe');
  });

  it('supports Save & Start on non-red days, Open in Today, and Restore original confirmation', () => {
    const store = createMemoryStore({
      customOverrides: {
        '2027-01-05': {
          date: '2027-01-05',
          slotSwaps: {},
          intensity: 'gentle',
        },
      },
    });
    const onStartTimer = vi.fn();
    const onNavigate = vi.fn();
    render(
      <RemixView
        targetDate="2027-01-05"
        plan={PLAN_JAN_2027}
        archetypes={ARCHETYPES}
        exercises={EXERCISES}
        equipmentProfiles={EQUIPMENT_PROFILES}
        store={store}
        onBuildRemix={(cfg, baseDay, current) => buildRemixedWorkout(cfg, baseDay, current, { seed: 11 })}
        onNavigate={onNavigate}
        onStartTimer={onStartTimer}
        onNotify={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open in Today' }));
    expect(onNavigate).toHaveBeenCalledWith({ view: 'today', date: '2027-01-05' });

    fireEvent.click(screen.getByRole('button', { name: 'Save & Start' }));
    expect(onStartTimer).toHaveBeenCalledWith('2027-01-05');

    fireEvent.click(screen.getByRole('button', { name: 'Restore original' }));
    expect(screen.getByText('Restore original Jan 5?')).toBeInTheDocument();
  });

  it('deduplicates per-side/duration metadata and shows rightArmCue once on filmed expanded row', () => {
    const store = createMemoryStore();
    render(
      <RemixView
        targetDate="2027-01-01"
        plan={PLAN_JAN_2027}
        archetypes={ARCHETYPES}
        exercises={EXERCISES}
        equipmentProfiles={EQUIPMENT_PROFILES}
        store={store}
        onBuildRemix={(cfg, baseDay, current) => buildRemixedWorkout(cfg, baseDay, current, { seed: 13 })}
        onNavigate={vi.fn()}
        onStartTimer={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    expect(screen.getByText('12 min · Z2')).toBeInTheDocument();
    expect(screen.queryByText(/720s/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/45s per leg · 15s rest/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/45s per side · 10s rest/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/90s \/ 10s rest · each side/)).not.toBeInTheDocument();
    expect(screen.queryByText(/90s \/ 15s rest · each side/)).not.toBeInTheDocument();

    const calfTrigger = screen
      .getAllByRole('button', { name: /Standing Wall Calf Stretch/i })
      .find(
        (el) =>
          !el.getAttribute('aria-label')?.startsWith('Swap ') &&
          !el.getAttribute('aria-label')?.startsWith('Pin '),
      );
    expect(calfTrigger).toBeDefined();
    fireEvent.click(calfTrigger!);

    const rightArmCue = EXERCISES['mo-calf-wall'].rightArmCue;
    expect(screen.getAllByText(new RegExp(rightArmCue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).length).toBe(1);
  });

  it('anchors a newly expanded Remix row heading below the sticky header when above fold and honors reduced motion', async () => {
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    const origRaf = window.requestAnimationFrame;
    window.requestAnimationFrame = (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    };

    try {
      const store = createMemoryStore();
      const { container } = render(
        <RemixView
          targetDate="2027-01-01"
          plan={PLAN_JAN_2027}
          archetypes={ARCHETYPES}
          exercises={EXERCISES}
          equipmentProfiles={EQUIPMENT_PROFILES}
          store={store}
          onBuildRemix={(cfg, baseDay, current) => buildRemixedWorkout(cfg, baseDay, current, { seed: 19 })}
          onNavigate={vi.fn()}
          onStartTimer={vi.fn()}
          onNotify={vi.fn()}
        />,
      );

      const rows = container.querySelectorAll<HTMLElement>('[data-expanded]');
      expect(rows.length).toBeGreaterThanOrEqual(2);
      // Simulate row scrolled above the sticky mobile header after tall row above collapses
      vi.spyOn(rows[1], 'getBoundingClientRect').mockReturnValue({
        top: -40,
        bottom: 180,
        left: 0,
        right: 350,
        width: 350,
        height: 220,
        x: 0,
        y: -40,
        toJSON: () => ({}),
      });

      const trigger = rows[1].querySelector<HTMLButtonElement>('button[aria-controls]');
      expect(trigger).not.toBeNull();
      fireEvent.click(trigger!);

      expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
    } finally {
      window.matchMedia = origMatchMedia;
      window.requestAnimationFrame = origRaf;
    }
  });
});

describe('SafetyView Wrist check refined UI', () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('leads with Wrist check, visible stop signs, disclaimer, and zero autoplay videos', () => {
    const store = createMemoryStore();
    const { container } = render(
      <SafetyView
        safetyGuide={SAFETY_GUIDE}
        activeDate="2027-01-05"
        store={store}
        progress={SAMPLE_PROGRESS}
        equipmentProfiles={EQUIPMENT_PROFILES}
        onNavigate={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Wrist check');
    expect(
      screen.getByText('Keep your guard on. Stop for pain, swelling, numbness or tingling.'),
    ).toBeInTheDocument();
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelectorAll('[style]').length).toBe(0);

    const stopPanel = screen.getByRole('complementary', { name: 'Stop signs' });
    expect(stopPanel.textContent).toMatch(/Pain/);
    expect(stopPanel.textContent).toMatch(/Swelling/);
    expect(stopPanel.textContent).toMatch(/Tingling/);
    expect(stopPanel.textContent).toMatch(/Numbness/);
    expect(stopPanel.textContent).toMatch(/Urgent symptoms/i);
    expect(stopPanel.textContent).toMatch(/Brace stays on/i);
    expect(stopPanel.textContent).toMatch(/clinician/i);

    expect(screen.getByText(SAFETY_GUIDE.disclaimer)).toBeInTheDocument();
  });

  it('handles check-in tiers, on-demand note & history, and rest-day logging', () => {
    const store = createMemoryStore({
      checkIns: {
        '2027-01-04': {
          date: '2027-01-04',
          tier: 'green',
          note: 'Felt calm after walk',
          updatedAt: '2027-01-04T08:00:00Z',
        },
      },
    });
    const onNavigate = vi.fn();
    const onNotify = vi.fn();
    const { rerender } = render(
      <SafetyView
        safetyGuide={SAFETY_GUIDE}
        activeDate="2027-01-05"
        store={store}
        progress={SAMPLE_PROGRESS}
        equipmentProfiles={EQUIPMENT_PROFILES}
        onNavigate={onNavigate}
        onNotify={onNotify}
      />,
    );

    // Note and history collapsed by default
    expect(screen.queryByPlaceholderText(/Slight stiffness/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /History \(1\)/ }));
    expect(screen.getByText('Felt calm after walk')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Add a note/ }));
    expect(screen.getByLabelText('Optional short note')).toBeInTheDocument();

    // Amber flow
    fireEvent.click(screen.getByRole('button', { name: /Amber: Tired, no wrist symptoms/i }));
    expect(screen.getByRole('status').textContent).toMatch(
      /not exercise clearance.*Stop and seek clinician advice for any new or worsening wrist symptoms/i,
    );
    fireEvent.click(screen.getByRole('button', { name: /Remix in Gentle mode/i }));
    expect(store.setIntensity).toHaveBeenCalledWith('gentle');
    expect(onNavigate).toHaveBeenCalledWith({ view: 'remix', date: '2027-01-05' });

    // Red flow + rest day log
    fireEvent.click(screen.getByRole('button', { name: /Red: Pain, swelling/i }));
    const restBtn = screen.getByRole('button', { name: /Log Guilt-Free Rest Day/i });
    fireEvent.click(restBtn);
    expect(store.toggleRestProtected).toHaveBeenCalledWith('2027-01-05');

    rerender(
      <SafetyView
        safetyGuide={SAFETY_GUIDE}
        activeDate="2027-01-05"
        store={store}
        progress={SAMPLE_PROGRESS}
        equipmentProfiles={EQUIPMENT_PROFILES}
        onNavigate={onNavigate}
        onNotify={onNotify}
      />,
    );
    expect(screen.getByRole('button', { name: /Rest day logged/i })).toBeInTheDocument();
  });

  it('renders consistent stop-for-symptoms guidance for both data-loaded and fallback check-in options', () => {
    const store = createMemoryStore();
    const { rerender } = render(
      <SafetyView
        safetyGuide={SAFETY_GUIDE}
        activeDate="2027-01-05"
        store={store}
        progress={SAMPLE_PROGRESS}
        equipmentProfiles={EQUIPMENT_PROFILES}
        onNavigate={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    // Data-loaded green option frames check-in as comfort, not medical clearance.
    fireEvent.click(screen.getByRole('button', { name: /Green: Feels comfortable/i }));
    const greenStatus = screen.getByRole('status').textContent ?? '';
    expect(greenStatus).toMatch(/not medical clearance/i);
    expect(greenStatus).toMatch(/Stop and seek clinician advice for any new or worsening wrist symptoms/i);

    // Cross-education copy qualifies benefits without promising "no permanent imbalance".
    expect(SAFETY_GUIDE.crossEducation.mythBuster.toLowerCase()).not.toContain(
      'no permanent imbalance',
    );
    expect(SAFETY_GUIDE.crossEducation.mythBuster).toMatch(/may help maintain some strength/i);

    // Data-loaded swellingTips must not instruct switching to another exercise when throbbing starts.
    expect(SAFETY_GUIDE.swellingTips.join(' ').toLowerCase()).not.toContain(
      'switch straight to a seated bike',
    );
    expect(SAFETY_GUIDE.swellingTips.join(' ')).toMatch(/stop the session.*leave the brace as prescribed/i);

    // Fallback guidance (empty checkInGuidance array) matches data-loaded Amber copy without contradictions.
    rerender(
      <SafetyView
        safetyGuide={{ ...SAFETY_GUIDE, checkInGuidance: [] }}
        activeDate="2027-01-05"
        store={store}
        progress={SAMPLE_PROGRESS}
        equipmentProfiles={EQUIPMENT_PROFILES}
        onNavigate={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Amber: Tired, no wrist symptoms/i }));
    const amberStatus = screen.getByRole('status').textContent ?? '';
    expect(amberStatus).toMatch(/not exercise clearance/i);
    expect(amberStatus).toMatch(/Stop and seek clinician advice/i);
    expect(amberStatus).toMatch(/leave the brace as prescribed/i);
    const tierGroupText = (
      screen.getByRole('group', { name: 'Right wrist comfort tier' }).textContent ?? ''
    ).toLowerCase();
    expect(tierGroupText).not.toContain('slight puffiness');
    expect(tierGroupText).not.toContain('soreness');
  });

  it('preserves all disclosure sections, movement category filters, and opens Brace care from stop signs', () => {
    const store = createMemoryStore();
    const { container } = render(
      <SafetyView
        safetyGuide={SAFETY_GUIDE}
        activeDate="2027-01-05"
        store={store}
        progress={SAMPLE_PROGRESS}
        equipmentProfiles={EQUIPMENT_PROFILES}
        onNavigate={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    const summaries = Array.from(container.querySelectorAll('details > summary')).map((s) =>
      s.textContent ?? '',
    );
    expect(summaries.some((t) => t.includes('Movement guide'))).toBe(true);
    expect(summaries.some((t) => t.includes('One-handed setup'))).toBe(true);
    expect(summaries.some((t) => t.includes('Brace care'))).toBe(true);
    expect(summaries.some((t) => t.includes('Why train the left side?'))).toBe(true);
    expect(summaries.some((t) => t.includes('Progress & local data'))).toBe(true);

    // Filter inside Green vs Hard No
    const filterGroup = screen.getByRole('group', {
      name: 'Filter movement comparison by category',
    });
    fireEvent.click(within(filterGroup).getByRole('button', { name: 'Cardio' }));
    expect(within(filterGroup).getByRole('button', { name: 'Cardio' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Stop signs jump button opens Brace care disclosure
    const braceCare = container.querySelector<HTMLDetailsElement>('#safety-brace-care');
    expect(braceCare).not.toBeNull();
    expect(braceCare!.open).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Full stop signs & brace care/i }));
    expect(braceCare!.open).toBe(true);

    // Small integrated still inside Brace care, no video
    const img = braceCare!.querySelector('img');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toContain('safety-playbook.webp');
    expect(braceCare!.querySelector('video')).toBeNull();

    // Data portability buttons preserved
    expect(screen.getByRole('button', { name: 'Export Progress JSON' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import Progress JSON' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset All Local Progress' })).toBeInTheDocument();
  });
});
