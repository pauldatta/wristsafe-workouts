import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Moon,
  ShieldAlert,
} from 'lucide-react';
import type { CheckInGuidanceItem, CheckInTier } from '../../types/workout';
import type { AppStore, Route, ToastMessage } from '../../types/store';
import styles from './SafetyView.module.css';

export interface BraceCheckInProps {
  readonly activeDate: string;
  readonly guidance: readonly CheckInGuidanceItem[];
  readonly store: AppStore;
  readonly onNavigate: (route: Route) => void;
  readonly onNotify: (message: string, tone?: ToastMessage['tone']) => void;
}

const MAX_NOTE_LENGTH = 160;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const FALLBACK_GUIDANCE: Readonly<Record<CheckInTier, CheckInGuidanceItem>> = {
  green: {
    tier: 'green',
    label: 'Green: Feels great',
    shortLabel: 'Green',
    description: 'Comfortable in the brace with no unusual warmth, swelling, or tingling.',
    actionText: 'Train as planned while keeping 0% right-wrist load.',
  },
  amber: {
    tier: 'amber',
    label: 'Amber: Mild tightness or warmth',
    shortLabel: 'Amber',
    description:
      'Mild stiffness or warmth calls for a calmer session. Higher-demand drills automatically swap to gentler alternatives.',
    actionText: 'Switch to Gentle mode or skip floor transitions today.',
  },
  red: {
    tier: 'red',
    label: 'Red: Pain, swelling, tingling, or numbness',
    shortLabel: 'Red',
    description:
      'Skip training today and rest your wrist. Check in with your doctor or physiotherapist if symptoms persist.',
    actionText: 'Log a guilt-free rest day to protect your recovery.',
  },
};

const TIER_ORDER: readonly CheckInTier[] = ['green', 'amber', 'red'];

function parseJanDay(iso: string): number {
  const parts = iso.split('-');
  if (parts.length !== 3) {
    return 1;
  }
  const num = Number.parseInt(parts[2], 10);
  if (Number.isNaN(num) || num < 1 || num > 31) {
    return 1;
  }
  return num;
}

function toJanDate(dayNum: number): string {
  return `2027-01-${String(dayNum).padStart(2, '0')}`;
}

function formatJanLabel(iso: string): string {
  const dayNum = parseJanDay(iso);
  const weekday = WEEKDAYS[(dayNum + 3) % 7];
  return `${weekday}, Jan ${dayNum}`;
}

function renderTierIcon(tier: CheckInTier) {
  switch (tier) {
    case 'green':
      return <CheckCircle2 size={18} strokeWidth={1.9} aria-hidden="true" />;
    case 'amber':
      return <AlertTriangle size={18} strokeWidth={1.9} aria-hidden="true" />;
    case 'red':
      return <ShieldAlert size={18} strokeWidth={1.9} aria-hidden="true" />;
  }
}

