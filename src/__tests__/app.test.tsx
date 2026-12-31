import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { EXERCISES, PLAN_JAN_2027 } from '../data/planJan2027';
import {
  createDefaultAppState,
  MAX_STORAGE_BYTES,
  parseImportAppState,
  serializeAppState,
  STATE_STORAGE_KEY,
} from '../utils/storageValidation';

const RAW_SRC_FILES = import.meta.glob<string>(
  ['../**/*.{ts,tsx,js,css}', '!../**/__tests__/**'],
  { query: '?raw', import: 'default', eager: true },
);
const RAW_ROOT_FILES = import.meta.glob<string>(
  ['../../index.html', '../../public/theme-init.js', '../../public/favicon.svg'],
  { query: '?raw', import: 'default', eager: true },
);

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

function assertZeroInlineStyles(container: HTMLElement): void {
  expect(container.querySelectorAll('[style]').length).toBe(0);
  expect(document.querySelectorAll('[style]').length).toBe(0);
}

function findDayWithGreenOnlyExercise(): { date: string; exerciseName: string } {
  for (const day of PLAN_JAN_2027) {
    for (const block of day.blocks) {
      for (const slot of block.exercises) {
        const ex = EXERCISES[slot.exerciseByProfile['full-gym']];
        if (ex && (ex.braceComfortTier === 'green-only' || ex.greenOnly) && ex.amberSwapId) {
          return { date: day.date, exerciseName: ex.name };
        }
      }
    }
  }
  throw new Error('Expected at least one green-only exercise in PLAN_JAN_2027.');
}

function findDayWithSwappableExercise(): { date: string; exerciseName: string } {
  for (const day of PLAN_JAN_2027) {
    for (const block of day.blocks) {
      for (const slot of block.exercises) {
        const ex = EXERCISES[slot.exerciseByProfile['full-gym']];
        if (ex && ex.swapPool.length > 0) {
          return { date: day.date, exerciseName: ex.name };
        }
      }
    }
  }
  throw new Error('Expected at least one swappable exercise in PLAN_JAN_2027.');
}

function createWindowSpies() {
  return {
    consoleError: vi.spyOn(console, 'error').mockImplementation(() => {}),
    alert: vi.spyOn(window, 'alert').mockImplementation(() => {}),
    confirm: vi.spyOn(window, 'confirm').mockImplementation(() => true),
    prompt: vi.spyOn(window, 'prompt').mockImplementation(() => null),
  };
}

let spies: ReturnType<typeof createWindowSpies>;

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

  Object.defineProperty(window, 'AudioContext', {
    writable: true,
    configurable: true,
    value: MockAudioContext,
  });

  if (typeof Element !== 'undefined') {
    Element.prototype.scrollIntoView = vi.fn();
  }

  if (typeof HTMLMediaElement !== 'undefined') {
    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      configurable: true,
      writable: true,
      value: vi.fn(() => Promise.resolve()),
    });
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
  }
});

beforeEach(() => {
  window.localStorage.clear();
  window.location.hash = '';
  document.documentElement.removeAttribute('data-theme');
  spies = createWindowSpies();
});

afterEach(() => {
  cleanup();
  expect(spies.consoleError).not.toHaveBeenCalled();
  expect(spies.alert).not.toHaveBeenCalled();
  expect(spies.confirm).not.toHaveBeenCalled();
  expect(spies.prompt).not.toHaveBeenCalled();
  spies.consoleError.mockRestore();
  spies.alert.mockRestore();
  spies.confirm.mockRestore();
  spies.prompt.mockRestore();
});

