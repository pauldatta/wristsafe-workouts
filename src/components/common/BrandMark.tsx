import styles from './common.module.css';

export interface BrandMarkProps {
  readonly size?: 'sm' | 'md' | 'lg';
  readonly className?: string;
  readonly decorative?: boolean;
}

const SIZE_CLASS: Readonly<Record<'sm' | 'md' | 'lg', string>> = {
  sm: styles.brandSm,
  md: styles.brandMd,
  lg: styles.brandLg,
};

export function BrandMark({
  size = 'md',
  className,
  decorative = true,
}: BrandMarkProps) {
  const classes = [styles.brandMark, SIZE_CLASS[size], className].filter(Boolean).join(' ');

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={classes}
      aria-hidden={decorative ? 'true' : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'WristSafe Workouts emblem'}
    >
      {/* Active left-side arc + pulse chevron */}
      <path
        d="M16 4A12 12 0 0 0 4 16a12 12 0 0 0 10.5 11.9"
        className={styles.brandActiveStroke}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M9.4 18.2 13.7 12.6l2.7 3.6"
        className={styles.brandActiveStroke}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Protective sage arc cradling the resting right wrist */}
      <path
        d="M20.5 5.2A12 12 0 0 1 28 16a12 12 0 0 1-9.2 11.67"
        className={styles.brandSafeStroke}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <rect
        x="19.6"
        y="12.2"
        width="4.4"
        height="7.6"
        rx="2.2"
        className={styles.brandSafeStroke}
        strokeWidth="2"
      />
    </svg>
  );
}
