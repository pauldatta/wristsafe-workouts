import type { TimelineBarSvgProps } from '../../types/store';
import type { HeartRateZone } from '../../types/workout';
import { formatDurationMinutes, formatMinutesShort } from '../../utils/dateUtils';
import styles from './common.module.css';

const VIEW_WIDTH = 450;

const ZONE_FILL: Readonly<Record<HeartRateZone, string>> = {
  1: styles.zoneFill1,
  2: styles.zoneFill2,
  3: styles.zoneFill3,
  4: styles.zoneFill4,
  5: styles.zoneFill5,
};

interface ComputedSegment {
  readonly key: string;
  readonly label: string;
  readonly seconds: number;
  readonly zone: HeartRateZone;
  readonly x: number;
  readonly width: number;
  readonly endSeconds: number;
}

export function TimelineBarSvg({
  segments,
  totalSeconds = 2700,
  elapsedSeconds,
  compact = false,
  ariaLabel = '45-minute workout timeline',
}: TimelineBarSvgProps) {
  const safeTotal = totalSeconds > 0 ? totalSeconds : 2700;
  const barHeight = compact ? 10 : 16;
  const viewHeight = compact ? barHeight : barHeight + 18;
  const gap = segments.length > 10 ? 1 : 2;

  let cursorX = 0;
  let cursorSec = 0;
  const computed: ComputedSegment[] = segments.map((seg, index) => {
    const clampedSec = Math.max(0, seg.seconds);
    const rawWidth = (clampedSec / safeTotal) * VIEW_WIDTH;
    const x = cursorX;
    cursorX += rawWidth;
    cursorSec += clampedSec;
    return {
      key: seg.id ?? `${seg.label}-${index}`,
      label: seg.label,
      seconds: clampedSec,
      zone: seg.zone,
      x,
      width: Math.max(clampedSec > 0 ? 1.5 : 0, rawWidth - (index === segments.length - 1 ? 0 : gap)),
      endSeconds: cursorSec,
    };
  });

  const hasElapsed =
    elapsedSeconds !== undefined && Number.isFinite(elapsedSeconds) && elapsedSeconds >= 0;
  const clampedElapsed = hasElapsed ? Math.min(safeTotal, elapsedSeconds) : 0;
  const elapsedX = (clampedElapsed / safeTotal) * VIEW_WIDTH;

  const ticks: { readonly x: number; readonly label: string; readonly anchor: 'start' | 'middle' | 'end' }[] = [];
  if (!compact) {
    ticks.push({ x: 0, label: '0m', anchor: 'start' });
    let lastTickX = 0;
    for (let i = 0; i < computed.length - 1; i += 1) {
      const seg = computed[i];
      const nextX = seg.x + (seg.seconds / safeTotal) * VIEW_WIDTH;
      if (nextX - lastTickX >= 36 && VIEW_WIDTH - nextX >= 38) {
        ticks.push({
          x: nextX,
          label: formatMinutesShort(seg.endSeconds),
          anchor: 'middle',
        });
        lastTickX = nextX;
      }
    }
    ticks.push({
      x: VIEW_WIDTH,
      label: formatMinutesShort(safeTotal),
      anchor: 'end',
    });
  }

  return (
    <div className={styles.timelineWrap}>
      <svg
        viewBox={`0 0 ${VIEW_WIDTH} ${viewHeight}`}
        className={styles.timelineSvg}
        role="img"
        aria-label={ariaLabel}
      >
        <rect
          x={0}
          y={0}
          width={VIEW_WIDTH}
          height={barHeight}
          rx={barHeight / 2}
          className={styles.timelineTrack}
        />

        {computed.map((seg) => (
          <rect
            key={seg.key}
            x={seg.x}
            y={0}
            width={seg.width}
            height={barHeight}
            rx={3}
            className={ZONE_FILL[seg.zone]}
          >
            <title>{`${seg.label}: ${formatDurationMinutes(seg.seconds)}, Zone ${seg.zone}`}</title>
          </rect>
        ))}

        {hasElapsed && elapsedX < VIEW_WIDTH ? (
          <rect
            x={elapsedX}
            y={0}
            width={Math.max(0, VIEW_WIDTH - elapsedX)}
            height={barHeight}
            rx={2}
            className={styles.timelineDim}
          />
        ) : null}

        {hasElapsed ? (
          <rect
            x={Math.min(VIEW_WIDTH - 2.5, Math.max(0, elapsedX - 1.25))}
            y={-1}
            width={2.5}
            height={barHeight + 2}
            rx={1.25}
            className={styles.timelinePlayhead}
          />
        ) : null}

        {ticks.map((tick) => (
          <text
            key={`${tick.x}-${tick.label}`}
            x={tick.x}
            y={barHeight + 14}
            textAnchor={tick.anchor}
            className={styles.timelineTick}
          >
            {tick.label}
          </text>
        ))}
      </svg>

      {!compact && computed.length > 0 ? (
        <ul role="list" className={styles.timelineLegend}>
          {computed.map((seg) => (
            <li key={seg.key} className={styles.timelineLegendItem}>
              <span className={styles.timelineSwatch} data-zone={seg.zone} aria-hidden="true" />
              <span>{seg.label}</span>
              <span className={styles.timelineLegendMins}>
                {formatMinutesShort(seg.seconds)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {compact && computed.length > 0 ? (
        <ol className="visually-hidden">
          {computed.map((seg) => (
            <li key={seg.key}>
              {`${seg.label}: ${formatDurationMinutes(seg.seconds)}, Zone ${seg.zone}`}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
