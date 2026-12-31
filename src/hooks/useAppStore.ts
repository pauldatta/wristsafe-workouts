import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppState,
  AppStore,
  BraceCheckInEntry,
  CustomDayOverride,
  ImportResult,
} from '../types/store';
import type {
  CheckInTier,
  EquipmentProfile,
  ExerciseId,
  IntensityLevel,
} from '../types/workout';
import { computeProgressSummary, isProgramDate } from '../utils/dateUtils';
import {
  createDefaultAppState,
  hasCustomOverrideContent,
  isSafeIdentifier,
  isValidCheckInTier,
  isValidEquipmentProfile,
  isValidIntensity,
  parseImportAppState,
  parseStoredAppState,
  sanitizeCheckInNote,
  serializeAppState,
  STATE_STORAGE_KEY,
} from '../utils/storageValidation';

const EQUIPMENT_ORDER: readonly EquipmentProfile[] = [
  'full-gym',
  'compact-studio',
  'home-minimal',
];

function loadInitialState(): AppState {
  if (typeof window === 'undefined') {
    return createDefaultAppState();
  }
  try {
    return parseStoredAppState(window.localStorage.getItem(STATE_STORAGE_KEY));
  } catch {
    return createDefaultAppState();
  }
}

function writeStoredState(state: AppState): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STATE_STORAGE_KEY, serializeAppState(state));
  } catch {
    // Storage quota or private browsing restriction; state remains live in memory.
  }
}

