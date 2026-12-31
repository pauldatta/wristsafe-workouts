import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../../types/store';
import styles from './common.module.css';

export interface ToastRegionProps {
  readonly toasts: readonly ToastMessage[];
  readonly onDismiss?: (id: string) => void;
  readonly hasBottomDock?: boolean;
}

export function ToastRegion({
  toasts,
  onDismiss,
  hasBottomDock = false,
}: ToastRegionProps) {
  const regionClass = hasBottomDock
    ? `${styles.toastRegion} ${styles.toastRegionWithDock}`
    : styles.toastRegion;

  return (
    <div className={regionClass} role="status" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => {
        const tone = toast.tone ?? 'info';
        return (
          <div key={toast.id} className={styles.toastItem} data-tone={tone}>
            {tone === 'safe' ? (
              <CheckCircle2 size={18} strokeWidth={2} className={styles.toastIcon} aria-hidden="true" />
            ) : tone === 'warn' ? (
              <AlertTriangle size={18} strokeWidth={2} className={styles.toastIcon} aria-hidden="true" />
            ) : (
              <Info size={18} strokeWidth={2} className={styles.toastIcon} aria-hidden="true" />
            )}
            <span className={styles.toastText}>{toast.text}</span>
            {onDismiss ? (
              <button
                type="button"
                className={styles.toastDismiss}
                aria-label="Dismiss notification"
                onClick={() => onDismiss(toast.id)}
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
