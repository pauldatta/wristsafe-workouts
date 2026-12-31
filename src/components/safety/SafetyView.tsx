import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  ChevronDown,
  Droplets,
  Footprints,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { SafetyViewProps } from '../../types/store';
import { StudioMedia } from '../common/StudioMedia';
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
  const [braceCareOpen, setBraceCareOpen] = useState(false);
  const braceCareRef = useRef<HTMLDetailsElement | null>(null);
  const shouldScrollRef = useRef(false);

  const equipmentMeta = equipmentProfiles.find(
    (p) => p.id === store.state.equipmentProfile,
  );
  const equipmentLabel =
    equipmentMeta?.shortLabel ?? equipmentMeta?.label ?? store.state.equipmentProfile;

  useEffect(() => {
    if (!braceCareOpen || !shouldScrollRef.current) {
      return;
    }
    shouldScrollRef.current = false;
    const target = braceCareRef.current;
    if (!target) {
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, [braceCareOpen]);

  function openFullStopSigns() {
    shouldScrollRef.current = true;
    setBraceCareOpen(true);
    if (braceCareOpen && braceCareRef.current) {
      shouldScrollRef.current = false;
      const reduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      braceCareRef.current.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <h1>Wrist check</h1>
        <p className={styles.pageLead}>
          Keep your guard on. Stop for pain, swelling, numbness or tingling.
        </p>
      </header>

      <section className={styles.leadGrid} aria-label="Daily wrist check-in and stop signs">
        <div className={styles.leadMain}>
          <BraceCheckIn
            activeDate={activeDate}
            guidance={safetyGuide.checkInGuidance}
            store={store}
            onNavigate={onNavigate}
            onNotify={onNotify}
          />
        </div>

        <aside className={styles.stopPanel} aria-labelledby="stop-signs-heading">
          <div className={styles.stopHead}>
            <ShieldAlert className={styles.stopIcon} size={18} strokeWidth={2} aria-hidden="true" />
            <h2 id="stop-signs-heading" className={styles.stopTitle}>
              Stop signs
            </h2>
          </div>

          <p className={styles.stopLead}>
            Stop the session right away for:
          </p>

          <ul className={styles.stopList} role="list">
            <li><strong>Pain</strong> — sharp, stabbing, or worsening</li>
            <li><strong>Swelling</strong> — new puffiness or tighter brace fit</li>
            <li><strong>Tingling</strong> — pins and needles in hand or fingers</li>
            <li><strong>Numbness</strong> — loss of feeling, cold, pale, or blue fingers</li>
          </ul>

          <div className={styles.stopRules}>
            <p>
              <strong>Urgent symptoms:</strong> pale, bluish, or cold fingers, a sudden
              pop or fall, chest pain, or dizziness need prompt medical care.
            </p>
            <p>
              <strong>Brace stays on</strong> unless your clinician tells you otherwise.
              Always follow your clinician&apos;s limits on activity and reloading.
            </p>
          </div>

          <button
            type="button"
            className={styles.stopMoreBtn}
            onClick={openFullStopSigns}
          >
            <span>Full stop signs &amp; brace care</span>
            <ChevronDown size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        </aside>
      </section>

      <p className={styles.disclaimerLine} role="note">
        {safetyGuide.disclaimer}
      </p>

      <section className={styles.disclosureGroup} aria-label="Safety guides and local data">
        <details className={styles.disclosure}>
          <summary className={styles.disclosureSummary}>
            <span className={styles.disclosureTitleWrap}>
              <span className={styles.disclosureTitle}>Movement guide</span>
              <span className={styles.disclosureMeta}>
                6 rules · Green light vs. hard no · Running checklist
              </span>
            </span>
            <ChevronDown className={styles.disclosureChevron} size={18} strokeWidth={2} aria-hidden="true" />
          </summary>

          <div className={styles.disclosureBody}>
            {safetyGuide.sixRules.length > 0 ? (
              <div className={styles.subSection}>
                <h3 className={styles.subHeading}>Six core rules</h3>
                <ol className={styles.rulesList} role="list">
                  {safetyGuide.sixRules.map((rule, idx) => (
                    <li key={rule.id} className={styles.ruleRow}>
                      <span className={styles.ruleNum}>{String(idx + 1).padStart(2, '0')}</span>
                      <div className={styles.ruleContent}>
                        <h4 className={styles.ruleTitle}>{rule.title}</h4>
                        <p className={styles.ruleSummary}>{rule.summary}</p>
                        {rule.cue ? <p className={styles.ruleCue}>{rule.cue}</p> : null}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            <div className={styles.subSection}>
              <h3 className={styles.subHeading}>Green light vs. hard no</h3>
              <GreenVsNoGrid
                greenLightItems={safetyGuide.greenLightItems}
                hardNoItems={safetyGuide.hardNoItems}
              />
            </div>

            {safetyGuide.optionalRunChecklist.length > 0 ? (
              <div className={styles.subSection}>
                <h3 className={styles.subHeading}>Optional running checklist</h3>
                <div className={styles.inlineLeadRow}>
                  <Footprints size={17} strokeWidth={1.75} aria-hidden="true" />
                  <p className={styles.subLead}>
                    Default cardio stays low-impact (incline walk, bike, stair climber, or
                    hands-free elliptical). Consider easy jogging only if every check below
                    passes and your clinician agrees.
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
            ) : null}
          </div>
        </details>

        <details className={styles.disclosure}>
          <summary className={styles.disclosureSummary}>
            <span className={styles.disclosureTitleWrap}>
              <span className={styles.disclosureTitle}>One-handed setup</span>
              <span className={styles.disclosureMeta}>
                8 gym-floor habits · Hands-free mat transitions
              </span>
            </span>
            <ChevronDown className={styles.disclosureChevron} size={18} strokeWidth={2} aria-hidden="true" />
          </summary>

          <div className={styles.disclosureBody}>
            <OneHandCheatSheet
              items={safetyGuide.cheatSheet}
              floorTransitionSteps={safetyGuide.floorTransitionSteps}
            />
          </div>
        </details>

        <details
          ref={braceCareRef}
          id="safety-brace-care"
          className={styles.disclosure}
          open={braceCareOpen}
          onToggle={(event) => setBraceCareOpen(event.currentTarget.open)}
        >
          <summary className={styles.disclosureSummary}>
            <span className={styles.disclosureTitleWrap}>
              <span className={styles.disclosureTitle}>Brace care</span>
              <span className={styles.disclosureMeta}>
                Full stop signs · Hygiene · Swelling · Rest guidance
              </span>
            </span>
            <ChevronDown className={styles.disclosureChevron} size={18} strokeWidth={2} aria-hidden="true" />
          </summary>

          <div className={styles.disclosureBody}>
            <div className={styles.careIntroRow}>
              <div className={styles.careStill}>
                <StudioMedia
                  posterFile="safety-playbook.webp"
                  alt="Pale oak bench holding a charcoal wrist brace beside a terracotta flip-top water bottle and folded oatmeal towel."
                  category="recovery"
                  focal="center"
                  priority="low"
                  ratio="wide"
                />
              </div>
              <div className={styles.careIntroCopy}>
                <h3 className={styles.subHeading}>Full stop-immediately list</h3>
                <p className={styles.subLead}>
                  End the session and speak with your doctor or physiotherapist if any sign
                  below appears or lingers. Keep your brace on unless your clinician advises
                  removing it.
                </p>
              </div>
            </div>

            <ul className={styles.redFlagsList} role="list">
              {safetyGuide.redFlags.map((flag, idx) => (
                <li key={`rf-${idx}`} className={styles.redFlagItem}>
                  <AlertTriangle size={15} strokeWidth={2} aria-hidden="true" />
                  <span>{flag}</span>
                </li>
              ))}
            </ul>

            <div className={styles.twoColList}>
              <div className={styles.subSection}>
                <div className={styles.inlineIconHead}>
                  <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
                  <h3 className={styles.subHeading}>Brace hygiene</h3>
                </div>
                <ul className={styles.bulletList} role="list">
                  {safetyGuide.braceHygiene.map((tip, idx) => (
                    <li key={`hyg-${idx}`} className={styles.bulletItem}>
                      <span className={styles.bulletDot} aria-hidden="true" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={styles.subSection}>
                <div className={styles.inlineIconHead}>
                  <Droplets size={16} strokeWidth={1.75} aria-hidden="true" />
                  <h3 className={styles.subHeading}>Managing swelling</h3>
                </div>
                <ul className={styles.bulletList} role="list">
                  {safetyGuide.swellingTips.map((tip, idx) => (
                    <li key={`sw-${idx}`} className={styles.bulletItem}>
                      <span className={styles.bulletDot} aria-hidden="true" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className={styles.restNote}>
              <strong>Rest counts as recovery.</strong> After sessions or on rest days,
              elevate your forearm on a pillow, let your fingers stay relaxed, and take
              slow nasal breaths with unhurried exhales.
            </p>
          </div>
        </details>

        <details className={styles.disclosure}>
          <summary className={styles.disclosureSummary}>
            <span className={styles.disclosureTitleWrap}>
              <span className={styles.disclosureTitle}>Why train the left side?</span>
              <span className={styles.disclosureMeta}>
                Cross-education · Why no right-arm cuffs
              </span>
            </span>
            <ChevronDown className={styles.disclosureChevron} size={18} strokeWidth={2} aria-hidden="true" />
          </summary>

          <div className={styles.disclosureBody}>
            <div className={styles.twoColList}>
              <div className={styles.subSection}>
                <div className={styles.inlineIconHead}>
                  <Brain size={16} strokeWidth={1.75} aria-hidden="true" />
                  <h3 className={styles.subHeading}>{safetyGuide.crossEducation.title}</h3>
                </div>
                <p className={styles.subLead}>{safetyGuide.crossEducation.summary}</p>
                <ul className={styles.bulletList} role="list">
                  {safetyGuide.crossEducation.keyPoints.map((point, idx) => (
                    <li key={`ce-${idx}`} className={styles.bulletItem}>
                      <CheckCircle2
                        className={styles.bulletIconSafe}
                        size={15}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <p className={styles.mythLine}>
                  <strong>Myth check:</strong> {safetyGuide.crossEducation.mythBuster}
                </p>
              </div>

              <div className={styles.subSection}>
                <h3 className={styles.subHeading}>Why no right-arm cuffs?</h3>
                <p className={styles.subLead}>{safetyGuide.cuffExclusionNote}</p>
              </div>
            </div>
          </div>
        </details>

        <details className={styles.disclosure}>
          <summary className={styles.disclosureSummary}>
            <span className={styles.disclosureTitleWrap}>
              <span className={styles.disclosureTitle}>Progress &amp; local data</span>
              <span className={styles.disclosureMeta}>
                Stats · Export JSON · Import · Reset
              </span>
            </span>
            <ChevronDown className={styles.disclosureChevron} size={18} strokeWidth={2} aria-hidden="true" />
          </summary>

          <div className={styles.disclosureBody}>
            <ProgressStrip progress={progress} equipmentLabel={equipmentLabel} compact />
            <DataPortabilityCard store={store} onNotify={onNotify} />
          </div>
        </details>
      </section>
    </div>
  );
}
