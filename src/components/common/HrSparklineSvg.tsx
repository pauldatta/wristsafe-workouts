import type { HrSparklineSvgProps } from '../../types/store';
import type { HeartRateZone } from '../../types/workout';
import styles from './common.module.css';

const ZONES: readonly HeartRateZone[] = [1, 2, 3, 4, 5];

const ZONE_NAMES: Readonly<Record<HeartRateZone, string>> = {
  1: 'Recovery',
  2: 'Base',
  3: 'Tempo',
  4: 'Threshold',
  5: 'Peak',
};

const ZONE_FILL: Readonly<Record<HeartRateZone, string>> = {
  1: styles.zoneFill1,
  2: styles.zoneFill2,
  3: styles.zoneFill3,
  4: styles.zoneFill4,
  5: styles.zoneFill5,
};

function formatMinValue(value: number): string {
  if (value <= 0) {
    return '0m';
  }
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded}m`;
}

export function HrSparklineSvg({
  profile,
  zoneMinutes,
  ariaLabel = 'Heart rate zone profile',
}: HrSparklineSvgProps) {
  if (zoneMinutes) {
    const values = ZONES.map((zone) => Math.max(0, zoneMinutes[zone] ?? 0));
    const maxVal = Math.max(10, ...values);
    const barStartX = 88;
    const barMaxWidth = 172;
    const rowHeight = 22;
    const viewHeight = ZONES.length * rowHeight + 4;

    return (
      <div className={styles.sparklineWrap}>
        <svg
          viewBox={`0 0 300 ${viewHeight}`}
          className={styles.sparklineSvg}
          role="img"
          aria-label={ariaLabel}
        >
          {ZONES.map((zone, index) => {
            const minutes = values[index];
            const y = index * rowHeight + 2;
            const width = minutes > 0 ? Math.max(6, (minutes / maxVal) * barMaxWidth) : 0;
            return (
              <g key={zone}>
                <text x={0} y={y + 13} className={styles.sparklineAxisLabel}>
                  {`Z${zone}`}
                </text>
                <text x={22} y={y + 13} className={styles.sparklineSubLabel}>
                  {ZONE_NAMES[zone]}
                </text>
                <rect
                  x={barStartX}
                  y={y + 4}
                  width={barMaxWidth}
                  height={11}
                  rx={5.5}
                  className={styles.sparklineTrack}
                />
                {width > 0 ? (
                  <rect
                    x={barStartX}
                    y={y + 4}
                    width={width}
                    height={11}
                    rx={5.5}
                    className={ZONE_FILL[zone]}
                  >
                    <title>{`Zone ${zone} ${ZONE_NAMES[zone]}: ${formatMinValue(minutes)}`}</title>
                  </rect>
                ) : null}
                <text
                  x={298}
                  y={y + 13}
                  textAnchor="end"
                  className={
                    minutes > 0
                      ? `${styles.sparklineValueLabel} ${styles.sparklineValueActive}`
                      : styles.sparklineValueLabel
                  }
                >
                  {formatMinValue(minutes)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  const samples = profile.length > 0 ? profile : ([1, 2, 2, 1] as const);
  const viewWidth = 220;
  const chartHeight = 40;
  const slot = viewWidth / samples.length;
  const gap = samples.length > 24 ? 1 : 2.5;

  return (
    <div className={styles.sparklineWrap}>
      <svg
        viewBox={`0 0 ${viewWidth} ${chartHeight + 4}`}
        className={styles.sparklineSvg}
        role="img"
        aria-label={ariaLabel}
      >
        <line x1={0} y1={chartHeight} x2={viewWidth} y2={chartHeight} className={styles.sparklineBaseline} />
        {samples.map((zone, index) => {
          const height = 6 + (zone / 5) * (chartHeight - 8);
          return (
            <rect
              key={`${index}-${zone}`}
              x={index * slot}
              y={chartHeight - height}
              width={Math.max(2, slot - gap)}
              height={height}
              rx={2}
              className={ZONE_FILL[zone]}
            >
              <title>{`Segment ${index + 1}: Zone ${zone}`}</title>
            </rect>
          );
        })}
      </svg>
    </div>
  );
}
