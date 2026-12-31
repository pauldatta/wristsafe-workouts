import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExerciseDemoAsset } from '../data/exerciseDemos';

const EXCLUDED_MACHINES = new Set<string>([
  'lb-cable-kickback-opt',
  'lb-leg-ext-opt',
  'lb-leg-curl-opt',
  'ub-lh-cable-press',
  'ub-lh-cable-row',
  'ub-lh-pulldown',
  'ub-lh-face-pull',
  'ub-lh-tri-pushdown',
  'co-pallof-lh',
  'co-woodchop-lh',
  'ca-incline-walk',
  'ca-bike-upright',
  'ca-elliptical',
]);

vi.mock('../data/exerciseDemos', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../data/exerciseDemos')>();
  return {
    ...actual,
    getExerciseDemo(id: string): ExerciseDemoAsset | undefined {
      if (
        typeof id !== 'string' ||
        id.length === 0 ||
        EXCLUDED_MACHINES.has(id) ||
        !actual.ELIGIBLE_DEMO_EXERCISE_IDS.has(id)
      ) {
        return undefined;
      }
      return {
        videoFile: `demos/${id}.mp4`,
        posterFile: `demos/${id}.webp`,
      };
    },
  };
});

import { App } from '../App';
import { TimerOverlay } from '../components/timer/TimerOverlay';
import { EXERCISES, PLAN_JAN_2027 } from '../data/planJan2027';
import type { ActiveTimerSnapshot } from '../types/store';
import type { Exercise, TimerStep } from '../types/workout';

class MockAudioParam {
  setValueAtTime() {
    return this;
  }
  linearRampToValueAtTime() {
    return this;
  }
  exponentialRampToValueAtTime() {
    return this;
  }
}

class MockAudioNode {
  connect() {
    return this;
  }
  disconnect() {}
}

class MockOscillatorNode extends MockAudioNode {
  type: OscillatorType = 'sine';
  frequency = new MockAudioParam();
  start() {}
  stop() {}
}

class MockGainNode extends MockAudioNode {
  gain = new MockAudioParam();
}

