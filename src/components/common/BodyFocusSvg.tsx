import { useId } from 'react';
import type { BodyFocusSvgProps } from '../../types/store';
import type { BodyRegion } from '../../types/workout';
import styles from './common.module.css';

const REGION_LABELS: Readonly<Record<BodyRegion, string>> = {
  'left-upper': 'Left arm',
  'posture-upper-back': 'Upper back & posture',
  core: 'Core',
  'quads-glutes': 'Quads & glutes',
  'hamstrings-glutes': 'Hamstrings & glutes',
  calves: 'Calves',
  cardio: 'Cardio engine',
  mobility: 'Mobility & flow',
};

export function BodyFocusSvg({ regions, showLegend = true }: BodyFocusSvgProps) {
  const uid = useId().replace(/:/g, '');
  const hatchId = `brace-hatch-${uid}`;
  const titleId = `body-focus-title-${uid}`;
  const descId = `body-focus-desc-${uid}`;

  const active = new Set<BodyRegion>(regions);
  const hasLeftUpper = active.has('left-upper');
  const hasPosture = active.has('posture-upper-back');
  const hasCore = active.has('core');
  const hasQuads = active.has('quads-glutes');
  const hasHams = active.has('hamstrings-glutes');
  const hasCalves = active.has('calves');
  const hasCardio = active.has('cardio');
  const hasMobility = active.has('mobility');

  const uniqueRegions = Array.from(active);
  const readableList = uniqueRegions.map((region) => REGION_LABELS[region]);
  const titleText =
    readableList.length > 0
      ? `Target focus: ${readableList.join(', ')}`
      : 'Full body wrist-safe diagram';
  const descText =
    'Front-facing athlete diagram. Viewer left shows the anatomical right wrist protected in a brace and kept off support. Viewer right shows the active left arm.';

  const pelvisClass =
    hasQuads && hasHams
      ? styles.bodyActiveStrong
      : hasQuads || hasHams
        ? styles.bodyActive
        : styles.bodyBase;

  return (
    <div className={styles.bodyFocusWrap}>
      <svg
        viewBox="0 0 220 290"
        className={styles.bodyFocusSvg}
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
      >
        <title id={titleId}>{titleText}</title>
        <desc id={descId}>{descText}</desc>

        <defs>
          <pattern
            id={hatchId}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="6" className={styles.bodyBraceHatch} />
          </pattern>
        </defs>

        {/* Subtle center vertical axis */}
        <line x1="110" y1="18" x2="110" y2="274" className={styles.bodyGuideLine} />

        {/* Anatomical orientation labels */}
        <text x="16" y="22" className={styles.bodySideLabelSafe}>
          R · BRACED
        </text>
        <text x="204" y="22" textAnchor="end" className={styles.bodySideLabel}>
          L · ACTIVE
        </text>

        {/* Mobility halo arcs (hips & torso, away from right wrist) */}
        {hasMobility ? (
          <g aria-hidden="true">
            <path d="M150 58c18 10 28 28 28 48" className={styles.bodyMobilityArc} />
            <path d="M62 170c-4 14-2 28 4 40" className={styles.bodyMobilityArc} />
            <path d="M158 170c4 14 2 28-4 40" className={styles.bodyMobilityArc} />
          </g>
        ) : null}

        {/* Head & neck */}
        <circle cx="110" cy="48" r="15" className={styles.bodyBase} />
        <rect x="104" y="62" width="12" height="10" rx="4" className={styles.bodyBase} />

        {/* Upper back / posture shoulder collar arc (stops at shoulders, never down right arm) */}
        <rect
          x="76"
          y="72"
          width="68"
          height="36"
          rx="16"
          className={hasPosture ? styles.bodyActive : styles.bodyBase}
        />
        {hasPosture ? (
          <path d="M84 80c16-6 36-6 52 0" className={styles.bodyPostureArc} />
        ) : null}

        {/* Cardio pulse rings centered on chest */}
        {hasCardio ? (
          <g aria-hidden="true">
            <circle cx="110" cy="92" r="8" className={styles.bodyCardioRing} />
            <circle cx="110" cy="92" r="14" className={styles.bodyCardioRingSoft} />
          </g>
        ) : null}

        {/* Core midsection */}
        <rect
          x="83"
          y="108"
          width="54"
          height="36"
          rx="12"
          className={hasCore ? styles.bodyActiveStrong : styles.bodyBase}
        />

        {/* Pelvis / glutes */}
        <rect x="81" y="144" width="58" height="24" rx="11" className={pelvisClass} />

        {/* Athlete's RIGHT arm (viewer's LEFT): never highlightable */}
        <rect x="57" y="76" width="16" height="44" rx="8" className={styles.bodyBase} />
        <rect x="53" y="120" width="15" height="24" rx="7" className={styles.bodyBase} />

        {/* Locked protective brace cuff on anatomical right wrist */}
        <rect x="50" y="138" width="19" height="26" rx="7" className={styles.bodyBraceBg} />
        <rect
          x="50"
          y="138"
          width="19"
          height="26"
          rx="7"
          fill={`url(#${hatchId})`}
          className={styles.bodyBraceCuff}
        />
        {/* Open relaxed right hand */}
        <rect x="53" y="165" width="13" height="14" rx="6" className={styles.bodyBraceHand} />
        {/* Tiny protective shield checkmark badge */}
        <circle cx="42" cy="151" r="8.5" className={styles.bodyBraceBadge} />
        <path d="M38.5 151.2 40.9 153.6 45.6 148.8" className={styles.bodyBraceCheck} />
        <text x="16" y="182" className={styles.bodySideLabelSafe}>
          Guard on
        </text>

        {/* Athlete's LEFT arm (viewer's RIGHT): active when left-upper is targeted */}
        <rect
          x="147"
          y="76"
          width="16"
          height="44"
          rx="8"
          className={hasLeftUpper ? styles.bodyActiveStrong : styles.bodyBase}
        />
        <rect
          x="152"
          y="120"
          width="15"
          height="42"
          rx="7"
          className={hasLeftUpper ? styles.bodyActiveStrong : styles.bodyBase}
        />
        <rect
          x="153"
          y="163"
          width="13"
          height="14"
          rx="6"
          className={hasLeftUpper ? styles.bodyActive : styles.bodyBase}
        />

        {/* Thighs (quads front + hamstring outer/inner strip when active) */}
        <rect
          x="83"
          y="168"
          width="22"
          height="50"
          rx="10"
          className={hasQuads ? styles.bodyActiveStrong : hasHams ? styles.bodySecondaryActive : styles.bodyBase}
        />
        <rect
          x="115"
          y="168"
          width="22"
          height="50"
          rx="10"
          className={hasQuads ? styles.bodyActiveStrong : hasHams ? styles.bodySecondaryActive : styles.bodyBase}
        />
        {hasQuads && hasHams ? (
          <g aria-hidden="true">
            <rect x="83" y="172" width="7" height="42" rx="3.5" className={styles.bodySecondaryActive} />
            <rect x="130" y="172" width="7" height="42" rx="3.5" className={styles.bodySecondaryActive} />
          </g>
        ) : null}

        {/* Calves */}
        <rect
          x="85"
          y="221"
          width="18"
          height="42"
          rx="8.5"
          className={hasCalves ? styles.bodyActiveStrong : styles.bodyBase}
        />
        <rect
          x="117"
          y="221"
          width="18"
          height="42"
          rx="8.5"
          className={hasCalves ? styles.bodyActiveStrong : styles.bodyBase}
        />

        {/* Feet */}
        <rect x="81" y="264" width="22" height="10" rx="5" className={styles.bodyBase} />
        <rect x="117" y="264" width="22" height="10" rx="5" className={styles.bodyBase} />
      </svg>

      {showLegend ? (
        <ul role="list" className={styles.bodyLegend}>
          {uniqueRegions.map((region) => (
            <li key={region} className={styles.bodyLegendItem}>
              <span className={styles.bodyLegendDot} aria-hidden="true" />
              <span>{REGION_LABELS[region]}</span>
            </li>
          ))}
          <li className={`${styles.bodyLegendItem} ${styles.bodyLegendSafe}`}>
            <span className={styles.bodyLegendSafeDot} aria-hidden="true" />
            <span>Right wrist: Guard on</span>
          </li>
        </ul>
      ) : null}
    </div>
  );
}
