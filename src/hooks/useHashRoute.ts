import { useCallback, useEffect, useState } from 'react';
import type { Route } from '../types/store';
import { isProgramDate } from '../utils/dateUtils';

function extractQueryParam(queryString: string, key: string): string | null {
  if (!queryString) {
    return null;
  }
  const params = new URLSearchParams(queryString);
  return params.get(key);
}

/**
 * Parses a hash string into a typed Route.
 * Supports canonical routes (#/today, #/today/2027-01-05, #/plan, #/remix,
 * #/remix/2027-01-05, #/safety) as well as #/day/YYYY-MM-DD and #/remix?day=...
 */
export function parseHashRoute(rawHash: string): Route {
  const trimmed = rawHash.replace(/^#/, '').trim();
  if (trimmed === '' || trimmed === '/') {
    return { view: 'today' };
  }

  const queryIdx = trimmed.indexOf('?');
  const pathPart = queryIdx >= 0 ? trimmed.slice(0, queryIdx) : trimmed;
  const queryPart = queryIdx >= 0 ? trimmed.slice(queryIdx + 1) : '';
  const segments = pathPart.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  const head = (segments[0] ?? '').toLowerCase();
  const second = segments[1];

  if (head === 'plan') {
    return { view: 'plan' };
  }

  if (head === 'safety') {
    return { view: 'safety' };
  }

  if (head === 'remix') {
    const candidate = second ?? extractQueryParam(queryPart, 'day') ?? undefined;
    return isProgramDate(candidate) ? { view: 'remix', date: candidate } : { view: 'remix' };
  }

  if (head === 'today' || head === 'day') {
    const candidate = second ?? extractQueryParam(queryPart, 'day') ?? undefined;
    return isProgramDate(candidate) ? { view: 'today', date: candidate } : { view: 'today' };
  }

  return { view: 'today' };
}

export function formatHashRoute(route: Route): string {
  switch (route.view) {
    case 'plan':
      return '#/plan';
    case 'safety':
      return '#/safety';
    case 'remix':
      return route.date && isProgramDate(route.date) ? `#/remix/${route.date}` : '#/remix';
    case 'today':
    default:
      return route.date && isProgramDate(route.date) ? `#/today/${route.date}` : '#/today';
  }
}

export interface NavigateOptions {
  readonly replace?: boolean;
}

export interface UseHashRouteResult {
  readonly route: Route;
  readonly navigate: (next: Route, options?: NavigateOptions) => void;
}

function readCurrentRoute(): Route {
  if (typeof window === 'undefined') {
    return { view: 'today' };
  }
  return parseHashRoute(window.location.hash);
}

export function useHashRoute(): UseHashRouteResult {
  const [route, setRoute] = useState<Route>(readCurrentRoute);

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(readCurrentRoute());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  const navigate = useCallback((next: Route, options?: NavigateOptions) => {
    const targetHash = formatHashRoute(next);
    setRoute((prev) => {
      if (formatHashRoute(prev) === targetHash) {
        return prev;
      }
      return parseHashRoute(targetHash);
    });

    if (typeof window === 'undefined') {
      return;
    }

    if (window.location.hash !== targetHash) {
      if (options?.replace && typeof window.history?.replaceState === 'function') {
        try {
          window.history.replaceState(null, '', targetHash);
        } catch {
          window.location.hash = targetHash;
        }
      } else {
        window.location.hash = targetHash;
      }
    }

    if (
      typeof window.scrollTo === 'function' &&
      !navigator.userAgent.toLowerCase().includes('jsdom')
    ) {
      try {
        window.scrollTo({ top: 0, behavior: 'auto' });
      } catch {
        // Ignore in restricted environments.
      }
    }
  }, []);

  return { route, navigate };
}