class MockAudioContext {
  state: AudioContextState = 'running';
  currentTime = 0;
  destination = new MockAudioNode();
  createOscillator() {
    return new MockOscillatorNode();
  }
  createGain() {
    return new MockGainNode();
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  close() {
    this.state = 'closed';
    return Promise.resolve();
  }
}

let reducedMotionMatches = false;

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? reducedMotionMatches : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function findFirstDayWithSlot(
  predicate: (info: {
    date: string;
    slotId: string;
    fullGymEx: Exercise;
    compactEx: Exercise;
    homeEx: Exercise;
  }) => boolean,
) {
  for (const day of PLAN_JAN_2027) {
    for (const block of day.blocks) {
      for (const slot of block.exercises) {
        const fullGymEx = EXERCISES[slot.exerciseByProfile['full-gym']];
        const compactEx = EXERCISES[slot.exerciseByProfile['compact-studio']];
        const homeEx = EXERCISES[slot.exerciseByProfile['home-minimal']];
        if (!fullGymEx || !compactEx || !homeEx) {
          continue;
        }
        if (predicate({ date: day.date, slotId: slot.slotId, fullGymEx, compactEx, homeEx })) {
          return { date: day.date, day, block, slot, fullGymEx, compactEx, homeEx };
        }
      }
    }
  }
  throw new Error('Matching slot not found in PLAN_JAN_2027');
}

function buildSnapshot(
  steps: readonly TimerStep[],
  stepIndex: number,
  status: ActiveTimerSnapshot['status'] = 'running',
): ActiveTimerSnapshot {
  const currentStep = steps[stepIndex] ?? null;
  const nextStep = steps[stepIndex + 1] ?? null;
  const totalDurationSec = steps.reduce((sum, s) => sum + s.durationSec, 0);
  const totalElapsedSec = steps.slice(0, stepIndex).reduce((sum, s) => sum + s.durationSec, 0);
  return {
    date: '2027-01-01',
    status,
    isOpen: true,
    stepIndex,
    totalSteps: steps.length,
    stepRemainingSec: currentStep?.durationSec ?? 0,
    stepDurationSec: currentStep?.durationSec ?? 1,
    totalElapsedSec,
    totalDurationSec,
    wakeLockActive: false,
    currentStep,
    nextStep,
  };
}

beforeAll(() => {
  configure({ defaultHidden: true });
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
  if (typeof HTMLMediaElement !== 'undefined') {
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
    HTMLMediaElement.prototype.pause = vi.fn();
    HTMLMediaElement.prototype.load = vi.fn();
  }
  Object.defineProperty(window, 'AudioContext', {
    writable: true,
    configurable: true,
    value: MockAudioContext,
  });
  if (typeof Element !== 'undefined') {
    Element.prototype.scrollIntoView = vi.fn();
  }
});

beforeEach(() => {
  reducedMotionMatches = false;
  mockMatchMedia();
  window.localStorage.clear();
  window.location.hash = '';
  document.documentElement.removeAttribute('data-theme');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('TodayView inline exercise demos', () => {
  it('shows the Jan 1 intro hero loop only when idle and unmounts it whenever a drill is selected', () => {
    window.location.hash = '#/today/2027-01-01';
    const { container } = render(<App />);

    // Jan 1 idle: intro cover may show hero-loop.mp4; no drill expanded.
    const heroVideo = container.querySelector<HTMLVideoElement>('video');
    expect(heroVideo?.getAttribute('src') ?? '').toContain('hero-loop.mp4');
    expect(container.querySelector('[data-expanded="true"]')).toBeNull();
    const completionCard = container.querySelector('[aria-labelledby="completion-heading"]');
    expect(completionCard?.textContent).not.toMatch(/\b0%\s*right wrist load\b/i);
    expect(completionCard?.textContent).not.toMatch(/\bzero right wrist load\b/i);
    const exerciseCards = Array.from(container.querySelectorAll('article[data-slot-id]'));
    expect(exerciseCards.length).toBeGreaterThan(0);
    for (const card of exerciseCards) {
      expect(card.textContent).not.toMatch(/\b0%\s*right wrist load\b/i);
      expect(card.textContent).not.toMatch(/\bzero right wrist load\b/i);
    }

    // Selecting any drill unmounts hero-loop.mp4 and mounts only that drill's demo.
    const firstNonMachineCard = exerciseCards.find(
      (el) => !EXCLUDED_MACHINES.has(el.getAttribute('data-exercise-id') ?? ''),
    )!;
    fireEvent.click(firstNonMachineCard.querySelector<HTMLButtonElement>('h3 button')!);
    expect(container.querySelector('video[src*="hero-loop"]')).toBeNull();
    expect(container.querySelectorAll('video').length).toBe(1);
    expect(firstNonMachineCard.querySelectorAll('video').length).toBe(1);
  });

  it('expands a single active card inline on name, row surface, or Cues click and keeps check/swap separate', () => {
    const firstNonMachine = findFirstDayWithSlot(
      ({ fullGymEx }) => !EXCLUDED_MACHINES.has(fullGymEx.id),
    );
    window.location.hash = `#/today/${firstNonMachine.date}`;
    const { container } = render(<App />);

    const cards = Array.from(
      container.querySelectorAll<HTMLElement>('article[data-slot-id]'),
    ).filter((el) => !EXCLUDED_MACHINES.has(el.getAttribute('data-exercise-id') ?? ''));
    expect(cards.length).toBeGreaterThanOrEqual(2);

    const firstCard = cards[0];
    const secondCard = cards[1];
    const firstId = firstCard.getAttribute('data-exercise-id')!;
    const secondId = secondCard.getAttribute('data-exercise-id')!;

    // 1. Clicking exercise name expands inline demo.
    const firstHeadingBtn = firstCard.querySelector<HTMLButtonElement>('h3 button')!;
    fireEvent.click(firstHeadingBtn);
    expect(firstCard).toHaveAttribute('data-expanded', 'true');
    expect(firstHeadingBtn).toHaveAttribute('aria-expanded', 'true');
    expect(firstCard.querySelector(`figure[data-exercise-id="${firstId}"]`)).not.toBeNull();
    expect(container.querySelectorAll('video').length).toBe(1);
    expect(within(firstCard).getByText('More details')).toBeInTheDocument();

    // 2. Clicking completion check button does NOT collapse the card.
    const checkBtn = firstCard.querySelector<HTMLButtonElement>('button[aria-label^="Mark "]')!;
    fireEvent.click(checkBtn);
    expect(checkBtn).toHaveAttribute('aria-pressed', 'true');
    expect(firstCard).toHaveAttribute('data-expanded', 'true');

    // 3. Clicking the second card's main row surface collapses the first and shows only the second demo.
    const secondPrescription = secondCard.querySelector<HTMLElement>('p')!;
    fireEvent.click(secondPrescription);
    expect(firstCard).toHaveAttribute('data-expanded', 'false');
    expect(secondCard).toHaveAttribute('data-expanded', 'true');
    expect(secondCard.querySelector(`figure[data-exercise-id="${secondId}"]`)).not.toBeNull();
    expect(container.querySelectorAll('figure[data-exercise-id]').length).toBe(1);
    expect(container.querySelectorAll('video').length).toBe(1);

    // 4. Clicking Form on the already-expanded filmed card collapses it (zero exercise demo players remain).
    const secondFormBtn = secondCard.querySelector<HTMLButtonElement>(
      'button[aria-label^="Form demo for "]',
    )!;
    expect(secondFormBtn).toHaveTextContent('Form');
    fireEvent.click(secondFormBtn);
    expect(secondCard).toHaveAttribute('data-expanded', 'false');
    expect(container.querySelectorAll('figure[data-exercise-id]').length).toBe(0);
    expect(secondCard.querySelectorAll('video').length).toBe(0);
  });

  it('updates the expanded inline demo immediately on swap, equipment switch, amber check-in, and resets on navigation', () => {
    const target = findFirstDayWithSlot(
      ({ fullGymEx, homeEx }) =>
        !EXCLUDED_MACHINES.has(fullGymEx.id) &&
        !EXCLUDED_MACHINES.has(homeEx.id) &&
        fullGymEx.id !== homeEx.id &&
        fullGymEx.swapPool.length > 0,
    );
    window.location.hash = `#/today/${target.date}`;
    const { container } = render(<App />);

    const getSlotCard = () =>
      container.querySelector<HTMLElement>(`article[data-slot-id="${target.slot.slotId}"]`)!;

    // Expand target slot.
    fireEvent.click(getSlotCard().querySelector<HTMLButtonElement>('h3 button')!);
    expect(getSlotCard().querySelector(`figure[data-exercise-id="${target.fullGymEx.id}"]`)).not.toBeNull();

    // Open swap sheet via separate Swap button (keeps expanded state intact).
    const swapBtn = getSlotCard().querySelector<HTMLButtonElement>('button[aria-label^="Swap "]')!;
    fireEvent.click(swapBtn);
    const dialog = screen.getByRole('dialog', { name: /Swap exercise/i });
    const swapOption = within(dialog)
      .getAllByRole('button')
      .find(
        (btn) =>
          btn.getAttribute('aria-label') !== 'Close swap sheet' &&
          btn.getAttribute('aria-current') !== 'true',
      )!;
    fireEvent.click(swapOption);

    const swappedId = getSlotCard().getAttribute('data-exercise-id')!;
    expect(swappedId).not.toBe(target.fullGymEx.id);
    expect(getSlotCard()).toHaveAttribute('data-expanded', 'true');
    const swappedDemo = getSlotCard().querySelector<HTMLElement>('[data-exercise-id]');
    expect(swappedDemo?.getAttribute('data-exercise-id')).toBe(swappedId);

    // Switch equipment profile to Home -> resolved exercise updates (or restores home default if swap is incompatible).
    const equipGroup = screen.getByRole('group', { name: 'Equipment profile' });
    fireEvent.click(within(equipGroup).getByRole('button', { name: 'Home' }));
    const homeResolvedId = getSlotCard().getAttribute('data-exercise-id')!;
    expect(getSlotCard()).toHaveAttribute('data-expanded', 'true');
    expect(
      getSlotCard().querySelector(`[data-exercise-id="${homeResolvedId}"][data-variant="card"]`),
    ).not.toBeNull();

    // Navigate to next day -> expanded state resets.
    fireEvent.click(screen.getByRole('button', { name: /Next day/i }));
    expect(container.querySelector('[data-expanded="true"]')).toBeNull();
    expect(container.querySelectorAll('video').length).toBe(0);
  });

  it('auto-swaps green-only drills on amber check-in and reflects the amber exercise demo', () => {
    const amberTarget = findFirstDayWithSlot(
      ({ fullGymEx }) =>
        !EXCLUDED_MACHINES.has(fullGymEx.id) &&
        Boolean(fullGymEx.amberSwapId) &&
        (fullGymEx.braceComfortTier === 'green-only' || fullGymEx.greenOnly === true) &&
        Boolean(EXERCISES[fullGymEx.amberSwapId!]?.profiles.includes('full-gym')),
    );
    window.location.hash = `#/today/${amberTarget.date}`;
    const { container } = render(<App />);

    const getCard = () =>
      container.querySelector<HTMLElement>(`article[data-slot-id="${amberTarget.slot.slotId}"]`)!;

    fireEvent.click(getCard().querySelector<HTMLButtonElement>('h3 button')!);
    expect(getCard().getAttribute('data-exercise-id')).toBe(amberTarget.fullGymEx.id);

    const checkInGroup = screen.getByRole('group', { name: 'Right wrist comfort today' });
    fireEvent.click(within(checkInGroup).getByRole('button', { name: 'Tired' }));

    expect(getCard().getAttribute('data-exercise-id')).toBe(amberTarget.fullGymEx.amberSwapId);
    expect(
      getCard().querySelector(
        `[data-exercise-id="${amberTarget.fullGymEx.amberSwapId}"][data-variant="card"]`,
      ),
    ).not.toBeNull();
  });

  it('renders text-only fallback and keeps Cues button label for machine cards', () => {
    const machineTarget = findFirstDayWithSlot(({ fullGymEx }) =>
      EXCLUDED_MACHINES.has(fullGymEx.id),
    );
    window.location.hash = `#/today/${machineTarget.date}`;
    const { container } = render(<App />);

    const card = container.querySelector<HTMLElement>(
      `article[data-slot-id="${machineTarget.slot.slotId}"]`,
    )!;
    const cuesBtn = card.querySelector<HTMLButtonElement>('button[aria-label^="Coaching cues for "]')!;
    expect(cuesBtn).toHaveTextContent('Cues');
    fireEvent.click(card.querySelector<HTMLButtonElement>('h3 button')!);

    const textDemo = card.querySelector<HTMLElement>('[data-demo-state="text-only"]');
    expect(textDemo).not.toBeNull();
    expect(card.querySelector('video')).toBeNull();
    expect(card.querySelector('img')).toBeNull();
  });

  it('formats per-side timed intervals as per-side duration instead of ambiguous total', () => {
    const calfDay = PLAN_JAN_2027.find((d) =>
      d.blocks.some((b) =>
        b.exercises.some((s) => s.exerciseByProfile['full-gym'] === 'mo-calf-wall'),
      ),
    )!;
    window.location.hash = `#/today/${calfDay.date}`;
    const { container } = render(<App />);

    const card = container.querySelector<HTMLElement>('article[data-exercise-id="mo-calf-wall"]')!;
    expect(card.textContent).toMatch(/45s per leg/i);
    expect(card.textContent).not.toMatch(/1m 30s work.*each side/i);
  });

  it('conditionally scrolls clipped expanded card headings into view while honoring reduced motion', () => {
    const firstNonMachine = findFirstDayWithSlot(
      ({ fullGymEx }) => !EXCLUDED_MACHINES.has(fullGymEx.id),
    );
    window.location.hash = `#/today/${firstNonMachine.date}`;
    const rafSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        cb(0);
        return 1;
      });
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;

    const { container } = render(<App />);
    const card = container.querySelector<HTMLElement>(
      `article[data-slot-id="${firstNonMachine.slot.slotId}"]`,
    )!;
    // Simulate card clipped above sticky mobile header (top: -61).
    vi.spyOn(card, 'getBoundingClientRect').mockReturnValue({
      top: -61,
      bottom: 220,
      left: 0,
      right: 375,
      width: 375,
      height: 281,
      x: 0,
      y: -61,
      toJSON: () => ({}),
    });

    fireEvent.click(card.querySelector<HTMLButtonElement>('h3 button')!);
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });

    // Under reduced motion, scroll behavior switches to 'auto'.
    scrollSpy.mockClear();
    reducedMotionMatches = true;
    mockMatchMedia();
    fireEvent.click(card.querySelector<HTMLButtonElement>('h3 button')!); // collapse
    fireEvent.click(card.querySelector<HTMLButtonElement>('h3 button')!); // re-expand
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
    rafSpy.mockRestore();
  });
});

