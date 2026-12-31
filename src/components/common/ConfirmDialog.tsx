import { useEffect, useId, useRef } from 'react';
import type { MouseEvent } from 'react';
import type { ConfirmDialogProps } from '../../types/store';
import styles from './common.module.css';

const DIALOG_LIGHT_DISMISS_ATTRS = { closedby: 'any' } as Record<string, string>;

function supportsClosedBy(): boolean {
  return typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'default',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const messageId = useId();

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

  if (!open) {
    return null;
  }

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog || event.target !== dialog || supportsClosedBy()) {
      return;
    }
    // Ignore keyboard-synthesized clicks at (0, 0).
    if (event.clientX === 0 && event.clientY === 0) {
      return;
    }
    const rect = dialog.getBoundingClientRect();
    const isInside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (!isInside) {
      onCancel();
    }
  };

  const confirmClass =
    tone === 'danger' ? styles.confirmBtnDanger : styles.confirmBtnPrimary;

  return (
    <dialog
      ref={dialogRef}
      className={styles.confirmDialog}
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }}
      onClick={handleBackdropClick}
      {...DIALOG_LIGHT_DISMISS_ATTRS}
    >
      <div className={styles.confirmBody}>
        <h2 id={titleId} className={styles.confirmTitle}>
          {title}
        </h2>
        <p id={messageId} className={styles.confirmMessage}>
          {message}
        </p>
        <div className={styles.confirmActions}>
          {tone === 'danger' ? (
            <>
              <button type="button" className={styles.confirmBtnSecondary} onClick={onCancel}>
                {cancelLabel}
              </button>
              <button type="button" className={confirmClass} onClick={onConfirm}>
                {confirmLabel}
              </button>
            </>
          ) : (
            <>
              <button type="button" className={confirmClass} onClick={onConfirm}>
                {confirmLabel}
              </button>
              <button type="button" className={styles.confirmBtnSecondary} onClick={onCancel}>
                {cancelLabel}
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
