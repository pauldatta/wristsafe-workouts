import { useMemo } from 'react';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Droplets,
  Footprints,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { SafetyViewProps } from '../../types/store';
import { StudioMedia } from '../common/StudioMedia';
import { WristSafeBadge } from '../common/WristSafeBadge';
import { DataPortabilityCard } from '../progress/DataPortabilityCard';
import { ProgressStrip } from '../progress/ProgressStrip';
import { BraceCheckIn } from './BraceCheckIn';
import { GreenVsNoGrid } from './GreenVsNoGrid';
import { OneHandCheatSheet } from './OneHandCheatSheet';
import styles from './SafetyView.module.css';

export function SafetyView({
  safetyGuide,
  activeDate,
  store,
  progress,
  equipmentProfiles,
  onNavigate,
  onNotify,
}: SafetyViewProps) {
  const equipmentLabel = useMemo(() => {
    const match = equipmentProfiles.find((p) => p.id === store.state.equipmentProfile);
    return match?.shortLabel ?? match?.label ?? store.state.equipmentProfile;
  }, [equipmentProfiles, store.state.equipmentProfile]);

  function scrollToRedFlags() {
    const target = document.getElementById('safety-red-flags');
    if (!target) {
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroMediaWrap}>
          <StudioMedia
            posterFile="safety-playbook.webp"
            alt="Minimalist sunlit pale oak bench holding a sleek matte charcoal wrist brace beside a terracotta flip-top water bottle, folded oatmeal towel, and phone face up."
            category="recovery"
            focal="center"
            priority="high"
            ratio="wide"
          />
        </div>

        <div className={styles.heroCopy}>
          <div className={styles.heroMeta}>
            <span className="eyebrow">Wrist-Safe Playbook</span>
            <WristSafeBadge label="0% Right Wrist Load" />
          </div>
          <h1>Train smart while your wrist heals</h1>
          <p className={styles.heroLead}>
            Clear, practical guardrails for keeping your legs, engine, and left side strong while
            your right wrist rests comfortably inside its brace.
          </p>
        </div>

        <div className={`note note-warn ${styles.disclaimerBox}`} role="note">
          <div className={styles.disclaimerBody}>
            <AlertTriangle size={19} strokeWidth={2} aria-hidden="true" />
            <p>{safetyGuide.disclaimer}</p>
          </div>
          <button
            type="button"
            className={styles.redFlagJumpBtn}
            onClick={scrollToRedFlags}
          >
            <ShieldAlert size={16} strokeWidth={2} aria-hidden="true" />
            <span>Stop-immediately red flags</span>
          </button>
        </div>
      </header>

      <section className={styles.section} aria-labelledby="safety-checkin-heading">
        <div className="section-head">
          <span className="sec-num">01</span>
          <h2 id="safety-checkin-heading">Daily brace check-in</h2>
        </div>
        <BraceCheckIn
          activeDate={activeDate}
          guidance={safetyGuide.checkInGuidance}
          store={store}
          onNavigate={onNavigate}
          onNotify={onNotify}
        />
      </section>

      {safetyGuide.sixRules.length > 0 ? (
        <section className={styles.section} aria-labelledby="safety-rules-heading">
          <div className="section-head">
            <span className="sec-num">02</span>
            <h2 id="safety-rules-heading">Six core studio rules</h2>
          </div>
          <ol className={styles.rulesGrid} role="list">
            {safetyGuide.sixRules.map((rule, idx) => (
              <li key={rule.id} className={styles.ruleCard}>
                <span className={styles.ruleNum}>{String(idx + 1).padStart(2, '0')}</span>
                <h3 className={styles.ruleTitle}>{rule.title}</h3>
                <p className={styles.ruleSummary}>{rule.summary}</p>
                {rule.cue ? <p className={styles.ruleCue}>{rule.cue}</p> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className={styles.section} aria-labelledby="safety-matrix-heading">
        <div className="section-head">
          <span className="sec-num">03</span>
          <h2 id="safety-matrix-heading">Green light vs hard no</h2>
        </div>
        <GreenVsNoGrid
          greenLightItems={safetyGuide.greenLightItems}
          hardNoItems={safetyGuide.hardNoItems}
        />
      </section>

      <section className={styles.section} aria-labelledby="safety-cheatsheet-heading">
        <div className="section-head">
          <span className="sec-num">04</span>
          <h2 id="safety-cheatsheet-heading">One-handed gym-floor cheat sheet</h2>
        </div>
        <OneHandCheatSheet
          items={safetyGuide.cheatSheet}
          floorTransitionSteps={safetyGuide.floorTransitionSteps}
        />
      </section>

      <section className={styles.section} aria-labelledby="safety-science-heading">
        <div className="section-head">
          <span className="sec-num">05</span>
          <h2 id="safety-science-heading">Upper-body cross-education</h2>
        </div>

        <div className={styles.scienceGrid}>
          <article className={`card ${styles.scienceCard}`}>
            <div className={styles.scienceHead}>
              <span className={styles.scienceIconWrap} aria-hidden="true">
                <Brain size={20} strokeWidth={1.75} />
              </span>
              <h3 className={styles.scienceTitle}>{safetyGuide.crossEducation.title}</h3>
            </div>
            <p className={styles.scienceSummary}>{safetyGuide.crossEducation.summary}</p>
            <ul className={styles.bulletList} role="list">
              {safetyGuide.crossEducation.keyPoints.map((point, idx) => (
                <li key={`ce-${idx}`} className={styles.bulletItem}>
                  <CheckCircle2
                    className={styles.bulletIconSafe}
                    size={16}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <div className="note note-safe">
              <strong>Myth check:</strong> {safetyGuide.crossEducation.mythBuster}
            </div>
          </article>

          <aside className={`card ${styles.cuffCard}`} aria-labelledby="safety-cuff-heading">
            <h3 id="safety-cuff-heading" className={styles.cuffTitle}>
              Why no right-arm cuffs?
            </h3>
            <p className={styles.cuffBody}>{safetyGuide.cuffExclusionNote}</p>
          </aside>
        </div>
      </section>

      <section
        id="safety-red-flags"
        className={styles.section}
        aria-labelledby="safety-care-heading"
      >
        <div className="section-head">
          <span className="sec-num">06</span>
          <h2 id="safety-care-heading">Brace hygiene, swelling, and red flags</h2>
        </div>

        <div className={`card ${styles.redFlagsCard}`}>
          <div className={styles.redFlagsHead}>
            <ShieldAlert size={22} strokeWidth={2} aria-hidden="true" />
            <div>
              <h3 className={styles.redFlagsTitle}>Stop immediately if you notice</h3>
              <p className={styles.redFlagsSub}>
                End the session right away and speak with your doctor or physiotherapist if any sign
                below shows up or lingers.
              </p>
            </div>
          </div>
          <ul className={styles.redFlagsList} role="list">
            {safetyGuide.redFlags.map((flag, idx) => (
              <li key={`rf-${idx}`} className={styles.redFlagItem}>
                <AlertTriangle size={16} strokeWidth={2} aria-hidden="true" />
                <span>{flag}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.careGrid}>
          <article className={`card ${styles.careCard}`}>
            <div className={styles.careHead}>
              <Sparkles size={18} strokeWidth={1.75} aria-hidden="true" />
              <h3 className={styles.careTitle}>Brace hygiene</h3>
            </div>
            <ul className={styles.bulletList} role="list">
              {safetyGuide.braceHygiene.map((tip, idx) => (
                <li key={`hyg-${idx}`} className={styles.bulletItem}>
                  <span className={styles.bulletDot} aria-hidden="true" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className={`card ${styles.careCard}`}>
            <div className={styles.careHead}>
              <Droplets size={18} strokeWidth={1.75} aria-hidden="true" />
              <h3 className={styles.careTitle}>Managing swelling</h3>
            </div>
            <ul className={styles.bulletList} role="list">
              {safetyGuide.swellingTips.map((tip, idx) => (
                <li key={`sw-${idx}`} className={styles.bulletItem}>
                  <span className={styles.bulletDot} aria-hidden="true" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </article>
        </div>

        <div className={`card ${styles.calmClipCard}`}>
          <div className={styles.calmClipMedia}>
            <StudioMedia
              posterFile="ambient-flow-poster.webp"
              videoFile="ambient-flow.mp4"
              alt="Quiet sunlit studio corner with dappled morning leaf shadows drifting across a rolled recovery mat, two cork blocks, and a terracotta water vessel."
              category="recovery"
              focal="center"
              priority="low"
              ratio="card"
            />
          </div>
          <div className={styles.calmClipCopy}>
            <span className="eyebrow">Recovery and breathwork</span>
            <h3 className={styles.calmClipTitle}>Rest is part of the plan</h3>
            <p className={styles.calmClipBody}>
              When you finish a session or take a recovery day, elevate your forearm on a pillow,
              gently open and relax your fingers, and take six slow nasal breaths with longer
              exhales. Pausing motion honors reduced-motion settings automatically.
            </p>
          </div>
        </div>
      </section>

      {safetyGuide.optionalRunChecklist.length > 0 ? (
        <section className={styles.section} aria-labelledby="safety-run-heading">
          <div className="section-head">
            <span className="sec-num">07</span>
            <h2 id="safety-run-heading">Optional running 5-point checklist</h2>
          </div>

          <div className={`card ${styles.runCard}`}>
            <div className={styles.runHead}>
              <Footprints size={19} strokeWidth={1.75} aria-hidden="true" />
              <p className={styles.runLead}>
                Default cardio stays low-impact (incline walk, bike, stair climber, or hands-free
                elliptical). Only consider easy jogging progressions when every check below passes
                and your clinician agrees.
              </p>
            </div>
            <ol className={styles.stepList} role="list">
              {safetyGuide.optionalRunChecklist.map((item, idx) => (
                <li key={`run-${idx}`} className={styles.stepItem}>
                  <span className={styles.stepNum} aria-hidden="true">
                    {idx + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      <section className={styles.section} aria-labelledby="safety-data-heading">
        <div className="section-head">
          <span className="sec-num">08</span>
          <h2 id="safety-data-heading">Progress and local data</h2>
        </div>
        <div className={styles.dataStack}>
          <ProgressStrip progress={progress} equipmentLabel={equipmentLabel} compact />
          <DataPortabilityCard store={store} onNotify={onNotify} />
        </div>
      </section>
    </div>
  );
}
