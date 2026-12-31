import { StrictMode, createElement } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExerciseDemo } from '../../components/common/ExerciseDemo';
import { mediaUrl } from '../../utils/mediaUrl';
import {
  ELIGIBLE_DEMO_EXERCISE_IDS,
  EXCLUDED_MACHINE_EXERCISE_IDS,
  EXERCISE_DEMO_MAP,
  SHIPPED_EXERCISE_DEMO_IDS,
  createExerciseDemoMap,
  getExerciseDemo,
} from '../exerciseDemos';
import { EXERCISE_LIST, getExerciseById } from '../exercises';

interface NodeFsSubset {
  existsSync(path: string): boolean;
  readdirSync(path: string): string[];
  lstatSync(path: string): { size: number; isFile(): boolean; isSymbolicLink(): boolean };
}

interface NodePathSubset {
  resolve(...segments: string[]): string;
}

const NODE_RUNTIME = globalThis as unknown as {
  process?: { cwd(): string };
};

async function loadNodeModules(): Promise<{ fs: NodeFsSubset; path: NodePathSubset; cwd: string }> {
  const dynamicImport = (specifier: string): Promise<unknown> =>
    import(/* @vite-ignore */ specifier);
  const fs = (await dynamicImport('node:fs')) as NodeFsSubset;
  const path = (await dynamicImport('node:path')) as NodePathSubset;
  const cwd = NODE_RUNTIME.process ? NODE_RUNTIME.process.cwd() : '.';
  return { fs, path, cwd };
}

const MACHINE_EQUIPMENT = new Set([
  'treadmill',
  'bike-upright',
  'bike-recumbent',
  'stair-climber',
  'elliptical',
  'pin-leg-press',
  'pin-leg-ext',
  'pin-leg-curl',
  'pin-hip-machine',
  'pin-chest-press-iso',
  'pin-row-chest-supp',
  'back-ext-45',
  'cable-tower',
]);

describe('mediaUrl path resolution', () => {
  it('allows flat media/ files and constrained flat media/demos/ files only', () => {
    const base = `${import.meta.env.BASE_URL}media/`;
    expect(mediaUrl('hero-poster.webp')).toBe(`${base}hero-poster.webp`);
    expect(mediaUrl('/hero-poster.webp')).toBe(`${base}hero-poster.webp`);
    expect(mediaUrl('demos/mo-calf-wall.mp4')).toBe(`${base}demos/mo-calf-wall.mp4`);
    expect(mediaUrl('demos/mo-calf-wall.webp')).toBe(`${base}demos/mo-calf-wall.webp`);
    expect(mediaUrl('/demos/lb-bw-squat.mp4')).toBe(`${base}demos/lb-bw-squat.mp4`);

    // Reject traversal, nested dirs, non-demos dirs, and disallowed extensions.
    expect(mediaUrl('../secret.mp4')).toBe(`${base}hero-poster.webp`);
    expect(mediaUrl('demos/../hero-poster.webp')).toBe(`${base}hero-poster.webp`);
    expect(mediaUrl('demos/sub/mo-calf-wall.mp4')).toBe(`${base}hero-poster.webp`);
    expect(mediaUrl('other/mo-calf-wall.mp4')).toBe(`${base}hero-poster.webp`);
    expect(mediaUrl('demos/mo-calf-wall.html')).toBe(`${base}hero-poster.webp`);
    expect(mediaUrl('demos/bad..name.mp4')).toBe(`${base}hero-poster.webp`);
  });
});

