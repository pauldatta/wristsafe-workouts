import { Flame, Play } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { ActiveTimerSnapshot, AppShellProps } from '../../types/store';
import { formatHashRoute } from '../../hooks/useHashRoute';
import { formatClock } from '../../utils/dateUtils';
import { WristSafeBadge } from '../common/WristSafeBadge';
import { BottomNav } from './BottomNav';
import { TopHeader } from './TopHeader';
import styles from './AppShell.module.css';

export interface AppShellWithTimerProps extends AppShellProps {
  readonly minimizedTimer?: ActiveTimerSnapshot | null;
  readonly onResumeTimer?: () => void;
}

export function AppShell({
  route,
  theme,
  equipmentProfile,
  equipmentProfiles,
  progress,
  isViewingDefaultDay,
  onNavigate,
  onToggleTheme,
  onSelectEquipment,
  hasBottomDock = false,
  minimizedTimer = null,
  onResumeTimer,
  children,
}: AppShellWithTimerProps) {
  const showMinimizedTimer = Boolean(
    minimizedTimer &&
      !minimizedTimer.isOpen &&
      (minimizedTimer.status === 'running' || minimizedTimer.status === 'paused') &&
      onResumeTimer,
  );

  const handleJumpToday = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    onNavigate({ view: 'today' });
  };

  return (
    <div className={styles.shell}>
      <a href="#main-content" className="visually-hidden skip-link">
        Skip to workout
      </a>

      <TopHeader
        route={route}
        theme={theme}
        equipmentProfile={equipmentProfile}
        equipmentProfiles={equipmentProfiles}
        onNavigate={onNavigate}
        onToggleTheme={onToggleTheme}
        onSelectEquipment={onSelectEquipment}
      />

      <div className={styles.ribbon} role="region" aria-label="Session status">
        <div className={styles.ribbonInner}>
          <div className={styles.ribbonLeft}>
            <WristSafeBadge />
            <span className={styles.ribbonDivider} aria-hidden="true" />
            <span className={styles.ribbonStat}>
              {`${progress.completedCount}/${progress.totalDays} days`}
            </span>
            {progress.currentStreak > 0 ? (
              <>
                <span className={styles.ribbonDivider} aria-hidden="true" />
                <span className={styles.ribbonStat}>
                  <Flame size={13} strokeWidth={2} aria-hidden="true" />
                  <span>{`${progress.currentStreak}d streak`}</span>
                </span>
              </>
            ) : null}
            {progress.restProtectedCount > 0 ? (
              <>
                <span className={styles.ribbonDivider} aria-hidden="true" />
                <span>{`${progress.restProtectedCount} rest`}</span>
              </>
            ) : null}
          </div>

          {!isViewingDefaultDay ? (
            <a
              href={formatHashRoute({ view: 'today' })}
              className={styles.ribbonJump}
              onClick={handleJumpToday}
            >
              Jump to Today
            </a>
          ) : (
            <span>Right-side caution · Stop for pain, swelling, or tingling.</span>
          )}
        </div>
      </div>

      <main
        id="main-content"
        tabIndex={-1}
        className={hasBottomDock ? `${styles.main} ${styles.mainWithDock}` : styles.main}
      >
        {children}
      </main>

      {showMinimizedTimer && minimizedTimer && onResumeTimer ? (
        <div
          className={
            hasBottomDock
              ? `${styles.miniTimerBar} ${styles.miniTimerHiddenMobile}`
              : styles.miniTimerBar
          }
        >
          <button
            type="button"
            className={styles.miniTimerBtn}
            onClick={onResumeTimer}
            aria-label={`Open workout timer, ${formatClock(minimizedTimer.stepRemainingSec)} remaining in current step`}
          >
            <span
              className={
                minimizedTimer.status === 'paused'
                  ? `${styles.miniTimerDot} ${styles.miniTimerDotPaused}`
                  : styles.miniTimerDot
              }
              aria-hidden="true"
            />
            <span className={styles.miniTimerClock}>
              {formatClock(minimizedTimer.stepRemainingSec)}
            </span>
            <span className={styles.miniTimerTitle}>
              {minimizedTimer.currentStep?.title ?? 'Guided Timer'}
            </span>
            <span className={styles.miniTimerAction}>
              <Play size={12} strokeWidth={2.2} aria-hidden="true" />
              <span>{minimizedTimer.status === 'paused' ? 'Paused' : 'Open'}</span>
            </span>
          </button>
        </div>
      ) : null}

      <footer
        className={[
          styles.footer,
          hasBottomDock ? styles.footerWithDock : '',
          showMinimizedTimer ? styles.footerWithMiniTimer : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className={styles.footerInner}>
          <p className={styles.footerText}>
            WristSafe Workouts · Right wrist · Guard on · Progress stays locally on this device.
          </p>
          <p className={styles.footerText}>
            Not medical advice. Always follow your doctor or physiotherapist.
          </p>
        </div>
      </footer>

      <BottomNav route={route} onNavigate={onNavigate} />
    </div>
  );
}