function omitKey<T>(record: Readonly<Record<string, T>>, keyToRemove: string): Record<string, T> {
  const next: Record<string, T> = {};
  for (const key of Object.keys(record)) {
    if (key !== keyToRemove) {
      Object.defineProperty(next, key, {
        value: record[key],
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
  }
  return next;
}

function withKey<T>(
  record: Readonly<Record<string, T>>,
  keyToSet: string,
  value: T,
): Record<string, T> {
  const next = omitKey(record, keyToSet);
  Object.defineProperty(next, keyToSet, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
  return next;
}

export { computeProgressSummary };

export function useAppStore(): AppStore {
  const [state, setState] = useState<AppState>(loadInitialState);
  const stateRef = useRef<AppState>(state);
  const hasMountedRef = useRef(false);
  stateRef.current = state;

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    writeStoredState(state);
  }, [state]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STATE_STORAGE_KEY) {
        return;
      }
      setState(parseStoredAppState(event.newValue));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setEquipmentProfile = useCallback((profile: EquipmentProfile) => {
    if (!isValidEquipmentProfile(profile)) {
      return;
    }
    setState((prev) =>
      prev.equipmentProfile === profile ? prev : { ...prev, equipmentProfile: profile },
    );
  }, []);

  const cycleEquipmentProfile = useCallback(() => {
    setState((prev) => {
      const idx = EQUIPMENT_ORDER.indexOf(prev.equipmentProfile);
      const nextProfile = EQUIPMENT_ORDER[(idx + 1) % EQUIPMENT_ORDER.length];
      return { ...prev, equipmentProfile: nextProfile };
    });
  }, []);

  const setIntensity = useCallback((intensity: IntensityLevel) => {
    if (!isValidIntensity(intensity)) {
      return;
    }
    setState((prev) => (prev.intensity === intensity ? prev : { ...prev, intensity }));
  }, []);

  const setTimerMuted = useCallback((muted: boolean) => {
    setState((prev) => (prev.timerMuted === muted ? prev : { ...prev, timerMuted: Boolean(muted) }));
  }, []);

  const toggleSlotChecked = useCallback((date: string, slotId: string) => {
    if (!isProgramDate(date) || !isSafeIdentifier(slotId)) {
      return;
    }
    const key = `${date}::${slotId}`;
    setState((prev) => {
      const isChecked = Boolean(prev.checkedSlots[key]);
      const checkedSlots = isChecked
        ? omitKey(prev.checkedSlots, key)
        : withKey(prev.checkedSlots, key, true);
      return { ...prev, checkedSlots };
    });
  }, []);

  const toggleDayCompleted = useCallback((date: string) => {
    if (!isProgramDate(date)) {
      return;
    }
    setState((prev) => {
      const exists = prev.completedDates.includes(date);
      if (exists) {
        return {
          ...prev,
          completedDates: prev.completedDates.filter((item) => item !== date),
        };
      }
      return {
        ...prev,
        completedDates: [...prev.completedDates, date].sort(),
        restProtectedDates: prev.restProtectedDates.filter((item) => item !== date),
      };
    });
  }, []);

  const markDayCompleted = useCallback((date: string) => {
    if (!isProgramDate(date)) {
      return;
    }
    setState((prev) => {
      if (prev.completedDates.includes(date) && !prev.restProtectedDates.includes(date)) {
        return prev;
      }
      const completedDates = prev.completedDates.includes(date)
        ? prev.completedDates
        : [...prev.completedDates, date].sort();
      return {
        ...prev,
        completedDates,
        restProtectedDates: prev.restProtectedDates.filter((item) => item !== date),
      };
    });
  }, []);

  const toggleRestProtected = useCallback((date: string) => {
    if (!isProgramDate(date)) {
      return;
    }
    setState((prev) => {
      const exists = prev.restProtectedDates.includes(date);
      if (exists) {
        return {
          ...prev,
          restProtectedDates: prev.restProtectedDates.filter((item) => item !== date),
        };
      }
      return {
        ...prev,
        restProtectedDates: [...prev.restProtectedDates, date].sort(),
        completedDates: prev.completedDates.filter((item) => item !== date),
      };
    });
  }, []);

  const setSlotSwap = useCallback(
    (date: string, slotId: string, exerciseId: ExerciseId | null) => {
      if (!isProgramDate(date) || !isSafeIdentifier(slotId)) {
        return;
      }
      if (exerciseId !== null && !isSafeIdentifier(exerciseId)) {
        return;
      }
      setState((prev) => {
        const existing = prev.customOverrides[date];
        const baseSwaps = existing?.slotSwaps ?? {};
        const nextSwaps =
          exerciseId === null
            ? omitKey(baseSwaps, slotId)
            : withKey(baseSwaps, slotId, exerciseId);

        const nextOverride: CustomDayOverride = existing
          ? { ...existing, date, slotSwaps: nextSwaps }
          : { date, slotSwaps: nextSwaps };

        const customOverrides = hasCustomOverrideContent(nextOverride)
          ? withKey(prev.customOverrides, date, nextOverride)
          : omitKey(prev.customOverrides, date);

        return { ...prev, customOverrides };
      });
    },
    [],
  );

  const saveCustomOverride = useCallback((override: CustomDayOverride) => {
    if (!isProgramDate(override.date)) {
      return;
    }
    const cleanSwaps: Record<string, ExerciseId> = {};
    for (const slotId of Object.keys(override.slotSwaps)) {
      const exerciseId = override.slotSwaps[slotId];
      if (isSafeIdentifier(slotId) && isSafeIdentifier(exerciseId)) {
        Object.defineProperty(cleanSwaps, slotId, {
          value: exerciseId,
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
    }
    const cleanOverride: CustomDayOverride = {
      ...override,
      slotSwaps: cleanSwaps,
    };

    setState((prev) => ({
      ...prev,
      customOverrides: hasCustomOverrideContent(cleanOverride)
        ? withKey(prev.customOverrides, override.date, cleanOverride)
        : omitKey(prev.customOverrides, override.date),
    }));
  }, []);

  const clearCustomOverride = useCallback((date: string) => {
    if (!isProgramDate(date)) {
      return;
    }
    setState((prev) => {
      if (!(date in prev.customOverrides)) {
        return prev;
      }
      return {
        ...prev,
        customOverrides: omitKey(prev.customOverrides, date),
      };
    });
  }, []);

  const saveCheckIn = useCallback((date: string, tier: CheckInTier, note?: string) => {
    if (!isProgramDate(date) || !isValidCheckInTier(tier)) {
      return;
    }
    const cleanNote = sanitizeCheckInNote(note);
    const entry: BraceCheckInEntry =
      cleanNote !== undefined
        ? { date, tier, note: cleanNote, updatedAt: new Date().toISOString() }
        : { date, tier, updatedAt: new Date().toISOString() };

    setState((prev) => ({
      ...prev,
      checkIns: withKey(prev.checkIns, date, entry),
    }));
  }, []);

  const exportStateJson = useCallback((): string => {
    return serializeAppState(stateRef.current);
  }, []);

  const importStateJson = useCallback((rawJson: string): ImportResult => {
    const result = parseImportAppState(rawJson);
    if (!result.ok) {
      return { ok: false, error: result.error };
    }
    stateRef.current = result.state;
    setState(result.state);
    writeStoredState(result.state);
    return { ok: true };
  }, []);

  const resetAllState = useCallback(() => {
    const fresh = createDefaultAppState();
    stateRef.current = fresh;
    setState(fresh);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(STATE_STORAGE_KEY);
      } catch {
        // Ignore storage error.
      }
    }
  }, []);

  return useMemo<AppStore>(
    () => ({
      state,
      setEquipmentProfile,
      cycleEquipmentProfile,
      setIntensity,
      setTimerMuted,
      toggleSlotChecked,
      toggleDayCompleted,
      markDayCompleted,
      toggleRestProtected,
      setSlotSwap,
      saveCustomOverride,
      clearCustomOverride,
      saveCheckIn,
      exportStateJson,
      importStateJson,
      resetAllState,
    }),
    [
      state,
      setEquipmentProfile,
      cycleEquipmentProfile,
      setIntensity,
      setTimerMuted,
      toggleSlotChecked,
      toggleDayCompleted,
      markDayCompleted,
      toggleRestProtected,
      setSlotSwap,
      saveCustomOverride,
      clearCustomOverride,
      saveCheckIn,
      exportStateJson,
      importStateJson,
      resetAllState,
    ],
  );
}