describe('exerciseDemos catalog classification and shipped mapping', () => {
  it('partitions all 91 catalog exercises cleanly into 78 eligible and 13 excluded machine/cable IDs', () => {
    expect(EXERCISE_LIST).toHaveLength(91);
    expect(ELIGIBLE_DEMO_EXERCISE_IDS.size).toBe(78);
    expect(EXCLUDED_MACHINE_EXERCISE_IDS.size).toBe(13);

    for (const ex of EXERCISE_LIST) {
      const isMachine = ex.equipment.some((item) => MACHINE_EQUIPMENT.has(item));
      const inEligible = ELIGIBLE_DEMO_EXERCISE_IDS.has(ex.id);
      const inExcluded = EXCLUDED_MACHINE_EXERCISE_IDS.has(ex.id);

      expect(inEligible && inExcluded).toBe(false);
      expect(inEligible || inExcluded).toBe(true);
      expect(inExcluded).toBe(isMachine);
    }

    for (const id of ELIGIBLE_DEMO_EXERCISE_IDS) {
      expect(getExerciseById(id)).toBeDefined();
    }
    for (const id of EXCLUDED_MACHINE_EXERCISE_IDS) {
      expect(getExerciseById(id)).toBeDefined();
    }
  });

  it('returns undefined for machines, unknown IDs, and prototype keys', () => {
    expect(getExerciseDemo('ca-bike-upright')).toBeUndefined();
    expect(getExerciseDemo('ca-incline-walk')).toBeUndefined();
    expect(getExerciseDemo('lb-leg-ext-opt')).toBeUndefined();
    expect(getExerciseDemo('ub-lh-cable-row')).toBeUndefined();
    expect(getExerciseDemo('does-not-exist')).toBeUndefined();
    expect(getExerciseDemo('')).toBeUndefined();
    expect(getExerciseDemo('__proto__')).toBeUndefined();
    expect(getExerciseDemo('constructor')).toBeUndefined();
    expect(getExerciseDemo('toString')).toBeUndefined();
  });

  it('filters createExerciseDemoMap strictly to eligible catalog IDs with relative demos/ paths', () => {
    const map = createExerciseDemoMap([
      'mo-calf-wall',
      'ca-bike-upright',
      'ub-lh-cable-press',
      'unknown-drill',
      '../escape',
      'mo-calf-wall',
    ]);

    expect(Object.keys(map)).toEqual(['mo-calf-wall']);
    expect(map['mo-calf-wall']).toEqual({
      videoFile: 'demos/mo-calf-wall.mp4',
      posterFile: 'demos/mo-calf-wall.webp',
    });
    expect(Object.prototype.hasOwnProperty.call(map, 'ca-bike-upright')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(map, 'toString')).toBe(false);
  });

  it('enforces strict 78/78 set equality across allowlist, map, and regular non-empty disk pairs with zero duplicates or orphans', async () => {
    const { fs, path, cwd } = await loadNodeModules();
    const demosDir = path.resolve(cwd, 'public/media/demos');

    const expectedIds = [...ELIGIBLE_DEMO_EXERCISE_IDS].sort();
    const shippedSorted = [...SHIPPED_EXERCISE_DEMO_IDS].sort();
    const mapKeysSorted = Object.keys(EXERCISE_DEMO_MAP).sort();

    // Strict set equality with zero duplicates or omitted eligibles.
    expect(SHIPPED_EXERCISE_DEMO_IDS).toHaveLength(expectedIds.length);
    expect(new Set(SHIPPED_EXERCISE_DEMO_IDS).size).toBe(expectedIds.length);
    expect(shippedSorted).toEqual(expectedIds);
    expect(mapKeysSorted).toEqual(expectedIds);

    // Every eligible ID resolves to its pair; every excluded machine/cable ID returns undefined.
    for (const id of expectedIds) {
      expect(EXCLUDED_MACHINE_EXERCISE_IDS.has(id)).toBe(false);
      expect(getExerciseDemo(id)).toEqual({
        videoFile: `demos/${id}.mp4`,
        posterFile: `demos/${id}.webp`,
      });
    }
    for (const id of EXCLUDED_MACHINE_EXERCISE_IDS) {
      expect(getExerciseDemo(id)).toBeUndefined();
    }

    // Strict disk equality: exactly the 156 expected regular non-empty files (no symlinks, no orphans).
    expect(fs.existsSync(demosDir)).toBe(true);
    const expectedFiles = expectedIds
      .flatMap((id) => [`${id}.mp4`, `${id}.webp`])
      .sort();
    const actualFiles = fs.readdirSync(demosDir).sort();
    expect(actualFiles).toEqual(expectedFiles);

    for (const file of actualFiles) {
      const fullPath = path.resolve(demosDir, file);
      const stat = fs.lstatSync(fullPath);
      expect(stat.isSymbolicLink()).toBe(false);
      expect(stat.isFile()).toBe(true);
      expect(stat.size).toBeGreaterThan(0);
    }
  });
});