export function BraceCheckIn({
  activeDate,
  guidance,
  store,
  onNavigate,
  onNotify,
}: BraceCheckInProps) {
  const dateSelectId = useId();
  const noteInputId = useId();

  const [selectedDate, setSelectedDate] = useState(activeDate);
  const existingEntry = store.state.checkIns[selectedDate];
  const [noteDraft, setNoteDraft] = useState(existingEntry?.note ?? '');
  const [selectedTier, setSelectedTier] = useState<CheckInTier | null>(
    existingEntry?.tier ?? null,
  );
  const lastActiveDateRef = useRef(activeDate);

  useEffect(() => {
    if (activeDate !== lastActiveDateRef.current) {
      lastActiveDateRef.current = activeDate;
      setSelectedDate(activeDate);
      const next = store.state.checkIns[activeDate];
      setSelectedTier(next?.tier ?? null);
      setNoteDraft(next?.note ?? '');
    }
  }, [activeDate, store.state.checkIns]);

  const guidanceMap = useMemo(() => {
    const map: Record<CheckInTier, CheckInGuidanceItem> = { ...FALLBACK_GUIDANCE };
    for (const item of guidance) {
      map[item.tier] = item;
    }
    return map;
  }, [guidance]);

  const isRestProtected = store.state.restProtectedDates.includes(selectedDate);

  const sevenDayWindow = useMemo(() => {
    const endDay = Math.max(7, parseJanDay(selectedDate));
    const startDay = Math.max(1, endDay - 6);
    const dates: string[] = [];
    for (let d = startDay; d <= endDay; d += 1) {
      dates.push(toJanDate(d));
    }
    return dates;
  }, [selectedDate]);

  const recentEntries = useMemo(() => {
    return Object.values(store.state.checkIns)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      .slice(0, 8);
  }, [store.state.checkIns]);

  function handleSelectDate(nextDate: string) {
    setSelectedDate(nextDate);
    const next = store.state.checkIns[nextDate];
    setSelectedTier(next?.tier ?? null);
    setNoteDraft(next?.note ?? '');
  }

  function handlePickTier(tier: CheckInTier) {
    setSelectedTier(tier);
    const cleaned = noteDraft.trim().slice(0, MAX_NOTE_LENGTH);
    store.saveCheckIn(selectedDate, tier, cleaned.length > 0 ? cleaned : undefined);
    const label = guidanceMap[tier].shortLabel;
    onNotify(
      `Saved ${label} brace check-in for ${formatJanLabel(selectedDate)}.`,
      tier === 'red' ? 'warn' : 'safe',
    );
  }

  function handleSaveNote() {
    if (!selectedTier) {
      onNotify('Choose Green, Amber, or Red first to save a note.', 'info');
      return;
    }
    const cleaned = noteDraft.trim().slice(0, MAX_NOTE_LENGTH);
    store.saveCheckIn(selectedDate, selectedTier, cleaned.length > 0 ? cleaned : undefined);
    onNotify(`Updated check-in note for ${formatJanLabel(selectedDate)}.`, 'safe');
  }

  function handleLogRestDay() {
    if (!isRestProtected) {
      store.toggleRestProtected(selectedDate);
      onNotify(
        `Logged guilt-free rest day for ${formatJanLabel(selectedDate)}.`,
        'info',
      );
    } else {
      store.toggleRestProtected(selectedDate);
      onNotify(`Removed rest-day mark for ${formatJanLabel(selectedDate)}.`, 'info');
    }
  }

  function handleOpenGentleRemix() {
    store.setIntensity('gentle');
    onNavigate({ view: 'remix', date: selectedDate });
  }

  const activeGuidance = selectedTier ? guidanceMap[selectedTier] : null;
  const noteChanged = (existingEntry?.note ?? '') !== noteDraft.trim();

  return (
    <div className={`card ${styles.checkInCard}`}>
      <div className={styles.checkInTop}>
        <div>
          <h3 className={styles.checkInTitle}>How does your right wrist feel?</h3>
          <p className={styles.checkInSub}>
            Log a quick check-in before training. Everything stays private on this device.
          </p>
        </div>

        <div className={styles.checkInDateWrap}>
          <label htmlFor={dateSelectId} className={styles.checkInDateLabel}>
            Day
          </label>
          <select
            id={dateSelectId}
            className={styles.checkInDateSelect}
            value={selectedDate}
            onChange={(event) => handleSelectDate(event.target.value)}
          >
            {Array.from({ length: 31 }, (_, idx) => {
              const iso = toJanDate(idx + 1);
              return (
                <option key={iso} value={iso}>
                  {formatJanLabel(iso)}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div className={styles.tierGrid} role="group" aria-label="Right wrist comfort tier">
        {TIER_ORDER.map((tier) => {
          const item = guidanceMap[tier];
          const isSelected = selectedTier === tier;
          return (
            <button
              key={tier}
              type="button"
              className={styles.tierBtn}
              data-tier={tier}
              aria-pressed={isSelected}
              onClick={() => handlePickTier(tier)}
            >
              <span className={styles.tierBtnHead}>
                {renderTierIcon(tier)}
                <span className={styles.tierBtnLabel}>{item.label}</span>
              </span>
              <span className={styles.tierBtnDesc}>{item.description}</span>
            </button>
          );
        })}
      </div>

      {activeGuidance ? (
        <div
          className={styles.tierGuidanceBox}
          data-tier={activeGuidance.tier}
          role="status"
          aria-live="polite"
        >
          <p className={styles.tierGuidanceText}>
            <strong>{activeGuidance.shortLabel}:</strong> {activeGuidance.actionText}
            {activeGuidance.tier === 'amber'
              ? ' Today view automatically swaps higher-demand drills to gentler alternatives.'
              : ''}
            {activeGuidance.tier === 'red'
              ? ' Skip training today and check with your clinician if symptoms persist.'
              : ''}
          </p>

          <div className={styles.tierGuidanceActions}>
            {activeGuidance.tier === 'amber' ? (
              <>
                <button
                  type="button"
                  className={styles.guidanceBtn}
                  onClick={handleOpenGentleRemix}
                >
                  <span>Remix in Gentle mode</span>
                  <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={styles.guidanceBtnGhost}
                  onClick={() => onNavigate({ view: 'today', date: selectedDate })}
                >
                  <span>Open {formatJanLabel(selectedDate)}</span>
                </button>
              </>
            ) : null}

            {activeGuidance.tier === 'red' ? (
              <button
                type="button"
                className={isRestProtected ? styles.guidanceBtnSaved : styles.guidanceBtnDanger}
                onClick={handleLogRestDay}
              >
                {isRestProtected ? (
                  <>
                    <Check size={16} strokeWidth={2.25} aria-hidden="true" />
                    <span>Rest day logged (tap to undo)</span>
                  </>
                ) : (
                  <>
                    <Moon size={16} strokeWidth={2} aria-hidden="true" />
                    <span>Log Guilt-Free Rest Day</span>
                  </>
                )}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className={styles.noteField}>
        <div className={styles.noteLabelRow}>
          <label htmlFor={noteInputId} className={styles.noteLabel}>
            Optional short note
          </label>
          <span className={styles.noteCounter}>
            <span className="tabular">{noteDraft.length}</span> / {MAX_NOTE_LENGTH}
          </span>
        </div>
        <div className={styles.noteInputRow}>
          <input
            id={noteInputId}
            type="text"
            className={styles.noteInput}
            maxLength={MAX_NOTE_LENGTH}
            value={noteDraft}
            placeholder="Example: Slight stiffness after waking, loosened up after shower."
            onChange={(event) => setNoteDraft(event.target.value.slice(0, MAX_NOTE_LENGTH))}
          />
          <button
            type="button"
            className={styles.saveNoteBtn}
            disabled={!selectedTier || !noteChanged}
            onClick={handleSaveNote}
          >
            Save note
          </button>
        </div>
      </div>

      <div className={styles.stripBlock}>
        <span className={styles.stripHeading}>7-day comfort snapshot</span>
        <ul className={styles.sevenDayStrip} role="list">
          {sevenDayWindow.map((iso) => {
            const entry = store.state.checkIns[iso];
            const tier = entry?.tier;
            const dayNum = parseJanDay(iso);
            const weekday = WEEKDAYS[(dayNum + 3) % 7];
            const isCurrent = iso === selectedDate;
            return (
              <li key={iso} className={styles.sevenDayItem}>
                <button
                  type="button"
                  className={styles.sevenDayBtn}
                  data-tier={tier ?? 'none'}
                  data-current={isCurrent ? 'true' : 'false'}
                  aria-label={`${weekday} Jan ${dayNum}: ${tier ? guidanceMap[tier].shortLabel : 'no check-in logged'}`}
                  aria-current={isCurrent ? 'date' : undefined}
                  onClick={() => handleSelectDate(iso)}
                >
                  <span className={styles.sevenDayWd}>{weekday}</span>
                  <span className={styles.sevenDayNum}>{dayNum}</span>
                  <span className={styles.sevenDayState}>
                    {tier ? guidanceMap[tier].shortLabel : 'Open'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {recentEntries.length > 0 ? (
        <div className={styles.historyBlock}>
          <span className={styles.stripHeading}>Recent check-ins</span>
          <ul className={styles.historyList} role="list">
            {recentEntries.map((entry) => (
              <li key={entry.date} className={styles.historyItem}>
                <button
                  type="button"
                  className={styles.historyBtn}
                  onClick={() => handleSelectDate(entry.date)}
                >
                  <span className={styles.historyDate}>{formatJanLabel(entry.date)}</span>
                  <span className={styles.historyPill} data-tier={entry.tier}>
                    {guidanceMap[entry.tier].shortLabel}
                  </span>
                  <span className={styles.historyNote}>
                    {entry.note ? entry.note : 'No note added'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
