import { RotateCcw, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef } from 'react';
import type { MouseEvent } from 'react';
import type {
  EquipmentItemId,
  EquipmentProfile,
  Exercise,
  ExerciseId,
} from '../../types/workout';
import { WristSafeBadge } from '../common/WristSafeBadge';
import styles from './TodayView.module.css';

const LIGHT_DISMISS_ATTRS = { closedby: 'any' } as Record<string, string>;

function supportsClosedBy(): boolean {
  return typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
}

export interface SwapSheetProps {
  readonly open: boolean;
  readonly currentExercise: Exercise | null;
  readonly defaultExercise: Exercise | null;
  readonly candidateIds: readonly ExerciseId[];
  readonly exercises: Readonly<Record<ExerciseId, Exercise>>;
  readonly equipmentProfile: EquipmentProfile;
  readonly equipmentProfileLabel: string;
  readonly equipmentLabels: Readonly<Record<EquipmentItemId, string>>;
  readonly isCustomSwap: boolean;
  readonly onSelectExercise: (exerciseId: ExerciseId | null) => void;
  readonly onClose: () => void;
}

export function SwapSheet({
  open,
  currentExercise,
  defaultExercise,
  candidateIds,
  exercises,
  equipmentProfile,
  equipmentProfileLabel,
  equipmentLabels,
  isCustomSwap,
  onSelectExercise,
  onClose,
}: SwapSheetProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open) {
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
  }, [open]);

  const { matching, other } = useMemo(() => {
    const seen = new Set<string>();
    const matchList: Exercise[] = [];
    const otherList: Exercise[] = [];

    for (const id of candidateIds) {
      if (seen.has(id)) {
        continue;
      }
      seen.add(id);
      const item = exercises[id];
      if (!item || item.wristLoad !== 'none') {
        continue;
      }
      if (item.profiles.includes(equipmentProfile)) {
        matchList.push(item);
      } else {
        otherList.push(item);
      }
    }
    return { matching: matchList, other: otherList };
  }, [candidateIds, equipmentProfile, exercises]);

  if (!open || !currentExercise) {
    return null;
  }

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
      onClose();
    }
  };

  const renderOption = (option: Exercise, matchesProfile: boolean) => {
    const isCurrent = option.id === currentExercise.id;
    const isDefault = defaultExercise?.id === option.id;
    const gear = option.equipment
      .filter((item) => item !== 'none')
      .map((item) => equipmentLabels[item] ?? item);
    const gearText = gear.length > 0 ? gear.join(' + ') : 'Bodyweight';

    return (
      <li key={option.id}>
        <button
          type="button"
          className={styles.swapOptionBtn}
          aria-current={isCurrent ? 'true' : undefined}
          onClick={() => onSelectExercise(isDefault ? null : option.id)}
        >
          <span className={styles.swapOptionTop}>
            <span className={styles.swapOptionName}>{option.name}</span>
            <WristSafeBadge compact />
          </span>
          <span className={styles.swapOptionMeta}>
            <span className={styles.swapMetaChip}>{gearText}</span>
            {matchesProfile ? (
              <span className={styles.swapMetaChip}>{`Matches ${equipmentProfileLabel}`}</span>
            ) : null}
            {option.braceComfortTier === 'all' && !option.greenOnly ? (
              <span className={styles.swapMetaChip}>Amber-friendly</span>
            ) : null}
            {isCurrent ? (
              <span className={`${styles.swapMetaChip} ${styles.swapMetaChipCurrent}`}>
                Current
              </span>
            ) : null}
          </span>
          <span className={styles.swapOptionTip}>{option.setupTip}</span>
        </button>
      </li>
    );
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.sheetDialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onClick={handleBackdropClick}
      {...LIGHT_DISMISS_ATTRS}
    >
      <div className={styles.sheetHeader}>
        <div>
          <h2 id={titleId} className={styles.sheetTitle}>
            Swap exercise
          </h2>
          <p className={styles.sheetSub}>
            Options are selected to keep your right wrist unloaded in guard.
          </p>
        </div>
        <button
          type="button"
          className={styles.sheetClose}
          aria-label="Close swap sheet"
          onClick={onClose}
        >
          <X size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      {isCustomSwap && defaultExercise ? (
        <button
          type="button"
          className={styles.swapRestoreBtn}
          onClick={() => onSelectExercise(null)}
        >
          <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
          <span>{`Restore default: ${defaultExercise.name}`}</span>
        </button>
      ) : null}

      {matching.length > 0 ? (
        <>
          <p className={styles.swapSectionLabel}>{`Ready for ${equipmentProfileLabel}`}</p>
          <ul role="list" className={styles.swapList}>
            {matching.map((item) => renderOption(item, true))}
          </ul>
        </>
      ) : null}

      {other.length > 0 ? (
        <>
          <p className={styles.swapSectionLabel}>Other verified equipment options</p>
          <ul role="list" className={styles.swapList}>
            {other.map((item) => renderOption(item, false))}
          </ul>
        </>
      ) : null}

      {matching.length === 0 && other.length === 0 ? (
        <p className={styles.sheetSub}>No additional swaps listed for this slot.</p>
      ) : null}
    </dialog>
  );
}