describe('ExerciseDemo component', () => {
  const originalMatchMedia = window.matchMedia;
  const originalConnection = (navigator as unknown as { connection?: unknown }).connection;
  const originalPlay = HTMLMediaElement.prototype.play;
  const originalPause = HTMLMediaElement.prototype.pause;
  const originalLoad = HTMLMediaElement.prototype.load;

  let reducedMotionMatches = false;
  let playSpy: ReturnType<typeof vi.fn>;
  let pauseSpy: ReturnType<typeof vi.fn>;
  let loadSpy: ReturnType<typeof vi.fn>;
  let mqListeners: Set<(e: MediaQueryListEvent) => void>;

  function mockMatchMedia(initial: boolean) {
    reducedMotionMatches = initial;
    mqListeners = new Set();
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? reducedMotionMatches : false,
      media: query,
      onchange: null,
      addEventListener: (_type: string, cb: (e: MediaQueryListEvent) => void) => {
        mqListeners.add(cb);
      },
      removeEventListener: (_type: string, cb: (e: MediaQueryListEvent) => void) => {
        mqListeners.delete(cb);
      },
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => true,
    }));
  }

  beforeEach(() => {
    mockMatchMedia(false);
    playSpy = vi.fn().mockResolvedValue(undefined);
    pauseSpy = vi.fn();
    loadSpy = vi.fn();
    HTMLMediaElement.prototype.play = playSpy as unknown as typeof HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.pause = pauseSpy as unknown as typeof HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.load = loadSpy as unknown as typeof HTMLMediaElement.prototype.load;
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: originalConnection,
    });
    HTMLMediaElement.prototype.play = originalPlay;
    HTMLMediaElement.prototype.pause = originalPause;
    HTMLMediaElement.prototype.load = originalLoad;
    vi.restoreAllMocks();
  });

  it('renders text-only cues with zero media elements or requests for machine/unshipped exercises', () => {
    const machine = getExerciseById('ca-bike-upright')!;
    const { container } = render(
      createElement(ExerciseDemo, { exercise: machine, variant: 'card' }),
    );

    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('Form cues')).toBeInTheDocument();
    expect(screen.getByText(machine.rightArmCue)).toBeInTheDocument();
    expect(screen.getByText(machine.formCues[0])).toBeInTheDocument();
    expect(screen.getByText(machine.setupTip)).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'text-only');
  });

  it('autoplays muted inline loop with single AI form demo label, pauses via button and parent prop, and releases source on switch/unmount', async () => {
    const demos = await import('../exerciseDemos');
    const spy = vi.spyOn(demos, 'getExerciseDemo').mockImplementation((id) =>
      id === 'mo-calf-wall' || id === 'lb-bw-squat'
        ? { videoFile: `demos/${id}.mp4`, posterFile: `demos/${id}.webp` }
        : undefined,
    );

    const calf = getExerciseById('mo-calf-wall')!;
    const squat = getExerciseById('lb-bw-squat')!;
    const { container, rerender, unmount } = render(
      createElement(ExerciseDemo, {
        exercise: calf,
        variant: 'card',
        autoPlay: true,
        paused: false,
      }),
    );

    expect(screen.getByText('AI form demo')).toBeInTheDocument();
    expect(screen.queryByText('AI illustration')).toBeNull();
    expect(screen.getByText(calf.rightArmCue)).toBeInTheDocument();
    expect(container.querySelector('h1, h2, h3')).toBeNull();

    const video = container.querySelector('video')!;
    expect(video).not.toBeNull();
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(true);
    expect(video.playsInline).toBe(true);
    expect(video.getAttribute('src')).toContain('media/demos/mo-calf-wall.mp4');
    expect(video.getAttribute('poster')).toContain('media/demos/mo-calf-wall.webp');
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'playing');

    // Toggle pause via button.
    fireEvent.click(screen.getByRole('button', { name: /Pause form demo/i }));
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'paused');
    expect(screen.getByRole('button', { name: /Play form demo/i })).toBeInTheDocument();

    // Resume via button.
    fireEvent.click(screen.getByRole('button', { name: /Play form demo/i }));
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'playing');

    // Live timer pause halts playback even after manual play.
    rerender(
      createElement(ExerciseDemo, {
        exercise: calf,
        variant: 'card',
        autoPlay: true,
        paused: true,
      }),
    );
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'paused');
    expect(screen.getByRole('button', { name: /Play form demo/i })).toBeInTheDocument();

    // Switch drill immediately swaps video element and cleans up previous source.
    rerender(
      createElement(ExerciseDemo, {
        exercise: squat,
        variant: 'timer',
        autoPlay: true,
        paused: false,
      }),
    );
    expect(loadSpy).toHaveBeenCalled();
    expect(container.firstElementChild).toHaveAttribute('data-exercise-id', 'lb-bw-squat');
    expect(container.firstElementChild).toHaveAttribute('data-variant', 'timer');
    expect(container.querySelector('video')?.getAttribute('src')).toContain(
      'media/demos/lb-bw-squat.mp4',
    );
    expect(screen.getByText(squat.rightArmCue)).toBeInTheDocument();

    // Ended clip exposes Replay action.
    const squatVideo = container.querySelector('video')!;
    fireEvent.ended(squatVideo);
    expect(screen.getByRole('button', { name: /Replay form demo/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Replay form demo/i }));
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'playing');

    unmount();
    expect(pauseSpy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('keeps a non-empty video src after React StrictMode remount cleanup', async () => {
    const demos = await import('../exerciseDemos');
    const spy = vi.spyOn(demos, 'getExerciseDemo').mockReturnValue({
      videoFile: 'demos/mo-calf-wall.mp4',
      posterFile: 'demos/mo-calf-wall.webp',
    });

    const calf = getExerciseById('mo-calf-wall')!;
    const { container, unmount } = render(
      createElement(
        StrictMode,
        null,
        createElement(ExerciseDemo, {
          exercise: calf,
          variant: 'card',
          autoPlay: true,
          paused: false,
        }),
      ),
    );

    const video = container.querySelector('video')!;
    expect(video).not.toBeNull();
    expect(video.getAttribute('src')).toContain('media/demos/mo-calf-wall.mp4');
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'playing');
    unmount();
    spy.mockRestore();
  });

  it('shows a real Play control when element.play() rejects with a non-AbortError', async () => {
    const demos = await import('../exerciseDemos');
    const spy = vi.spyOn(demos, 'getExerciseDemo').mockReturnValue({
      videoFile: 'demos/mo-calf-wall.mp4',
      posterFile: 'demos/mo-calf-wall.webp',
    });

    const blockedErr = Object.assign(new Error('Autoplay blocked'), { name: 'NotAllowedError' });
    playSpy.mockRejectedValueOnce(blockedErr);

    const calf = getExerciseById('mo-calf-wall')!;
    const { container, unmount } = render(
      createElement(ExerciseDemo, {
        exercise: calf,
        variant: 'card',
        autoPlay: true,
        paused: false,
      }),
    );

    await waitFor(() => {
      expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'paused');
    });
    expect(screen.getByRole('button', { name: /Play form demo/i })).toBeInTheDocument();

    // Clicking Play after autoplay block succeeds cleanly.
    fireEvent.click(screen.getByRole('button', { name: /Play form demo/i }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'playing');
    unmount();

    // AbortError must NOT falsely flip the button to Play.
    const abortErr = Object.assign(new Error('Aborted'), { name: 'AbortError' });
    playSpy.mockRejectedValueOnce(abortErr);
    const squat = getExerciseById('lb-bw-squat')!;
    spy.mockReturnValue({
      videoFile: 'demos/lb-bw-squat.mp4',
      posterFile: 'demos/lb-bw-squat.webp',
    });
    const { container: c2, unmount: unmount2 } = render(
      createElement(ExerciseDemo, {
        exercise: squat,
        variant: 'card',
        autoPlay: true,
        paused: false,
      }),
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(c2.firstElementChild).toHaveAttribute('data-demo-state', 'playing');
    unmount2();
    spy.mockRestore();
  });

  it('honors prefers-reduced-motion and pauses live timer after manual play', async () => {
    const demos = await import('../exerciseDemos');
    const spy = vi.spyOn(demos, 'getExerciseDemo').mockReturnValue({
      videoFile: 'demos/mo-calf-wall.mp4',
      posterFile: 'demos/mo-calf-wall.webp',
    });

    mockMatchMedia(true);
    const calf = getExerciseById('mo-calf-wall')!;
    const { container, rerender } = render(
      createElement(ExerciseDemo, {
        exercise: calf,
        variant: 'timer',
        autoPlay: true,
        paused: false,
      }),
    );

    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('img')).not.toBeNull();
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'still');

    // Manual Play starts video on demand.
    fireEvent.click(screen.getByRole('button', { name: /Play form demo/i }));
    expect(container.querySelector('video')).not.toBeNull();
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'playing');

    // Live timer pause halts manually started video immediately.
    pauseSpy.mockClear();
    rerender(
      createElement(ExerciseDemo, {
        exercise: calf,
        variant: 'timer',
        autoPlay: true,
        paused: true,
      }),
    );
    expect(pauseSpy).toHaveBeenCalled();
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'paused');
    expect(screen.getByRole('button', { name: /Play form demo/i })).toBeInTheDocument();

    // Video error falls back cleanly to poster still.
    fireEvent.error(container.querySelector('video')!);
    expect(container.querySelector('video')).toBeNull();
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'still');

    // Poster error falls back cleanly to text cues only.
    fireEvent.error(container.querySelector('img')!);
    expect(container.querySelector('img')).toBeNull();
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'text-only');
    expect(screen.getByText(calf.rightArmCue)).toBeInTheDocument();

    spy.mockRestore();
  });

  it('handles save-data poster failure without rendering a broken image while keeping cues and on-demand Play', async () => {
    const demos = await import('../exerciseDemos');
    const spy = vi.spyOn(demos, 'getExerciseDemo').mockReturnValue({
      videoFile: 'demos/mo-calf-wall.mp4',
      posterFile: 'demos/mo-calf-wall.webp',
    });

    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: true },
    });

    const calf = getExerciseById('mo-calf-wall')!;
    const { container } = render(
      createElement(ExerciseDemo, {
        exercise: calf,
        variant: 'card',
        autoPlay: true,
        paused: false,
      }),
    );

    expect(container.querySelector('video')).toBeNull();
    const img = container.querySelector('img')!;
    expect(img).not.toBeNull();
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'still');

    // Poster fails in save-data mode: remove broken img, keep cues + on-demand Play button.
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('video')).toBeNull();
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'text-only');
    expect(screen.getByText(calf.rightArmCue)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Play form demo/i })).toBeInTheDocument();

    // User can still play on demand even after poster failure.
    fireEvent.click(screen.getByRole('button', { name: /Play form demo/i }));
    expect(container.querySelector('video')).not.toBeNull();
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'playing');

    // Wait: unmount cleanly before mocks restore.
    fireEvent.error(container.querySelector('video')!);
    expect(container.firstElementChild).toHaveAttribute('data-demo-state', 'text-only');
    spy.mockRestore();
  });

  it('sets iOS inline muted attributes and falls back to webkitEnterFullscreen when standard Fullscreen API is unavailable', async () => {
    const demos = await import('../exerciseDemos');
    const spy = vi.spyOn(demos, 'getExerciseDemo').mockReturnValue({
      videoFile: 'demos/mo-calf-wall.mp4',
      posterFile: 'demos/mo-calf-wall.webp',
    });

    const originalFullscreenEnabled = Object.getOwnPropertyDescriptor(
      document,
      'fullscreenEnabled',
    );
    const enterFsSpy = vi.fn();
    Object.defineProperty(document, 'fullscreenEnabled', {
      configurable: true,
      value: false,
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'webkitSupportsFullscreen', {
      configurable: true,
      value: true,
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'webkitEnterFullscreen', {
      configurable: true,
      value: enterFsSpy,
    });

    const calf = getExerciseById('mo-calf-wall')!;
    const { container, unmount } = render(
      createElement(ExerciseDemo, {
        exercise: calf,
        variant: 'timer',
        autoPlay: true,
        paused: false,
      }),
    );

    const video = container.querySelector('video')!;
    expect(video.defaultMuted).toBe(true);
    expect(video.muted).toBe(true);
    expect(video.hasAttribute('muted')).toBe(true);
    expect(video.hasAttribute('playsinline')).toBe(true);
    expect(video.hasAttribute('webkit-playsinline')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Full screen form demo/i }));
    expect(enterFsSpy).toHaveBeenCalledTimes(1);

    unmount();
    if (originalFullscreenEnabled) {
      Object.defineProperty(document, 'fullscreenEnabled', originalFullscreenEnabled);
    } else {
      delete (document as unknown as Record<string, unknown>).fullscreenEnabled;
    }
    delete (HTMLMediaElement.prototype as unknown as Record<string, unknown>)
      .webkitSupportsFullscreen;
    delete (HTMLMediaElement.prototype as unknown as Record<string, unknown>)
      .webkitEnterFullscreen;
    spy.mockRestore();
  });
});