describe('TimerOverlay synchronized demos & single active player rule', () => {
  it('unmounts Today demo when Timer opens and restores only after Hide', () => {
    const firstNonMachine = findFirstDayWithSlot(
      ({ fullGymEx }) => !EXCLUDED_MACHINES.has(fullGymEx.id),
    );
    window.location.hash = `#/today/${firstNonMachine.date}`;
    const { container } = render(<App />);

    const card = container.querySelector<HTMLElement>(
      `article[data-slot-id="${firstNonMachine.slot.slotId}"]`,
    )!;
    fireEvent.click(card.querySelector<HTMLButtonElement>('h3 button')!);
    expect(card.querySelector('[data-variant="card"]')).not.toBeNull();

    // Open TimerOverlay.
    const startBtns = screen.getAllByRole('button', { name: /Start 45-Min Timer/i });
    fireEvent.click(startBtns[0]);

    // Today's ExerciseDemo AND hero loop MUST be unmounted while TimerOverlay is open.
    expect(card.querySelector('[data-variant="card"]')).toBeNull();
    expect(container.querySelector('video[src*="hero-loop"]')).toBeNull();
    expect(container.querySelectorAll('video').length).toBeLessThanOrEqual(1);
    expect(container.querySelector('video[src*="ambient-flow"]')).toBeNull();

    // Minimize timer -> Today's card demo returns.
    const timerDialog = screen.getByRole('dialog');
    fireEvent.click(within(timerDialog).getByRole('button', { name: 'Minimize timer' }));
    expect(card.querySelector('[data-variant="card"]')).not.toBeNull();
    expect(container.querySelectorAll('video').length).toBe(1);
  });

  it('follows work -> rest -> machine -> transition steps cleanly with no lingering previous demo or ambient video', () => {
    const movementEx = EXERCISES['mo-calf-wall'];
    const machineEx = EXERCISES['ca-incline-walk'];
    const steps: TimerStep[] = [
      {
        index: 0,
        blockId: 'b1',
        blockLabel: 'Warm-up',
        blockKind: 'warmup',
        phase: 'work',
        title: movementEx.shortName,
        durationSec: 45,
        hrZone: 2,
        exerciseId: movementEx.id,
        rightArmCue: movementEx.rightArmCue,
      },
      {
        index: 1,
        blockId: 'b1',
        blockLabel: 'Warm-up',
        blockKind: 'warmup',
        phase: 'rest',
        title: 'Rest & reset',
        durationSec: 15,
        hrZone: 1,
        exerciseId: movementEx.id,
      },
      {
        index: 2,
        blockId: 'b2',
        blockLabel: 'Cardio',
        blockKind: 'steady-cardio',
        phase: 'steady',
        title: machineEx.shortName,
        durationSec: 300,
        hrZone: 3,
        exerciseId: machineEx.id,
        rightArmCue: machineEx.rightArmCue,
      },
      {
        index: 3,
        blockId: 'b2',
        blockLabel: 'Cardio',
        blockKind: 'steady-cardio',
        phase: 'transition',
        title: 'Up next: Strength',
        durationSec: 30,
        hrZone: 1,
        exerciseId: movementEx.id,
      },
    ];

    const noop = () => {};
    const renderTimer = (index: number, status: ActiveTimerSnapshot['status']) => (
      <TimerOverlay
        open
        workoutTitle="Test Session"
        steps={steps}
        snapshot={buildSnapshot(steps, index, status)}
        muted
        isDayCompleted={false}
        exercises={EXERCISES}
        onTogglePlay={noop}
        onSkipNext={noop}
        onSkipPrev={noop}
        onAdjustSeconds={noop}
        onToggleMute={noop}
        onMinimize={noop}
        onEndTimer={noop}
        onCompleteAndClose={noop}
      />
    );

    const { container, rerender } = render(renderTimer(0, 'running'));

    // Movement step shows active ExerciseDemo playing; zero ambient video.
    const activeDemo = container.querySelector<HTMLElement>('[data-variant="timer"]');
    expect(activeDemo).not.toBeNull();
    expect(activeDemo).toHaveAttribute('data-exercise-id', 'mo-calf-wall');
    expect(activeDemo).toHaveAttribute('data-demo-state', 'playing');
    expect(container.querySelectorAll('video').length).toBe(1);
    expect(container.querySelector('video[src*="ambient-flow"]')).toBeNull();
    // Guard cue appears once (inside ExerciseDemo caption), not duplicated in infoColumn.
    const guardMatches = screen.getAllByText(movementEx.rightArmCue);
    expect(guardMatches.length).toBe(1);

    // Pause synchronizes demo immediately.
    rerender(renderTimer(0, 'paused'));
    expect(container.querySelector('[data-variant="timer"]')).toHaveAttribute(
      'data-demo-state',
      'paused',
    );

    // Rest step MUST unmount previous demo completely even if exerciseId is present on step.
    rerender(renderTimer(1, 'running'));
    expect(container.querySelector('[data-variant="timer"]')).toBeNull();
    expect(container.querySelectorAll('video').length).toBe(0);

    // Machine step shows quiet text setup cues, NO video, NO previous demo.
    rerender(renderTimer(2, 'running'));
    expect(container.querySelector('[data-variant="timer"]')).toBeNull();
    expect(container.querySelectorAll('video').length).toBe(0);
    expect(screen.getByLabelText('Setup and form cues')).toHaveTextContent(machineEx.setupTip);

    // Transition step shows no demo and no machine cue card.
    rerender(renderTimer(3, 'running'));
    expect(container.querySelector('[data-variant="timer"]')).toBeNull();
    expect(screen.queryByLabelText('Setup and form cues')).toBeNull();
    expect(container.querySelectorAll('video').length).toBe(0);
  });

  it('labels per-leg current side, switch-legs Up next, and single-side example note in TimerOverlay', () => {
    const calfEx = EXERCISES['mo-calf-wall'];
    const steps: TimerStep[] = [
      {
        index: 0,
        blockId: 'cd',
        blockLabel: 'Cooldown',
        blockKind: 'cooldown',
        phase: 'work',
        title: calfEx.shortName,
        subtitle: 'Left leg · 45s / side · RPE 1 to 2',
        durationSec: 45,
        hrZone: 1,
        exerciseId: calfEx.id,
        slotId: 'slot-calf',
        rightArmCue: calfEx.rightArmCue,
      },
      {
        index: 1,
        blockId: 'cd',
        blockLabel: 'Cooldown',
        blockKind: 'cooldown',
        phase: 'work',
        title: calfEx.shortName,
        subtitle: 'Right leg · 45s / side · RPE 1 to 2',
        durationSec: 45,
        hrZone: 1,
        exerciseId: calfEx.id,
        slotId: 'slot-calf',
        rightArmCue: calfEx.rightArmCue,
      },
    ];
    const noop = () => {};
    render(
      <TimerOverlay
        open
        workoutTitle="Test Session"
        steps={steps}
        snapshot={buildSnapshot(steps, 0, 'running')}
        muted
        isDayCompleted={false}
        exercises={EXERCISES}
        onTogglePlay={noop}
        onSkipNext={noop}
        onSkipPrev={noop}
        onAdjustSeconds={noop}
        onToggleMute={noop}
        onMinimize={noop}
        onEndTimer={noop}
        onCompleteAndClose={noop}
      />,
    );

    expect(screen.getByText('Left leg')).toBeInTheDocument();
    expect(screen.getByText(/Switch legs · Right leg/i)).toBeInTheDocument();
    expect(screen.getByText(/Example side shown/i)).toBeInTheDocument();
    expect(screen.getAllByText(calfEx.rightArmCue).length).toBe(1);
  });

  it('honors prefers-reduced-motion by showing poster still without autoplaying video', () => {
    reducedMotionMatches = true;
    mockMatchMedia();

    const firstNonMachine = findFirstDayWithSlot(
      ({ fullGymEx }) => !EXCLUDED_MACHINES.has(fullGymEx.id),
    );
    window.location.hash = `#/today/${firstNonMachine.date}`;
    const { container } = render(<App />);

    // Idle hero loop also honors reduced motion.
    expect(container.querySelector('video')).toBeNull();

    const card = container.querySelector<HTMLElement>(
      `article[data-slot-id="${firstNonMachine.slot.slotId}"]`,
    )!;
    fireEvent.click(card.querySelector<HTMLButtonElement>('h3 button')!);

    const demo = card.querySelector<HTMLElement>('[data-variant="card"]');
    expect(demo).not.toBeNull();
    expect(demo).toHaveAttribute('data-demo-state', 'still');
    expect(card.querySelector('video')).toBeNull();
    expect(card.querySelector('img')).not.toBeNull();

    // Explicit Play on demand is available for reduced-motion users.
    const playBtn = within(demo!).getByRole('button', { name: /Play form demo:/i });
    fireEvent.click(playBtn);
    expect(card.querySelector('video')).not.toBeNull();
  });
});
