import { useId, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  HardDrive,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { DataPortabilityCardProps } from '../../types/store';
import { ConfirmDialog } from '../common/ConfirmDialog';
import styles from './Progress.module.css';

const MAX_IMPORT_BYTES = 256 * 1024;
const EXPORT_FILENAME = 'wristsafe-progress-2027.json';

interface FeedbackState {
  readonly tone: 'safe' | 'danger';
  readonly text: string;
}

export function DataPortabilityCard({
  store,
  onNotify,
}: DataPortabilityCardProps) {
  const headingId = useId();
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const completedTotal = store.state.completedDates.length;
  const checkInTotal = Object.keys(store.state.checkIns).length;
  const customTotal = Object.keys(store.state.customOverrides).length;

  function handleExport() {
    try {
      const json = store.exportStateJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = EXPORT_FILENAME;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 250);
      const message = `Exported ${EXPORT_FILENAME} to this device.`;
      setFeedback({ tone: 'safe', text: message });
      onNotify(message, 'safe');
    } catch {
      const message = 'Could not export progress JSON in this browser.';
      setFeedback({ tone: 'danger', text: message });
      onNotify(message, 'warn');
    }
  }

  function handleTriggerImport() {
    fileInputRef.current?.click();
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    setFeedback(null);

    if (file.size > MAX_IMPORT_BYTES) {
      const message = 'Import rejected: file exceeds the 256 KB safety limit.';
      setFeedback({ tone: 'danger', text: message });
      onNotify(message, 'warn');
      input.value = '';
      return;
    }

    setIsImporting(true);
    try {
      const rawJson = await file.text();
      if (rawJson.length > MAX_IMPORT_BYTES * 2) {
        const message = 'Import rejected: file contents exceed the allowed size.';
        setFeedback({ tone: 'danger', text: message });
        onNotify(message, 'warn');
        return;
      }
      const result = store.importStateJson(rawJson);
      if (result.ok) {
        const message = 'Progress imported and verified on this device.';
        setFeedback({ tone: 'safe', text: message });
        onNotify(message, 'safe');
      } else {
        const message = result.error ?? 'Import failed: invalid WristSafe backup file.';
        setFeedback({ tone: 'danger', text: message });
        onNotify(message, 'warn');
      }
    } catch {
      const message = 'Could not read the selected file. Please choose a valid JSON backup.';
      setFeedback({ tone: 'danger', text: message });
      onNotify(message, 'warn');
    } finally {
      setIsImporting(false);
      input.value = '';
    }
  }

  function handleConfirmReset() {
    store.resetAllState();
    setConfirmOpen(false);
    const message = 'All local progress, swaps, and check-ins were reset.';
    setFeedback({ tone: 'safe', text: message });
    onNotify(message, 'info');
  }

  return (
    <section className={`card ${styles.portabilityCard}`} aria-labelledby={headingId}>
      <div className={styles.portabilityHead}>
        <div className={styles.portabilityIconWrap} aria-hidden="true">
          <HardDrive size={20} strokeWidth={1.75} />
        </div>
        <div className={styles.portabilityCopy}>
          <h3 id={headingId} className={styles.portabilityTitle}>
            Local device storage and backup
          </h3>
          <p className={styles.portabilityDesc}>
            Everything stays in this browser with zero accounts, zero cloud sync, and zero tracking.
            Export a JSON backup before switching phones or clearing browser data.
          </p>
          <p className={styles.portabilityMeta}>
            Saved now: <span className="tabular">{completedTotal}</span> completed days ·{' '}
            <span className="tabular">{customTotal}</span> custom days ·{' '}
            <span className="tabular">{checkInTotal}</span> brace check-ins
          </p>
        </div>
      </div>

      <div className={styles.portabilityActions}>
        <div className={styles.portabilityPrimaryGroup}>
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={handleExport}
          >
            <Download size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>Export Progress JSON</span>
          </button>

          <button
            type="button"
            className={styles.btnSecondary}
            onClick={handleTriggerImport}
            disabled={isImporting}
          >
            <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{isImporting ? 'Checking file...' : 'Import Progress JSON'}</span>
          </button>

          <label htmlFor={fileInputId} className="visually-hidden">
            Choose a WristSafe progress JSON backup file
          </label>
          <input
            id={fileInputId}
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
          />
        </div>

        <button
          type="button"
          className={styles.btnDanger}
          onClick={() => setConfirmOpen(true)}
        >
          <RotateCcw size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>Reset All Local Progress</span>
        </button>
      </div>

      {feedback ? (
        <div
          className={feedback.tone === 'safe' ? styles.feedbackSafe : styles.feedbackDanger}
          role={feedback.tone === 'safe' ? 'status' : 'alert'}
          aria-live="polite"
        >
          {feedback.tone === 'safe' ? (
            <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        title="Reset all local progress?"
        message="This clears every completed day, rest-protected day, checked exercise, brace check-in, and custom remixed workout on this device. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Reset Everything"
        cancelLabel="Keep My Progress"
        tone="danger"
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmOpen(false)}
      />
    </section>
  );
}