describe('WristSafe Workouts app integration', () => {
  it('renders all 4 views with zero inline style attributes and zero console errors', () => {
    window.location.hash = '#/today/2027-01-04';
    const { container } = render(<App />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      PLAN_JAN_2027[3].title,
    );
    expect(document.title).toContain('Day 4:');
    assertZeroInlineStyles(container);

    const bottomNav = document.querySelector<HTMLElement>('nav[aria-label="Bottom"]');
    expect(bottomNav).not.toBeNull();
    expect(document.querySelector('nav[aria-label="Primary"]')).not.toBeNull();

    fireEvent.click(within(bottomNav!).getByText('Plan'));
    expect(container.querySelector('h1')).not.toBeNull();
    expect(document.title).toContain('January 2027 Plan');
    assertZeroInlineStyles(container);

    fireEvent.click(within(bottomNav!).getByText('Remix'));
    expect(container.querySelector('h1')).toHaveTextContent(/Remix a session/i);
    expect(document.title).toContain('Remix Workout');
    assertZeroInlineStyles(container);

    fireEvent.click(within(bottomNav!).getByText('Safety'));
    expect(container.querySelector('h1')).toHaveTextContent(/Wrist check/i);
    expect(document.title).toContain('Wrist-Safe Playbook');
    expect(screen.queryByText(/0% R-Wrist|0% Right Wrist Load|Zero missed days/i)).not.toBeInTheDocument();
    assertZeroInlineStyles(container);
  });

  it('switches days cleanly and displays the Day 28 four-week milestone', () => {
    window.location.hash = '#/today/2027-01-01';
    render(<App />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      PLAN_JAN_2027[0].title,
    );

    const nextBtn = screen.getByRole('button', { name: /Next day/i });
    fireEvent.click(nextBtn);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      PLAN_JAN_2027[1].title,
    );

    window.location.hash = '#/today/2027-01-28';
    fireEvent(window, new HashChangeEvent('hashchange'));

    const day28 = PLAN_JAN_2027[27];
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(day28.title);
    expect(day28.milestone).toBeDefined();
    expect(
      screen.getAllByText(new RegExp(day28.milestone!.badge.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
        .length,
    ).toBeGreaterThan(0);
  });

  it('toggles all 3 equipment profiles and intensity presets and persists state', () => {
    window.location.hash = '#/today/2027-01-04';
    render(<App />);

    const equipGroup = screen.getByRole('group', { name: 'Equipment profile' });
    fireEvent.click(within(equipGroup).getByRole('button', { name: 'Compact' }));
    expect(
      within(equipGroup).getByRole('button', { name: 'Compact' }),
    ).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(within(equipGroup).getByRole('button', { name: 'Home' }));
    expect(
      within(equipGroup).getByRole('button', { name: 'Home' }),
    ).toHaveAttribute('aria-pressed', 'true');

    const intensityGroup = screen.getByRole('group', { name: 'Session intensity' });
    fireEvent.click(within(intensityGroup).getByRole('button', { name: 'Gentle' }));
    expect(
      within(intensityGroup).getByRole('button', { name: 'Gentle' }),
    ).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(within(intensityGroup).getByRole('button', { name: 'Spicy' }));
    expect(
      within(intensityGroup).getByRole('button', { name: 'Spicy' }),
    ).toHaveAttribute('aria-pressed', 'true');

    const savedRaw = window.localStorage.getItem(STATE_STORAGE_KEY);
    expect(savedRaw).toBeTruthy();
    const parsed = parseImportAppState(savedRaw!);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state.equipmentProfile).toBe('home-minimal');
      expect(parsed.state.intensity).toBe('spicy');
    }
  });

  it('opens SwapSheet, swaps an exercise, and restores the default', () => {
    const target = findDayWithSwappableExercise();
    window.location.hash = `#/today/${target.date}`;
    const { container } = render(<App />);

    const swapButtons = screen.getAllByRole('button', { name: `Swap ${target.exerciseName}` });
    fireEvent.click(swapButtons[0]);

    const dialog = screen.getByRole('dialog', { name: /Swap exercise/i });
    expect(dialog).toHaveAttribute('open');
    assertZeroInlineStyles(container);

    const optionButtons = within(dialog)
      .getAllByRole('button')
      .filter(
        (btn) =>
          btn.getAttribute('aria-label') !== 'Close swap sheet' &&
          btn.getAttribute('aria-current') !== 'true',
      );
    expect(optionButtons.length).toBeGreaterThan(0);

    fireEvent.click(optionButtons[0]);
    expect(screen.queryByRole('dialog', { name: /Swap exercise/i })).not.toBeInTheDocument();
    expect(screen.getAllByText('Custom swap').length).toBeGreaterThan(0);
    expect(screen.getByText('Custom')).toBeInTheDocument();

    // Reopen SwapSheet for the swapped card and restore the default exercise.
    const restoreOriginalButtons = screen.getAllByRole('button', { name: /Restore Original/i });
    fireEvent.click(restoreOriginalButtons[0]);
    expect(screen.getByRole('heading', { name: /Restore original workout\?/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Restore original' }));
    expect(screen.queryByText('Custom swap')).not.toBeInTheDocument();
  });

  it('handles brace check-in: amber auto-swaps and red logs a guilt-free rest day', () => {
    const target = findDayWithGreenOnlyExercise();
    window.location.hash = `#/today/${target.date}`;
    render(<App />);

    const checkInGroup = screen.getByRole('group', { name: 'Right wrist comfort today' });
    fireEvent.click(within(checkInGroup).getByRole('button', { name: 'Tired' }));

    expect(screen.getAllByText('Amber swap').length).toBeGreaterThan(0);
    expect(screen.getByText(/auto-swapped to gentler/i)).toBeInTheDocument();

    fireEvent.click(within(checkInGroup).getByRole('button', { name: 'Sore or swollen' }));
    const restBtn = screen.getByRole('button', { name: /Log Guilt-Free Rest Day/i });
    fireEvent.click(restBtn);

    expect(screen.getByRole('button', { name: /Rest Day Logged/i })).toBeInTheDocument();
    expect(screen.getByText('1 rest')).toBeInTheDocument();
  });

  it('runs TimerOverlay: open, pause/resume, minimize while browsing, reopen, and confirm end', () => {
    window.location.hash = '#/today/2027-01-01';
    const { container } = render(<App />);

    const startButtons = screen.getAllByRole('button', { name: /Start 45-Min Timer/i });
    fireEvent.click(startButtons[0]);

    const timerDialog = screen.getByRole('dialog');
    expect(timerDialog).toHaveAttribute('open');
    const initialHeading = within(timerDialog).getByRole('heading', { level: 2 }).textContent;
    assertZeroInlineStyles(container);

    fireEvent.click(within(timerDialog).getByRole('button', { name: 'Pause' }));
    expect(within(timerDialog).getByRole('button', { name: 'Resume' })).toBeInTheDocument();

    fireEvent.click(within(timerDialog).getByRole('button', { name: 'Resume' }));
    expect(within(timerDialog).getByRole('button', { name: 'Pause' })).toBeInTheDocument();

    fireEvent.click(within(timerDialog).getByRole('button', { name: 'Minimize timer', hidden: true }));
    expect(document.querySelector('dialog[open]')).toBeNull();

    // On mobile Today view, ActionDock shows Resume · MM:SS; AppShell's mini pill renders in DOM
    // and surfaces on non-Today routes (and on desktop).
    expect(screen.getAllByText(/Resume · \d{2}:\d{2}/).length).toBeGreaterThan(0);

    window.location.hash = '#/plan';
    fireEvent(window, new HashChangeEvent('hashchange'));
    const miniBtn = document.querySelector<HTMLButtonElement>(
      'button[aria-label^="Open workout timer"]',
    );
    expect(miniBtn).not.toBeNull();

    // Browse to another day while minimized; active timer must stay bound to Day 1.
    window.location.hash = '#/today/2027-01-05';
    fireEvent(window, new HashChangeEvent('hashchange'));
    const returnBtn = screen.getByText('Return to active timer').closest('button');
    expect(returnBtn).not.toBeNull();
    fireEvent.click(returnBtn!);

    const reopenedDialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    expect(reopenedDialog).not.toBeNull();
    expect(reopenedDialog!.querySelector('h2')?.textContent).toBe(initialHeading);

    // Ending mid-workout opens ConfirmDialog (never window.confirm).
    const endBtn = reopenedDialog!.querySelector<HTMLButtonElement>(
      'button[aria-label="End workout timer"]',
    );
    expect(endBtn).not.toBeNull();
    fireEvent.click(endBtn!);
    expect(screen.getByText('End workout timer?')).toBeInTheDocument();
    expect(spies.confirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('End timer').closest('button')!);
    expect(document.querySelector('dialog[open]')).toBeNull();
  });

  it('shuffles, saves, and restores a remixed 45-minute workout in RemixView', () => {
    window.location.hash = '#/remix/2027-01-05';
    const { container } = render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Shuffle session' }));
    expect(screen.getByText(/Fresh mix #1/)).toBeInTheDocument();
    expect(screen.getByText('45:00')).toBeInTheDocument();
    assertZeroInlineStyles(container);

    fireEvent.click(screen.getByText('Save to Jan 5').closest('button')!);
    const restoreBtn = screen.getByRole('button', { name: 'Restore original' });
    expect(restoreBtn).toBeInTheDocument();

    fireEvent.click(restoreBtn);
    expect(screen.getByText('Restore original Jan 5?')).toBeInTheDocument();
    expect(spies.confirm).not.toHaveBeenCalled();

    const confirmDialog = screen.getByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Restore original' }));
    expect(screen.queryByRole('button', { name: 'Restore original' })).not.toBeInTheDocument();
  });

  it('blocks starting or continuing through a red check-in and auto-pauses only that day', () => {
    window.location.hash = '#/today/2027-01-01';
    render(<App />);

    // Start Day 1 while green, then minimize.
    fireEvent.click(screen.getAllByRole('button', { name: /Start 45-Min Timer/i })[0]);
    const timerDialog = screen.getByRole('dialog');
    expect(within(timerDialog).getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    fireEvent.click(within(timerDialog).getByRole('button', { name: 'Minimize timer', hidden: true }));
    expect(document.querySelector('dialog[open]')).toBeNull();

    // Browse to Day 5 and mark Day 5 red; Day 1 timer must stay running and Day 5 start must be blocked.
    window.location.hash = '#/today/2027-01-05';
    fireEvent(window, new HashChangeEvent('hashchange'));
    const day5CheckIn = screen.getByRole('group', { name: 'Right wrist comfort today' });
    fireEvent.click(within(day5CheckIn).getByRole('button', { name: 'Sore or swollen' }));

    fireEvent.click(screen.getAllByRole('button', { name: /Start 45-Min Timer/i })[0]);
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(
      screen.getAllByText(/Sore or swollen check-in logged for .*Jan 5/i).length,
    ).toBeGreaterThan(0);

    // Return to Day 1: its active timer must still be running (not paused by Day 5).
    window.location.hash = '#/today/2027-01-01';
    fireEvent(window, new HashChangeEvent('hashchange'));
    fireEvent.click(screen.getAllByRole('button', { name: /Resume · \d{2}:\d{2}/ })[0]);
    let reopened = screen.getByRole('dialog');
    expect(within(reopened).getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    fireEvent.click(within(reopened).getByRole('button', { name: 'Minimize timer', hidden: true }));

    // Now mark Day 1 itself red: its active timer auto-pauses and refuses to resume.
    const day1CheckIn = screen.getByRole('group', { name: 'Right wrist comfort today' });
    fireEvent.click(within(day1CheckIn).getByRole('button', { name: 'Sore or swollen' }));
    expect(screen.getAllByText(/Timer paused for .*Jan 1/i).length).toBeGreaterThan(0);

    // Reopen via mini pill (allowed so user can end/review) and confirm Resume is blocked.
    const miniBtn = document.querySelector<HTMLButtonElement>('button[aria-label^="Open workout timer"]');
    expect(miniBtn).not.toBeNull();
    fireEvent.click(miniBtn!);
    reopened = screen.getByRole('dialog');
    const resumeBtn = within(reopened).getByRole('button', { name: 'Resume' });
    fireEvent.click(resumeBtn);
    expect(within(reopened).getByRole('button', { name: 'Resume' })).toBeInTheDocument();
    expect(within(reopened).queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument();

    // Ending via ConfirmDialog still works on a red day.
    fireEvent.click(within(reopened).getByRole('button', { name: 'End workout timer' }));
    fireEvent.click(screen.getByRole('button', { name: 'End timer' }));
    expect(document.querySelector('dialog[open]')).toBeNull();
  });

  it('wires Remix Save & Start to the timer and pauses/unmounts underlying Remix demo while open', () => {
    window.location.hash = '#/remix/2027-01-05';
    const { container } = render(<App />);

    const kitGroup = screen.getByRole('group', { name: /^Equipment$/i });
    fireEvent.click(within(kitGroup).getByRole('button', { name: 'Home' }));
    const intensityGroup = screen.getByRole('group', { name: /Workout effort preset|Effort|Intensity/i });
    fireEvent.click(within(intensityGroup).getByRole('button', { name: 'Gentle' }));
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle session' }));

    // Expand one drill row in Remix to mount its inline ExerciseDemo (video figure or text-only div).
    const rowToggle = container.querySelector<HTMLButtonElement>(
      '[data-expanded="false"] button[aria-expanded="false"]',
    );
    expect(rowToggle).not.toBeNull();
    fireEvent.click(rowToggle!);
    expect(container.querySelectorAll('[data-exercise-id]').length).toBe(1);

    // Save & Start persists kit/intensity/override, opens timer, and unmounts the underlying Remix demo.
    fireEvent.click(screen.getByRole('button', { name: /Save & Start/i }));
    const timerDialog = screen.getByRole('dialog');
    expect(timerDialog).toHaveAttribute('open');
    expect(timerDialog.querySelector('h2')).not.toBeNull();

    const mainEl = container.querySelector('main')!;
    expect(mainEl.querySelectorAll('[data-exercise-id]').length).toBe(0);

    const savedRaw = window.localStorage.getItem(STATE_STORAGE_KEY);
    expect(savedRaw).toBeTruthy();
    const parsed = parseImportAppState(savedRaw!);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state.equipmentProfile).toBe('home-minimal');
      expect(parsed.state.intensity).toBe('gentle');
      expect(parsed.state.customOverrides['2027-01-05']?.remixedBlocks?.length).toBeGreaterThan(0);
    }

    // Minimizing the timer unmounts TimerOverlay and restores the Remix expanded demo (still 1 active player).
    fireEvent.click(within(timerDialog).getByRole('button', { name: 'Minimize timer', hidden: true }));
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(mainEl.querySelectorAll('[data-exercise-id]').length).toBe(1);
    assertZeroInlineStyles(container);
  });
});

describe('storageValidation import hardening', () => {
  it('accepts a valid serialized AppState round trip', () => {
    const base = {
      ...createDefaultAppState(),
      equipmentProfile: 'compact-studio' as const,
      intensity: 'gentle' as const,
      completedDates: ['2027-01-01', '2027-01-02'],
      restProtectedDates: ['2027-01-03'],
    };
    const result = parseImportAppState(serializeAppState(base));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.equipmentProfile).toBe('compact-studio');
      expect(result.state.completedDates).toEqual(['2027-01-01', '2027-01-02']);
    }
  });

  it('rejects malformed, oversized, prototype-polluting, and invalid payloads', () => {
    expect(parseImportAppState('').ok).toBe(false);
    expect(parseImportAppState('{not valid json').ok).toBe(false);

    const oversized = JSON.stringify({ pad: 'a'.repeat(MAX_STORAGE_BYTES + 1024) });
    expect(parseImportAppState(oversized).ok).toBe(false);

    const validBase = createDefaultAppState();
    const protoPayload = `{"__proto__":{"polluted":true},${serializeAppState(validBase).slice(1)}`;
    expect(parseImportAppState(protoPayload).ok).toBe(false);
    expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();

    const ctorPayload = JSON.stringify({
      ...validBase,
      checkedSlots: { constructor: true },
    });
    expect(parseImportAppState(ctorPayload).ok).toBe(false);

    expect(
      parseImportAppState(JSON.stringify({ ...validBase, completedDates: ['2026-12-31'] })).ok,
    ).toBe(false);
    expect(
      parseImportAppState(JSON.stringify({ ...validBase, completedDates: ['2027-02-01'] })).ok,
    ).toBe(false);
    expect(
      parseImportAppState(JSON.stringify({ ...validBase, equipmentProfile: 'mega-gym' })).ok,
    ).toBe(false);
    expect(
      parseImportAppState(JSON.stringify({ ...validBase, intensity: 'extreme' })).ok,
    ).toBe(false);
    expect(
      parseImportAppState(
        JSON.stringify({
          ...validBase,
          checkIns: {
            '2027-01-01': {
              date: '2027-01-01',
              tier: 'green',
              note: 'x'.repeat(161),
              updatedAt: '2027-01-01T08:00:00Z',
            },
          },
        }),
      ).ok,
    ).toBe(false);
  });
});

describe('static source and CSP safety scan', () => {
  it('contains zero unsafe DOM sinks, dynamic eval, native popups, or external URLs', () => {
    const allFiles: readonly [string, string][] = [
      ...Object.entries(RAW_SRC_FILES),
      ...Object.entries(RAW_ROOT_FILES),
    ];
    expect(Object.keys(RAW_SRC_FILES).length).toBeGreaterThan(20);
    expect(RAW_ROOT_FILES['../../index.html']).toBeDefined();

    const allowedXmlNs = 'http://www.w3.org/2000/svg';
    const forbiddenPatterns: readonly { readonly label: string; readonly re: RegExp }[] = [
      { label: 'raw html prop', re: /dangerouslySetInnerHTML/ },
      { label: 'inner html sink', re: /\.\s*innerHTML\b/ },
      { label: 'outer html sink', re: /\.\s*outerHTML\b/ },
      { label: 'doc write sink', re: /document\.write\s*\(/ },
      { label: 'insert adjacent html', re: /insertAdjacentHTML\s*\(/ },
      { label: 'eval call', re: /\beval\s*\(/ },
      { label: 'dynamic Function', re: /\bnew\s+Function\s*\(/ },
      { label: 'native alert', re: /\b(?:window\.)?alert\s*\(/ },
      { label: 'native confirm', re: /\b(?:window\.)?confirm\s*\(/ },
      { label: 'native prompt', re: /\b(?:window\.)?prompt\s*\(/ },
      { label: 'insecure http url', re: /http:\/\//i },
      { label: 'external https url', re: /https:\/\//i },
    ];

    const violations: string[] = [];
    for (const [filePath, raw] of allFiles) {
      const content = filePath.endsWith('.svg') ? raw.replaceAll(allowedXmlNs, '') : raw;
      for (const { label, re } of forbiddenPatterns) {
        if (re.test(content)) {
          violations.push(`${filePath}: ${label}`);
        }
      }
    }

    expect(violations).toEqual([]);

    const indexHtml = RAW_ROOT_FILES['../../index.html'];
    expect(indexHtml).not.toMatch(/<style\b/i);
    expect(indexHtml).not.toMatch(/\bstyle\s*=/i);
    const scriptTags = indexHtml.match(/<script\b[^>]*>/gi) ?? [];
    for (const tag of scriptTags) {
      expect(tag).toMatch(/\bsrc\s*=/i);
    }
  });
});
