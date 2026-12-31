import {
  Award,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Moon,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import type { WeekPhase, WorkoutDay } from '../../types/workout';
import { formatShortDate, getAdjacentDate } from '../../utils/dateUtils';
import styles from './TodayView.module.css';

const LIGHT_DISMISS_ATTRS = { closedby: 'any' } as Record<string, string>;

function supportsClosedBy(): boolean {
  return typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
}

export interface DaySwitcherProps {
  readonly day: WorkoutDay;
  readonly defaultDate: string;
  readonly dateNotice?: string | null;
  readonly phases: readonly WeekPhase[];
  readonly plan: readonly WorkoutDay[];
  readonly completedDates: readonly string[];
  readonly restProtectedDates: readonly string[];
  readonly customDates: readonly string[];
  readonly onSelectDate: (date: string) => void;
}

export function DaySwitcher({
  day,
  defaultDate,
  dateNotice,
  phases,
  plan,
  completedDates,
  restProtectedDates,
  customDates,
  onSelectDate,
}: DaySwitcherProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pickerTitleId = useId();

  const prevDate = getAdjacentDate(day.date, -1);
  const nextDate = getAdjacentDate(day.date, 1);
  const completedSet = new Set(completedDates);
  const restSet = new Set(restProtectedDates);
  const customSet = new Set(customDates);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (pickerOpen) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          try {
            dialog.showModal();
          } catch {
            dialog.setAttribute('open', '');
          }
        } else {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
  }, [pickerOpen]);

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog || event.target !== dialog || supportsClosedBy()) {
      return;
    }
    if (event.clientX === 0 && event.clientY === 0) {
      return;
    }
    const rect = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (!inside) {
      setPickerOpen(false);
    }
  };

  const showNoticeRow =
    (Boolean(dateNotice) && day.date === defaultDate) ||
    Boolean(day.milestone) ||
    restSet.has(day.date) ||
    day.date !== defaultDate;

  return (
    <div className={`${styles.switcher} ${styles.colMain}`}>
      <div className={styles.switcherBar}>
        <button
          type="button"
          className={styles.navArrow}
          disabled={!prevDate}
          aria-label={prevDate ? `Previous day: ${formatShortDate(prevDate)}` : 'Previous day'}
          onClick={() => {
            if (prevDate) onSelectDate(prevDate);
          }}
        >
          <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        </button>

        <button
          type="button"
          className={styles.dateTrigger}
          onClick={() => setPickerOpen(true)}
          aria-label={`Choose workout day, currently ${formatShortDate(day.date)}, Day ${day.dayNumber} of 31`}
        >
          <Calendar size={16} strokeWidth={1.9} aria-hidden="true" />
          <span className={styles.dateTriggerMain}>{formatShortDate(day.date)}</span>
          <span className={styles.dateTriggerCount}>{`Day ${day.dayNumber}/31`}</span>
        </button>

        <button
          type="button"
          className={styles.navArrow}
          disabled={!nextDate}
          aria-label={nextDate ? `Next day: ${formatShortDate(nextDate)}` : 'Next day'}
          onClick={() => {
            if (nextDate) onSelectDate(nextDate);
          }}
        >
          <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.phaseStrip} role="group" aria-label="Jump to training week">
        {phases.map((phase) => (
          <button
            key={phase.id}
            type="button"
            className={styles.phaseChip}
            aria-pressed={day.phaseId === phase.id}
            onClick={() => onSelectDate(phase.startDate)}
          >
            {phase.shortLabel}
          </button>
        ))}
      </div>

      {showNoticeRow ? (
        <div className={styles.noticeRow}>
          {dateNotice && day.date === defaultDate ? (
            <span className={styles.noticePill}>
              <Sparkles size={13} strokeWidth={2} aria-hidden="true" />
              <span>{dateNotice}</span>
            </span>
          ) : null}

          {day.milestone ? (
            <span className={styles.milestonePill}>
              <Award size={13} strokeWidth={2} aria-hidden="true" />
              <span>{day.milestone.badge}</span>
            </span>
          ) : null}

          {restSet.has(day.date) ? (
            <span className={styles.restPill}>
              <Moon size={13} strokeWidth={2} aria-hidden="true" />
              <span>Rest day logged</span>
            </span>
          ) : null}

          {day.date !== defaultDate ? (
            <button
              type="button"
              className={styles.jumpTodayBtn}
              onClick={() => onSelectDate(defaultDate)}
            >
              Jump to Today
            </button>
          ) : null}
        </div>
      ) : null}

      {pickerOpen ? (
        <dialog
          ref={dialogRef}
          className={styles.sheetDialog}
          aria-labelledby={pickerTitleId}
          onCancel={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setPickerOpen(false);
          }}
          onClick={handleBackdropClick}
          {...LIGHT_DISMISS_ATTRS}
        >
          <div className={styles.sheetHeader}>
            <div>
              <h2 id={pickerTitleId} className={styles.sheetTitle}>
                January 2027
              </h2>
              <p className={styles.sheetSub}>Pick any of the 31 wrist-safe sessions.</p>
            </div>
            <button
              type="button"
              className={styles.sheetClose}
              aria-label="Close day picker"
              onClick={() => setPickerOpen(false)}
            >
              <X size={20} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.pickerPhaseList}>
            {phases.map((phase) => {
              const phaseDays = plan.filter((item) => item.phaseId === phase.id);
              return (
                <div key={phase.id}>
                  <p className={styles.pickerPhaseTitle}>{`${phase.shortLabel} · ${phase.title}`}</p>
                  <ul role="list" className={styles.pickerGrid}>
                    {phaseDays.map((item) => {
                      const isCurrent = item.date === day.date;
                      const isDone = completedSet.has(item.date);
                      const isRest = restSet.has(item.date);
                      const isCustom = customSet.has(item.date);
                      const statusSuffix = isDone
                        ? ', completed'
                        : isRest
                          ? ', rest day'
                          : isCustom
                            ? ', customized'
                            : '';
                      return (
                        <li key={item.date}>
                          <button
                            type="button"
                            className={styles.pickerDayBtn}
                            aria-current={isCurrent ? 'date' : undefined}
                            data-done={isDone ? 'true' : 'false'}
                            aria-label={`Day ${item.dayNumber}, ${formatShortDate(item.date)}${statusSuffix}`}
                            onClick={() => {
                              setPickerOpen(false);
                              onSelectDate(item.date);
                            }}
                          >
                            <span className={styles.pickerDayDow}>{item.dayOfWeek}</span>
                            <span className={styles.pickerDayNum}>
                              <span>{item.dayNumber}</span>
                              {isDone ? <Check size={12} strokeWidth={2.6} aria-hidden="true" /> : null}
                              {!isDone && item.milestone ? (
                                <Award size={12} strokeWidth={2.2} aria-hidden="true" />
                              ) : null}
                              {!isDone && !item.milestone && isRest ? (
                                <Moon size={11} strokeWidth={2.2} aria-hidden="true" />
                              ) : null}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
