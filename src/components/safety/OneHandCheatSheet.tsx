import {
  Armchair,
  ArrowDownUp,
  Briefcase,
  Cable,
  CupSoda,
  Dumbbell,
  Smartphone,
  Wrench,
} from 'lucide-react';
import type { CheatSheetItem } from '../../types/workout';
import styles from './SafetyView.module.css';

export interface OneHandCheatSheetProps {
  readonly items: readonly CheatSheetItem[];
  readonly floorTransitionSteps: {
    readonly gettingDown: readonly string[];
    readonly gettingUp: readonly string[];
  };
}

function renderCheatIcon(key: CheatSheetItem['iconKey']) {
  switch (key) {
    case 'pin':
      return <Wrench size={17} strokeWidth={1.75} aria-hidden="true" />;
    case 'weight':
      return <Dumbbell size={17} strokeWidth={1.75} aria-hidden="true" />;
    case 'cable':
      return <Cable size={17} strokeWidth={1.75} aria-hidden="true" />;
    case 'floor':
      return <ArrowDownUp size={17} strokeWidth={1.75} aria-hidden="true" />;
    case 'bottle':
      return <CupSoda size={17} strokeWidth={1.75} aria-hidden="true" />;
    case 'phone':
      return <Smartphone size={17} strokeWidth={1.75} aria-hidden="true" />;
    case 'bag':
      return <Briefcase size={17} strokeWidth={1.75} aria-hidden="true" />;
    case 'bench':
      return <Armchair size={17} strokeWidth={1.75} aria-hidden="true" />;
  }
}

export function OneHandCheatSheet({
  items,
  floorTransitionSteps,
}: OneHandCheatSheetProps) {
  const hasFloorSteps =
    floorTransitionSteps.gettingDown.length > 0 ||
    floorTransitionSteps.gettingUp.length > 0;

  return (
    <div className={styles.cheatWrap}>
      <ul className={styles.cheatList} role="list">
        {items.map((item) => (
          <li key={item.id} className={styles.cheatRow}>
            <span className={styles.cheatIconWrap}>{renderCheatIcon(item.iconKey)}</span>
            <div className={styles.cheatCopy}>
              <h3 className={styles.cheatTitle}>{item.title}</h3>
              <p className={styles.cheatTip}>{item.tip}</p>
            </div>
          </li>
        ))}
      </ul>

      {hasFloorSteps ? (
        <div className={styles.floorSection}>
          <div className={styles.floorHead}>
            <h3 className={styles.subHeading}>Hands-free mat transitions</h3>
            <p className={styles.subLead}>
              Keep your right arm tucked gently across your chest or resting loosely on your
              thigh so you do not catch yourself on the floor.
            </p>
          </div>

          <div className={styles.twoColList}>
            {floorTransitionSteps.gettingDown.length > 0 ? (
              <div>
                <h4 className={styles.floorColTitle}>Getting down to the mat</h4>
                <ol className={styles.stepList} role="list">
                  {floorTransitionSteps.gettingDown.map((step, idx) => (
                    <li key={`down-${idx}`} className={styles.stepItem}>
                      <span className={styles.stepNum} aria-hidden="true">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            {floorTransitionSteps.gettingUp.length > 0 ? (
              <div>
                <h4 className={styles.floorColTitle}>Standing back up</h4>
                <ol className={styles.stepList} role="list">
                  {floorTransitionSteps.gettingUp.map((step, idx) => (
                    <li key={`up-${idx}`} className={styles.stepItem}>
                      <span className={styles.stepNum} aria-hidden="true">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
