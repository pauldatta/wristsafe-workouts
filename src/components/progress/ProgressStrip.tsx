import { useId } from 'react';
import { CheckCircle2, Clock, Dumbbell, Flame, Moon } from 'lucide-react';
import type { ProgressStripProps } from '../../types/store';
import styles from './Progress.module.css';

function clampRatio(value: number, total: number): number {
  if (total <= 0 || value <= 0) {
    return 0;
  }
  return Math.min(1, value / total);
}

export function ProgressStrip({
  progress,
  equipmentLabel,
  compact = false,
}: ProgressStripProps) {
  const headingId = useId();
  const {
    completedCount,
    restProtectedCount,
    totalDays,
    totalMinutes,
    currentStreak,
    weeklyCounts,
  } = progress;

  const safeTotal = totalDays > 0 ? totalDays : 31;
  const completedRatio = clampRatio(completedCount, safeTotal);
  const restRatio = Math.min(
    1 - completedRatio,
    clampRatio(restProtectedCount, safeTotal),
  );
  const pct = Math.round(completedRatio * 100);

  const trackWidth = 310;
  const completedBarW = Math.round(completedRatio * trackWidth * 10) / 10;
  const restBarW = Math.round(restRatio * trackWidth * 10) / 10;

  return (
    <section
      className={styles.strip}
      data-compact={compact ? 'true' : 'false'}
      aria-labelledby={headingId}
    >
      <div className={styles.stripHeader}>
        <h2 id={headingId} className={styles.stripTitle}>
          January 2027 momentum
        </h2>
        <span className={styles.pctBadge}>
          <span className="tabular">{pct}%</span> complete
        </span>
      </div>

      <dl className={styles.statBand}>
        <div className={styles.statItem}>
          <dt className={styles.statLabel}>
            <CheckCircle2 className={styles.statIcon} size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Days done</span>
          </dt>
          <dd className={styles.statValue}>
            <span className="tabular">{completedCount}</span>
            <span className={styles.statUnit}> / {safeTotal}</span>
          </dd>
          {restProtectedCount > 0 ? (
            <dd className={styles.statSub}>
              <Moon size={13} strokeWidth={1.75} aria-hidden="true" />
              <span className="tabular">+{restProtectedCount} rest protected</span>
            </dd>
          ) : null}
        </div>

        <div className={styles.statItem}>
          <dt className={styles.statLabel}>
            <Clock className={styles.statIcon} size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Safe minutes</span>
          </dt>
          <dd className={styles.statValue}>
            <span className="tabular">{totalMinutes.toLocaleString('en-US')}</span>
            <span className={styles.statUnit}> min</span>
          </dd>
          <dd className={styles.statSub}>Right wrist · Guard on</dd>
        </div>

        <div className={styles.statItem}>
          <dt className={styles.statLabel}>
            <Flame className={styles.statIconAccent} size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Current streak</span>
          </dt>
          <dd className={styles.statValue}>
            <span className="tabular">{currentStreak}</span>
            <span className={styles.statUnit}> {currentStreak === 1 ? 'day' : 'days'}</span>
          </dd>
          <dd className={styles.statSub}>
            {currentStreak >= 7 ? 'Strong rhythm' : 'Every session counts'}
          </dd>
        </div>

        <div className={styles.statItem}>
          <dt className={styles.statLabel}>
            <Dumbbell className={styles.statIconMuted} size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Active kit</span>
          </dt>
          <dd className={styles.statValueText}>{equipmentLabel}</dd>
          <dd className={styles.statSub}>Switch anytime</dd>
        </div>
      </dl>

      {!compact ? (
        <div className={styles.overallBarWrap}>
          <progress
            className="visually-hidden"
            value={completedCount}
            max={safeTotal}
            aria-label={`Overall progress: ${completedCount} of ${safeTotal} days completed`}
          />
          <svg
            className={styles.overallSvg}
            viewBox={`0 0 ${trackWidth} 10`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <rect
              className={styles.barTrack}
              x={0}
              y={0}
              width={trackWidth}
              height={10}
              rx={5}
            />
            {completedBarW > 0 ? (
              <rect
                className={styles.barDone}
                x={0}
                y={0}
                width={completedBarW}
                height={10}
                rx={5}
              />
            ) : null}
            {restBarW > 0 ? (
              <rect
                className={styles.barRest}
                x={completedBarW}
                y={0}
                width={restBarW}
                height={10}
                rx={completedBarW > 0 ? 2 : 5}
              />
            ) : null}
          </svg>
        </div>
      ) : null}

      {weeklyCounts.length > 0 ? (
        <ul className={styles.weekBars} role="list" aria-label="Weekly completion breakdown">
          {weeklyCounts.map((week) => {
            const weekTotal = week.total > 0 ? week.total : 1;
            const doneW = Math.round(clampRatio(week.completed, weekTotal) * 1000) / 10;
            const restW =
              Math.round(
                Math.min(1 - clampRatio(week.completed, weekTotal), clampRatio(week.restProtected, weekTotal)) *
                  1000,
              ) / 10;
            const labelText =
              week.restProtected > 0
                ? `${week.shortLabel}: ${week.completed} completed and ${week.restProtected} rest protected of ${week.total} days`
                : `${week.shortLabel}: ${week.completed} of ${week.total} days completed`;

            return (
              <li key={week.phaseId} className={styles.weekBarItem}>
                <div className={styles.weekBarMeta}>
                  <span className={styles.weekShort}>{week.shortLabel}</span>
                  <span className={styles.weekCount}>
                    {week.completed}/{week.total}
                  </span>
                </div>
                <progress
                  className="visually-hidden"
                  value={week.completed}
                  max={weekTotal}
                  aria-label={labelText}
                />
                <svg
                  className={styles.weekSvg}
                  viewBox="0 0 100 8"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect
                    className={styles.barTrack}
                    x={0}
                    y={0}
                    width={100}
                    height={8}
                    rx={4}
                  />
                  {doneW > 0 ? (
                    <rect
                      className={styles.barDone}
                      x={0}
                      y={0}
                      width={doneW}
                      height={8}
                      rx={4}
                    />
                  ) : null}
                  {restW > 0 ? (
                    <rect
                      className={styles.barRest}
                      x={doneW}
                      y={0}
                      width={restW}
                      height={8}
                      rx={doneW > 0 ? 1.5 : 4}
                    />
                  ) : null}
                </svg>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
