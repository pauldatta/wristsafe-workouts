import { Moon, Sun } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { Route, ThemeMode } from '../../types/store';
import type { EquipmentProfile, EquipmentProfileMeta } from '../../types/workout';
import { formatHashRoute } from '../../hooks/useHashRoute';
import { BrandMark } from '../common/BrandMark';
import { WristSafeBadge } from '../common/WristSafeBadge';
import styles from './AppShell.module.css';

export interface TopHeaderProps {
  readonly route: Route;
  readonly theme: ThemeMode;
  readonly equipmentProfile: EquipmentProfile;
  readonly equipmentProfiles: readonly EquipmentProfileMeta[];
  readonly onNavigate: (route: Route) => void;
  readonly onToggleTheme: () => void;
  readonly onSelectEquipment: (profile: EquipmentProfile) => void;
}

const NAV_ITEMS: readonly { readonly view: Route['view']; readonly label: string }[] = [
  { view: 'today', label: 'Today' },
  { view: 'plan', label: 'Plan' },
  { view: 'remix', label: 'Remix' },
  { view: 'safety', label: 'Safety' },
];

export function TopHeader({
  route,
  theme,
  equipmentProfile,
  equipmentProfiles,
  onNavigate,
  onToggleTheme,
  onSelectEquipment,
}: TopHeaderProps) {
  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>, target: Route) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    onNavigate(target);
  };

  const nextThemeLabel = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <a
          href={formatHashRoute({ view: 'today' })}
          className={styles.brandLink}
          onClick={(event) => handleLinkClick(event, { view: 'today' })}
        >
          <BrandMark size="sm" />
          <span>
            WristSafe<span className={styles.brandFullSuffix}> Workouts</span>
          </span>
        </a>

        <nav className={styles.desktopNav} aria-label="Primary">
          <ul className={styles.desktopNavList}>
            {NAV_ITEMS.map((item) => {
              const target: Route = { view: item.view };
              const isCurrent = route.view === item.view;
              return (
                <li key={item.view}>
                  <a
                    href={formatHashRoute(target)}
                    className={styles.desktopNavLink}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={(event) => handleLinkClick(event, target)}
                  >
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={styles.headerActions}>
          <span className={styles.mobileWristBadge}>
            <WristSafeBadge compact />
          </span>

          <div className={styles.desktopEquipGroup} role="group" aria-label="Equipment setup">
            {equipmentProfiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                className={styles.equipBtn}
                aria-pressed={equipmentProfile === profile.id}
                onClick={() => onSelectEquipment(profile.id)}
              >
                {profile.shortLabel}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={styles.themeToggle}
            aria-label={nextThemeLabel}
            onClick={onToggleTheme}
          >
            {theme === 'dark' ? (
              <Sun size={18} strokeWidth={1.85} aria-hidden="true" />
            ) : (
              <Moon size={18} strokeWidth={1.85} aria-hidden="true" />
            )}
            <span className={styles.themeLabel}>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
