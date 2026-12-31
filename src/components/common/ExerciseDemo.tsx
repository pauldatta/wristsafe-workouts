import { Maximize2, Minimize2, Pause, Play, RotateCcw, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getExerciseDemo, type ExerciseDemoAsset } from '../../data/exerciseDemos';
import type { Exercise } from '../../types/workout';
import { mediaUrl } from '../../utils/mediaUrl';
import styles from './ExerciseDemo.module.css';

export interface ExerciseDemoProps {
  readonly exercise: Exercise;
  readonly variant?: 'card' | 'timer';
  readonly autoPlay?: boolean;
  readonly paused?: boolean;
}

interface NavigatorWithConnection {
  readonly connection?: {
    readonly saveData?: boolean;
  };
}

type ManualPlayback = 'auto' | 'play' | 'pause';
type DemoVisualState = 'playing' | 'paused' | 'still' | 'text-only';

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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

interface WebKitVideoElement extends HTMLVideoElement {
  readonly webkitSupportsFullscreen?: boolean;
  readonly webkitDisplayingFullscreen?: boolean;
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
}

function supportsStandardFullscreen(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  return Boolean(
    document.fullscreenEnabled &&
      typeof HTMLElement !== 'undefined' &&
      typeof HTMLElement.prototype.requestFullscreen === 'function',
  );
}

function supportsWebKitVideoFullscreen(video: HTMLVideoElement | null): boolean {
  if (!video) {
    return false;
  }
  const wk = video as WebKitVideoElement;
  return Boolean(
    typeof wk.webkitEnterFullscreen === 'function' &&
      (wk.webkitSupportsFullscreen === undefined || wk.webkitSupportsFullscreen),
  );
}

function enforceInlineMutedAttributes(video: HTMLVideoElement): void {
  video.defaultMuted = true;
  video.muted = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
}

function releaseVideoElement(video: HTMLVideoElement | null): void {
  if (!video) {
    return;
  }
  try {
    video.pause();
  } catch {
    // Ignore media stub errors in non-browser test environments.
  }
  video.removeAttribute('src');
  try {
    video.load();
  } catch {
    // Ignore media stub errors in non-browser test environments.
  }
}

interface ExerciseDemoMediaProps {
  readonly exercise: Exercise;
  readonly asset: ExerciseDemoAsset;
  readonly variant: 'card' | 'timer';
  readonly autoPlay: boolean;
  readonly paused: boolean;
  readonly reducedMotion: boolean;
  readonly saveData: boolean;
}

