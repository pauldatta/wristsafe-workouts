import { Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { StudioMediaProps } from '../../types/store';
import { mediaUrl } from '../../utils/mediaUrl';
import styles from './common.module.css';

interface NavigatorWithConnection {
  readonly connection?: {
    readonly saveData?: boolean;
  };
}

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

const FOCAL_CLASS = {
  center: styles.posCenter,
  upper: styles.posUpper,
  lower: styles.posLower,
} as const;

export function StudioMedia({
  posterFile,
  videoFile,
  alt,
  category,
  focal = 'center',
  priority = 'low',
  ratio = 'wide',
  className,
}: StudioMediaProps) {
  const [reducedMotion, setReducedMotion] = useState<boolean>(readReducedMotion);
  const [saveData] = useState<boolean>(readSaveData);
  const [userPaused, setUserPaused] = useState<boolean>(false);
  const [videoFailed, setVideoFailed] = useState<boolean>(false);
  const [imageFailed, setImageFailed] = useState<boolean>(false);

  useEffect(() => {
    setImageFailed(false);
    setVideoFailed(false);
  }, [posterFile, videoFile]);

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

  const posterSrc = mediaUrl(posterFile);
  const videoSrc = videoFile ? mediaUrl(videoFile) : null;
  const canShowVideoToggle = Boolean(videoSrc) && !reducedMotion && !saveData && !videoFailed;
  const shouldPlayVideo = canShowVideoToggle && !userPaused;

  const frameClass = [
    styles.mediaFrame,
    ratio === 'wide' ? styles.ratioWide : styles.ratioCard,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const assetClass = `${styles.mediaAsset} ${FOCAL_CLASS[focal]}`;
  const width = priority === 'high' ? 1600 : 1280;
  const height = priority === 'high' ? 900 : 720;

  return (
    <div className={frameClass}>
      {shouldPlayVideo && videoSrc ? (
        <video
          key={videoSrc}
          className={assetClass}
          src={videoSrc}
          poster={posterSrc}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          width={width}
          height={height}
          aria-hidden="true"
          onError={() => setVideoFailed(true)}
        />
      ) : !imageFailed ? (
        <img
          src={posterSrc}
          alt={alt}
          width={width}
          height={height}
          loading={priority === 'high' ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority === 'high' ? 'high' : 'auto'}
          className={assetClass}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div
          className={styles.mediaFallback}
          data-category={category}
          role="img"
          aria-label={alt}
        >
          <svg viewBox="0 0 120 120" fill="none" className={styles.mediaFallbackSvg} aria-hidden="true">
            <circle cx="60" cy="60" r="46" strokeWidth="1.5" className={styles.mediaFallbackRing} />
            <circle cx="60" cy="60" r="30" strokeWidth="1.5" strokeDasharray="6 6" className={styles.mediaFallbackRing} />
            <path
              d="M60 14A46 46 0 0 1 106 60"
              strokeWidth="4"
              strokeLinecap="round"
              className={styles.mediaFallbackSafe}
            />
          </svg>
        </div>
      )}

      {canShowVideoToggle ? (
        <button
          type="button"
          className={styles.mediaToggle}
          aria-label="Pause ambient studio video"
          aria-pressed={userPaused}
          onClick={() => setUserPaused((prev) => !prev)}
        >
          {userPaused ? (
            <>
              <Play size={14} strokeWidth={2} aria-hidden="true" />
              <span>Play</span>
            </>
          ) : (
            <>
              <Pause size={14} strokeWidth={2} aria-hidden="true" />
              <span>Pause</span>
            </>
          )}
        </button>
      ) : null}
    </div>
  );
}
