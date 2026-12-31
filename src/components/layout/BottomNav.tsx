import { Activity, CalendarDays, ShieldCheck, Shuffle } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { Route } from '../../types/store';
import { formatHashRoute } from '../../hooks/useHashRoute';
import styles from './AppShell.module.css';

export interface BottomNavProps {
  readonly route: Route;
  readonly onNavigate: (route: Route) => void;
}

const TABS = [
  { view: 'today', label: 'Today', Icon: Activity },
  { view: 'plan', label: 'Plan', Icon: CalendarDays },
  { view: 'remix', label: 'Remix', Icon: Shuffle },
  { view: 'safety', label: 'Safety', Icon: ShieldCheck },
] as const;

export function BottomNav({ route, onNavigate }: BottomNavProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>, target: Route) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    onNavigate(target);
  };

  return (
    <nav className={styles.bottomNav} aria-label="Bottom">
      <ul className={styles.bottomNavList}>
        {TABS.map(({ view, label, Icon }) => {
          const target: Route = { view };
          const isCurrent = route.view === view;
          return (
            <li key={view}>
              <a
                href={formatHashRoute(target)}
                className={styles.bottomNavLink}
                aria-current={isCurrent ? 'page' : undefined}
                onClick={(event) => handleClick(event, target)}
              >
                <Icon
                  size={20}
                  strokeWidth={isCurrent ? 2.15 : 1.75}
                  className={styles.bottomNavIcon}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