function ExerciseDemoMedia({
  exercise,
  asset,
  variant,
  autoPlay,
  paused,
  reducedMotion,
  saveData,
}: ExerciseDemoMediaProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const prevPausedRef = useRef<boolean>(paused);

  const [manualMode, setManualMode] = useState<ManualPlayback>('auto');
  const [hasActivatedVideo, setHasActivatedVideo] = useState<boolean>(
    () => autoPlay && !paused && !reducedMotion && !saveData,
  );
  const [videoEnded, setVideoEnded] = useState<boolean>(false);
  const [videoFailed, setVideoFailed] = useState<boolean>(false);
  const [imageFailed, setImageFailed] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [hasWebKitFs, setHasWebKitFs] = useState<boolean>(false);

  const videoSrc = mediaUrl(asset.videoFile);
  const posterSrc = mediaUrl(asset.posterFile);

  const autoAllowed = autoPlay && !paused && !reducedMotion && !saveData;
  const wantsPlayback = manualMode === 'play' || (manualMode === 'auto' && autoAllowed);
  const shouldMountVideo = !videoFailed && (hasActivatedVideo || wantsPlayback);
  const isPlaying = shouldMountVideo && wantsPlayback && !videoEnded;

  const showPosterStage = !shouldMountVideo && !imageFailed;
  const showStage = shouldMountVideo || showPosterStage;

  const visualState: DemoVisualState = !showStage
    ? 'text-only'
    : shouldMountVideo
      ? isPlaying
        ? 'playing'
        : 'paused'
      : 'still';

  // Ensure initial autoplay activation occurs if preferences change dynamically.
  useEffect(() => {
    if (wantsPlayback && !videoFailed) {
      setHasActivatedVideo(true);
    }
  }, [wantsPlayback, videoFailed]);

  // Immediately halt active playback when parent sets `paused` from false to true
  // (even if the user previously started playback manually).
  useEffect(() => {
    const wasPaused = prevPausedRef.current;
    prevPausedRef.current = paused;
    if (!wasPaused && paused) {
      setManualMode('auto');
      const el = videoRef.current;
      if (el) {
        try {
          el.pause();
        } catch {
          // Ignore media stub errors in jsdom.
        }
      }
    }
  }, [paused]);

  // Free previous video source when unmounting or swapping exercises.
  // Capture the DOM element before cleanup because React clears refs before
  // effect destructors run. Restore `src` when React StrictMode re-runs the
  // effect on the same element after simulated unmount cleanup.
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !shouldMountVideo) {
      return undefined;
    }
    enforceInlineMutedAttributes(el);
    if (!el.getAttribute('src')) {
      el.setAttribute('src', videoSrc);
      try {
        el.load();
      } catch {
        // Ignore media stub errors in jsdom.
      }
    }
    setHasWebKitFs(supportsWebKitVideoFullscreen(el));
    return () => {
      releaseVideoElement(el);
    };
  }, [shouldMountVideo, videoSrc]);

  // Synchronize video element play/pause state with derived playback intent.
  // If `play()` rejects for any reason other than AbortError (e.g. autoplay
  // blocked), reflect paused state so a real Play control is shown.
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !shouldMountVideo) {
      return undefined;
    }
    let cancelled = false;
    if (isPlaying) {
      try {
        const result = el.play();
        if (result && typeof result.catch === 'function') {
          result.catch((err: unknown) => {
            if (cancelled) {
              return;
            }
            const errName =
              typeof err === 'object' && err !== null && 'name' in err
                ? String((err as { name?: unknown }).name)
                : '';
            if (errName !== 'AbortError') {
              setManualMode('pause');
            }
          });
        }
      } catch {
        if (!cancelled) {
          setManualMode('pause');
        }
      }
    } else {
      try {
        el.pause();
      } catch {
        // Ignore media stub errors in jsdom.
      }
    }
    return () => {
      cancelled = true;
    };
  }, [isPlaying, shouldMountVideo, videoSrc]);

  // Track standard and WebKit iOS video fullscreen state cleanly.
  useEffect(() => {
    if (typeof document === 'undefined') {
      return undefined;
    }
    const handleFsChange = () => {
      setIsFullscreen(Boolean(stageRef.current && document.fullscreenElement === stageRef.current));
    };
    const el = videoRef.current as WebKitVideoElement | null;
    const handleWkBegin = () => setIsFullscreen(true);
    const handleWkEnd = () => setIsFullscreen(false);
    const handleCanPlay = () => {
      if (el) {
        setHasWebKitFs(supportsWebKitVideoFullscreen(el));
      }
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    if (el) {
      el.addEventListener('webkitbeginfullscreen', handleWkBegin);
      el.addEventListener('webkitendfullscreen', handleWkEnd);
      el.addEventListener('loadedmetadata', handleCanPlay);
    }
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      if (el) {
        el.removeEventListener('webkitbeginfullscreen', handleWkBegin);
        el.removeEventListener('webkitendfullscreen', handleWkEnd);
        el.removeEventListener('loadedmetadata', handleCanPlay);
      }
    };
  }, [shouldMountVideo]);

  const standardFs = supportsStandardFullscreen();
  const canToggleFullscreen =
    shouldMountVideo && !videoFailed && (standardFs || hasWebKitFs);

  const cueLimit = variant === 'timer' ? 1 : 2;
  const visibleCues = exercise.formCues.slice(0, cueLimit);

  const handleTogglePlayback = () => {
    if (videoFailed) {
      return;
    }
    if (videoEnded) {
      const el = videoRef.current;
      if (el) {
        enforceInlineMutedAttributes(el);
        try {
          el.currentTime = 0;
        } catch {
          // Ignore seek errors on stub media elements.
        }
        try {
          const p = el.play();
          if (p && typeof p.catch === 'function') {
            p.catch((err: unknown) => {
              const name =
                typeof err === 'object' && err !== null && 'name' in err
                  ? String((err as { name?: unknown }).name)
                  : '';
              if (name !== 'AbortError') {
                setManualMode('pause');
              }
            });
          }
        } catch {
          // Ignore media stub errors in jsdom.
        }
      }
      setVideoEnded(false);
      setHasActivatedVideo(true);
      setManualMode('play');
      return;
    }
    if (isPlaying) {
      setManualMode('pause');
    } else {
      // Preserve iOS Safari user-activation token when resuming a mounted video.
      const el = videoRef.current;
      if (el && shouldMountVideo) {
        enforceInlineMutedAttributes(el);
        try {
          const p = el.play();
          if (p && typeof p.catch === 'function') {
            p.catch((err: unknown) => {
              const name =
                typeof err === 'object' && err !== null && 'name' in err
                  ? String((err as { name?: unknown }).name)
                  : '';
              if (name !== 'AbortError') {
                setManualMode('pause');
              }
            });
          }
        } catch {
          // Ignore media stub errors in jsdom.
        }
      }
      setHasActivatedVideo(true);
      setManualMode('play');
    }
  };

  const handleToggleFullscreen = () => {
    if (typeof document === 'undefined') {
      return;
    }
    const stage = stageRef.current;
    const video = videoRef.current as WebKitVideoElement | null;
    try {
      if (
        standardFs &&
        stage &&
        document.fullscreenElement === stage &&
        typeof document.exitFullscreen === 'function'
      ) {
        const exitPromise = document.exitFullscreen();
        if (exitPromise && typeof exitPromise.catch === 'function') {
          exitPromise.catch(() => {});
        }
      } else if (standardFs && stage && typeof stage.requestFullscreen === 'function') {
        const reqPromise = stage.requestFullscreen();
        if (reqPromise && typeof reqPromise.catch === 'function') {
          reqPromise.catch(() => {});
        }
      } else if (video && supportsWebKitVideoFullscreen(video)) {
        if (
          video.webkitDisplayingFullscreen &&
          typeof video.webkitExitFullscreen === 'function'
        ) {
          video.webkitExitFullscreen();
        } else if (typeof video.webkitEnterFullscreen === 'function') {
          video.webkitEnterFullscreen();
        }
      }
    } catch {
      // Ignore fullscreen denials.
    }
  };

  const controlLabel = videoEnded
    ? `Replay form demo: ${exercise.name}`
    : isPlaying
      ? `Pause form demo: ${exercise.name}`
      : `Play form demo: ${exercise.name}`;

  const controlText = videoEnded ? 'Replay' : isPlaying ? 'Pause' : 'Play';

  return (
    <figure
      className={`${styles.root} ${variant === 'timer' ? styles.variantTimer : styles.variantCard}`}
      data-variant={variant}
      data-demo-state={visualState}
      data-exercise-id={exercise.id}
    >
      {showStage ? (
        <div ref={stageRef} className={styles.stage}>
          {shouldMountVideo ? (
            <video
              key={exercise.id}
              ref={videoRef}
              className={styles.media}
              src={videoSrc}
              poster={!imageFailed ? posterSrc : undefined}
              muted
              playsInline
              loop
              autoPlay={isPlaying}
              preload="metadata"
              aria-label={`AI form demo for ${exercise.name}`}
              onEnded={() => {
                setVideoEnded(true);
                setManualMode('pause');
              }}
              onError={() => {
                setVideoFailed(true);
              }}
            />
          ) : (
            <img
              className={styles.media}
              src={posterSrc}
              alt={`Still AI form demo for ${exercise.name}`}
              loading="eager"
              decoding="async"
              onError={() => {
                setImageFailed(true);
              }}
            />
          )}

          <div className={styles.labelRow} aria-hidden="true">
            <span className={styles.metaPill}>AI form demo</span>
          </div>

          {!videoFailed ? (
            <div className={styles.controlsRow}>
              <button
                type="button"
                className={`${styles.controlBtn} ${styles.playBtn}`}
                aria-label={controlLabel}
                onClick={handleTogglePlayback}
              >
                {videoEnded ? (
                  <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
                ) : isPlaying ? (
                  <Pause size={16} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Play size={16} strokeWidth={2} aria-hidden="true" />
                )}
                <span className={styles.controlLabel}>{controlText}</span>
              </button>

              {canToggleFullscreen ? (
                <button
                  type="button"
                  className={`${styles.controlBtn} ${styles.fullscreenBtn}`}
                  aria-label={
                    isFullscreen
                      ? `Exit full screen: ${exercise.name}`
                      : `Full screen form demo: ${exercise.name}`
                  }
                  onClick={handleToggleFullscreen}
                >
                  {isFullscreen ? (
                    <Minimize2 size={16} strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Maximize2 size={16} strokeWidth={2} aria-hidden="true" />
                  )}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <figcaption className={showStage ? styles.caption : `${styles.caption} ${styles.captionStandalone}`}>
        {!showStage && !videoFailed ? (
          <div className={styles.fallbackHeader}>
            <span className={styles.textBadge}>Form cues</span>
            <button
              type="button"
              className={styles.fallbackPlayBtn}
              aria-label={`Play form demo: ${exercise.name}`}
              onClick={handleTogglePlayback}
            >
              <Play size={14} strokeWidth={2} aria-hidden="true" />
              <span>Play demo</span>
            </button>
          </div>
        ) : null}

        {visibleCues.length > 0 ? (
          <p className={styles.cueText}>{visibleCues.join(' ')}</p>
        ) : (
          <p className={styles.cueText}>{exercise.setupTip}</p>
        )}
        <p className={styles.guardRow}>
          <ShieldCheck size={14} strokeWidth={2} className={styles.guardIcon} aria-hidden="true" />
          <span>{exercise.rightArmCue}</span>
        </p>
      </figcaption>
    </figure>
  );
}

/**
 * Displays a single active exercise form demo (muted inline 16:9 loop when
 * eligible and shipped) or concise text-only form cues when no approved clip
 * exists (machines, unknown, unapproved, or missing assets).
 */
export function ExerciseDemo({
  exercise,
  variant = 'card',
  autoPlay = true,
  paused = false,
}: ExerciseDemoProps) {
  const [reducedMotion, setReducedMotion] = useState<boolean>(readReducedMotion);
  const [saveData] = useState<boolean>(readSaveData);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
    };
    setReducedMotion(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    return undefined;
  }, []);

  const demo = getExerciseDemo(exercise.id);

  if (!demo) {
    const cueLimit = variant === 'timer' ? 2 : 3;
    const cues = exercise.formCues.slice(0, cueLimit);

    return (
      <div
        className={`${styles.root} ${styles.textOnly} ${variant === 'timer' ? styles.variantTimer : styles.variantCard}`}
        role="region"
        aria-label={`Form cues for ${exercise.name}`}
        data-variant={variant}
        data-demo-state="text-only"
        data-exercise-id={exercise.id}
      >
        <div className={styles.textHeader}>
          <span className={styles.textBadge}>Form cues</span>
        </div>

        {cues.length > 0 ? (
          <ul className={styles.cueList}>
            {cues.map((cue, index) => (
              <li key={index} className={styles.cueListItem}>
                {cue}
              </li>
            ))}
          </ul>
        ) : null}

        {exercise.setupTip ? (
          <p className={styles.setupText}>{exercise.setupTip}</p>
        ) : null}

        <p className={styles.guardRow}>
          <ShieldCheck size={14} strokeWidth={2} className={styles.guardIcon} aria-hidden="true" />
          <span>{exercise.rightArmCue}</span>
        </p>
      </div>
    );
  }

  return (
    <ExerciseDemoMedia
      key={exercise.id}
      exercise={exercise}
      asset={demo}
      variant={variant}
      autoPlay={autoPlay}
      paused={paused}
      reducedMotion={reducedMotion}
      saveData={saveData}
    />
  );
}
