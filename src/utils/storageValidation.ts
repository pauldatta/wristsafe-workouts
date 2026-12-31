import type {
  AppState,
  BraceCheckInEntry,
  CustomDayOverride,
  ThemeMode,
} from '../types/store';
import type {
  ArchetypeId,
  BlockExercise,
  BlockKind,
  CheckInTier,
  EquipmentProfile,
  HeartRateZone,
  IntensityLevel,
  IntensityOverride,
  TimingMode,
  WorkoutBlock,
} from '../types/workout';
import { isProgramDate, SESSION_SECONDS } from './dateUtils';

export const STATE_STORAGE_KEY = 'wristsafe:v1:state';
export const THEME_STORAGE_KEY = 'wristsafe:v1:theme';
export const MAX_STORAGE_BYTES = 256 * 1024;
export const MAX_NOTE_LENGTH = 160;

const MAX_VALIDATION_DEPTH = 10;
const MAX_CHECKED_SLOTS = 1200;
const MAX_BLOCKS_PER_DAY = 16;
const MAX_EXERCISES_PER_BLOCK = 24;
const MAX_SWAPS_PER_DAY = 64;
const MAX_SHORT_TEXT = 180;
const MAX_LONG_TEXT = 400;

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const EQUIPMENT_PROFILES: ReadonlySet<string> = new Set<EquipmentProfile>([
  'full-gym',
  'compact-studio',
  'home-minimal',
]);

const INTENSITY_LEVELS: ReadonlySet<string> = new Set<IntensityLevel>([
  'gentle',
  'standard',
  'spicy',
]);

const CHECK_IN_TIERS: ReadonlySet<string> = new Set<CheckInTier>([
  'green',
  'amber',
  'red',
]);

const ARCHETYPE_IDS: ReadonlySet<string> = new Set<ArchetypeId>([
  'lower-drive',
  'steady-pulse',
  'single-side-strong',
  'climb-surge',
  'engine-core',
  'stride-spark',
  'reset-flow',
]);

const BLOCK_KINDS: ReadonlySet<string> = new Set<BlockKind>([
  'intro',
  'warmup',
  'strength',
  'superset',
  'intervals',
  'steady-cardio',
  'circuit',
  'core',
  'posture',
  'finisher',
  'mobility',
  'cooldown',
]);

const TIMING_MODES: ReadonlySet<string> = new Set<TimingMode>([
  'sets-guided',
  'interval',
  'emom',
  'steady',
  'flow',
]);

const HR_ZONES: ReadonlySet<number> = new Set<HeartRateZone>([1, 2, 3, 4, 5]);

export type StateValidationResult =
  | { readonly ok: true; readonly state: AppState }
  | { readonly ok: false; readonly error: string };

export function createDefaultAppState(): AppState {
  return {
    schemaVersion: 1,
    equipmentProfile: 'full-gym',
    intensity: 'standard',
    timerMuted: false,
    completedDates: [],
    restProtectedDates: [],
    checkedSlots: {},
    checkIns: {},
    customOverrides: {},
  };
}

export function isSafeRecordKey(key: string): boolean {
  return key.length > 0 && !FORBIDDEN_KEYS.has(key);
}

export function isSafeIdentifier(value: unknown): value is string {
  return typeof value === 'string' && SAFE_ID_RE.test(value) && isSafeRecordKey(value);
}

export function isValidTheme(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark';
}

export function isValidEquipmentProfile(value: unknown): value is EquipmentProfile {
  return typeof value === 'string' && EQUIPMENT_PROFILES.has(value);
}

export function isValidIntensity(value: unknown): value is IntensityLevel {
  return typeof value === 'string' && INTENSITY_LEVELS.has(value);
}

export function isValidCheckInTier(value: unknown): value is CheckInTier {
  return typeof value === 'string' && CHECK_IN_TIERS.has(value);
}

export function isValidArchetypeId(value: unknown): value is ArchetypeId {
  return typeof value === 'string' && ARCHETYPE_IDS.has(value);
}

function isValidHrZone(value: unknown): value is HeartRateZone {
  return typeof value === 'number' && Number.isInteger(value) && HR_ZONES.has(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function setSafeProp<T>(target: Record<string, T>, key: string, value: T): void {
  if (!isSafeRecordKey(key)) {
    return;
  }
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

function containsForbiddenOwnKey(value: unknown, depth: number): boolean {
  if (depth > MAX_VALIDATION_DEPTH) {
    return true;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      if (containsForbiddenOwnKey(value[i], depth + 1)) {
        return true;
      }
    }
    return false;
  }
  if (typeof value === 'object' && value !== null) {
    const names = Object.getOwnPropertyNames(value);
    for (let i = 0; i < names.length; i += 1) {
      const name = names[i];
      if (FORBIDDEN_KEYS.has(name)) {
        return true;
      }
      if (containsForbiddenOwnKey((value as Record<string, unknown>)[name], depth + 1)) {
        return true;
      }
    }
  }
  return false;
}

function stripControlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if ((code >= 0 && code <= 31) || code === 127) {
      out += ' ';
    } else {
      out += input[i];
    }
  }
  return out;
}

export function sanitizeCheckInNote(raw: string | undefined): string | undefined {
  if (typeof raw !== 'string') {
    return undefined;
  }
  const cleaned = stripControlChars(raw).trim().slice(0, MAX_NOTE_LENGTH);
  return cleaned.length > 0 ? cleaned : undefined;
}

function validateBoundedString(
  value: unknown,
  maxLength: number,
  allowEmpty = false,
): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const cleaned = stripControlChars(value).trim();
  if (cleaned.length > maxLength) {
    return null;
  }
  if (!allowEmpty && cleaned.length === 0) {
    return null;
  }
  return cleaned;
}

function validateOptionalInt(
  value: unknown,
  min: number,
  max: number,
): { readonly ok: true; readonly value: number | undefined } | { readonly ok: false } {
  if (value === undefined) {
    return { ok: true, value: undefined };
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    return { ok: false };
  }
  return { ok: true, value };
}

function validateIntensityOverride(raw: unknown): IntensityOverride | null {
  if (!isPlainObject(raw)) {
    return null;
  }
  const out: {
    reps?: string;
    workSec?: number;
    restSec?: number;
    rpeTarget?: string;
    talkTest?: string;
    hrZone?: HeartRateZone;
    note?: string;
  } = {};

  if (raw.reps !== undefined) {
    const reps = validateBoundedString(raw.reps, 60);
    if (reps === null) return null;
    out.reps = reps;
  }
  const workSec = validateOptionalInt(raw.workSec, 0, SESSION_SECONDS);
  if (!workSec.ok) return null;
  if (workSec.value !== undefined) out.workSec = workSec.value;

  const restSec = validateOptionalInt(raw.restSec, 0, SESSION_SECONDS);
  if (!restSec.ok) return null;
  if (restSec.value !== undefined) out.restSec = restSec.value;

  if (raw.rpeTarget !== undefined) {
    const rpe = validateBoundedString(raw.rpeTarget, 40);
    if (rpe === null) return null;
    out.rpeTarget = rpe;
  }
  if (raw.talkTest !== undefined) {
    const talk = validateBoundedString(raw.talkTest, MAX_SHORT_TEXT);
    if (talk === null) return null;
    out.talkTest = talk;
  }
  if (raw.hrZone !== undefined) {
    if (!isValidHrZone(raw.hrZone)) return null;
    out.hrZone = raw.hrZone;
  }
  if (raw.note !== undefined) {
    const note = validateBoundedString(raw.note, MAX_LONG_TEXT);
    if (note === null) return null;
    out.note = note;
  }
  return out;
}

function validateBlockExercise(raw: unknown): BlockExercise | null {
  if (!isPlainObject(raw)) {
    return null;
  }
  if (!isSafeIdentifier(raw.slotId) || !isPlainObject(raw.exerciseByProfile)) {
    return null;
  }

  const fullGym = raw.exerciseByProfile['full-gym'];
  const compactStudio = raw.exerciseByProfile['compact-studio'];
  const homeMinimal = raw.exerciseByProfile['home-minimal'];
  if (
    !isSafeIdentifier(fullGym) ||
    !isSafeIdentifier(compactStudio) ||
    !isSafeIdentifier(homeMinimal)
  ) {
    return null;
  }

  const exerciseByProfile: Record<EquipmentProfile, string> = {
    'full-gym': fullGym,
    'compact-studio': compactStudio,
    'home-minimal': homeMinimal,
  };

  const sets = validateOptionalInt(raw.sets, 1, 30);
  const workSec = validateOptionalInt(raw.workSec, 0, SESSION_SECONDS);
  const restSec = validateOptionalInt(raw.restSec, 0, SESSION_SECONDS);
  if (!sets.ok || !workSec.ok || !restSec.ok) {
    return null;
  }

  const result: {
    slotId: string;
    exerciseByProfile: Record<EquipmentProfile, string>;
    sets?: number;
    reps?: string;
    workSec?: number;
    restSec?: number;
    tempo?: string;
    rpeTarget?: string;
    talkTest?: string;
    hrZone?: HeartRateZone;
    isPerSide?: boolean;
    coachNote?: string;
    swapOptionIds?: string[];
    intensityOverrides?: Partial<Record<Exclude<IntensityLevel, 'standard'>, IntensityOverride>>;
  } = {
    slotId: raw.slotId,
    exerciseByProfile,
  };

  if (sets.value !== undefined) result.sets = sets.value;
  if (workSec.value !== undefined) result.workSec = workSec.value;
  if (restSec.value !== undefined) result.restSec = restSec.value;

  if (raw.reps !== undefined) {
    const reps = validateBoundedString(raw.reps, 60);
    if (reps === null) return null;
    result.reps = reps;
  }
  if (raw.tempo !== undefined) {
    const tempo = validateBoundedString(raw.tempo, 40);
    if (tempo === null) return null;
    result.tempo = tempo;
  }
  if (raw.rpeTarget !== undefined) {
    const rpe = validateBoundedString(raw.rpeTarget, 40);
    if (rpe === null) return null;
    result.rpeTarget = rpe;
  }
  if (raw.talkTest !== undefined) {
    const talk = validateBoundedString(raw.talkTest, MAX_SHORT_TEXT);
    if (talk === null) return null;
    result.talkTest = talk;
  }
  if (raw.hrZone !== undefined) {
    if (!isValidHrZone(raw.hrZone)) return null;
    result.hrZone = raw.hrZone;
  }
  if (raw.isPerSide !== undefined) {
    if (typeof raw.isPerSide !== 'boolean') return null;
    result.isPerSide = raw.isPerSide;
  }
  if (raw.coachNote !== undefined) {
    const note = validateBoundedString(raw.coachNote, MAX_LONG_TEXT);
    if (note === null) return null;
    result.coachNote = note;
  }
  if (raw.swapOptionIds !== undefined) {
    if (!Array.isArray(raw.swapOptionIds) || raw.swapOptionIds.length > 24) {
      return null;
    }
    const ids: string[] = [];
    for (const item of raw.swapOptionIds) {
      if (!isSafeIdentifier(item)) return null;
      if (!ids.includes(item)) ids.push(item);
    }
    result.swapOptionIds = ids;
  }
  if (raw.intensityOverrides !== undefined) {
    if (!isPlainObject(raw.intensityOverrides)) return null;
    const overrides: Partial<Record<Exclude<IntensityLevel, 'standard'>, IntensityOverride>> = {};
    for (const level of ['gentle', 'spicy'] as const) {
      if (raw.intensityOverrides[level] !== undefined) {
        const parsed = validateIntensityOverride(raw.intensityOverrides[level]);
        if (!parsed) return null;
        overrides[level] = parsed;
      }
    }
    result.intensityOverrides = overrides;
  }

  return result;
}

function validateWorkoutBlock(raw: unknown): WorkoutBlock | null {
  if (!isPlainObject(raw)) {
    return null;
  }
  if (
    !isSafeIdentifier(raw.id) ||
    typeof raw.kind !== 'string' ||
    !BLOCK_KINDS.has(raw.kind) ||
    typeof raw.timingMode !== 'string' ||
    !TIMING_MODES.has(raw.timingMode) ||
    typeof raw.durationSec !== 'number' ||
    !Number.isInteger(raw.durationSec) ||
    raw.durationSec <= 0 ||
    raw.durationSec > SESSION_SECONDS ||
    !isValidHrZone(raw.hrZone)
  ) {
    return null;
  }

  const label = validateBoundedString(raw.label, MAX_SHORT_TEXT);
  const rpeTarget = validateBoundedString(raw.rpeTarget, 40);
  const talkTest = validateBoundedString(raw.talkTest, MAX_SHORT_TEXT);
  const summary = validateBoundedString(raw.summary, MAX_LONG_TEXT);
  if (label === null || rpeTarget === null || talkTest === null || summary === null) {
    return null;
  }

  if (raw.hrZoneMax !== undefined && !isValidHrZone(raw.hrZoneMax)) {
    return null;
  }

  const rounds = validateOptionalInt(raw.rounds, 1, 50);
  const roundRestSec = validateOptionalInt(raw.roundRestSec, 0, 600);
  const transitionSec = validateOptionalInt(raw.transitionSec, 0, 300);
  if (!rounds.ok || !roundRestSec.ok || !transitionSec.ok) {
    return null;
  }

  if (!Array.isArray(raw.exercises) || raw.exercises.length > MAX_EXERCISES_PER_BLOCK) {
    return null;
  }
  const exercises: BlockExercise[] = [];
  for (const item of raw.exercises) {
    const parsed = validateBlockExercise(item);
    if (!parsed) return null;
    exercises.push(parsed);
  }

  const block: {
    id: string;
    label: string;
    kind: BlockKind;
    timingMode: TimingMode;
    durationSec: number;
    hrZone: HeartRateZone;
    hrZoneMax?: HeartRateZone;
    rpeTarget: string;
    talkTest: string;
    rounds?: number;
    roundRestSec?: number;
    transitionSec?: number;
    summary: string;
    notesByProfile?: Partial<Record<EquipmentProfile, string>>;
    exercises: BlockExercise[];
  } = {
    id: raw.id,
    label,
    kind: raw.kind as BlockKind,
    timingMode: raw.timingMode as TimingMode,
    durationSec: raw.durationSec,
    hrZone: raw.hrZone,
    rpeTarget,
    talkTest,
    summary,
    exercises,
  };

  if (raw.hrZoneMax !== undefined) block.hrZoneMax = raw.hrZoneMax;
  if (rounds.value !== undefined) block.rounds = rounds.value;
  if (roundRestSec.value !== undefined) block.roundRestSec = roundRestSec.value;
  if (transitionSec.value !== undefined) block.transitionSec = transitionSec.value;

  if (raw.notesByProfile !== undefined) {
    if (!isPlainObject(raw.notesByProfile)) return null;
    const notes: Partial<Record<EquipmentProfile, string>> = {};
    for (const profile of ['full-gym', 'compact-studio', 'home-minimal'] as const) {
      if (raw.notesByProfile[profile] !== undefined) {
        const text = validateBoundedString(raw.notesByProfile[profile], MAX_LONG_TEXT);
        if (text === null) return null;
        notes[profile] = text;
      }
    }
    block.notesByProfile = notes;
  }

  return block;
}

function validateCustomOverride(
  expectedDate: string,
  raw: unknown,
): { readonly ok: true; readonly override: CustomDayOverride } | { readonly ok: false; readonly error: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, error: `Invalid custom workout entry for ${expectedDate}.` };
  }
  if (raw.date !== expectedDate) {
    return { ok: false, error: `Custom workout date mismatch for ${expectedDate}.` };
  }
  if (!isPlainObject(raw.slotSwaps)) {
    return { ok: false, error: `Invalid exercise swaps for ${expectedDate}.` };
  }

  const swapKeys = Object.keys(raw.slotSwaps);
  if (swapKeys.length > MAX_SWAPS_PER_DAY) {
    return { ok: false, error: `Too many exercise swaps for ${expectedDate}.` };
  }

  const slotSwaps: Record<string, string> = {};
  for (const slotId of swapKeys) {
    const exerciseId = raw.slotSwaps[slotId];
    if (!isSafeIdentifier(slotId) || !isSafeIdentifier(exerciseId)) {
      return { ok: false, error: `Invalid exercise swap identifier for ${expectedDate}.` };
    }
    setSafeProp(slotSwaps, slotId, exerciseId);
  }

  const override: {
    date: string;
    slotSwaps: Record<string, string>;
    remixedArchetypeId?: ArchetypeId;
    remixedTitle?: string;
    remixedBlocks?: WorkoutBlock[];
    intensity?: IntensityLevel;
  } = {
    date: expectedDate,
    slotSwaps,
  };

  if (raw.remixedArchetypeId !== undefined) {
    if (!isValidArchetypeId(raw.remixedArchetypeId)) {
      return { ok: false, error: `Invalid workout archetype for ${expectedDate}.` };
    }
    override.remixedArchetypeId = raw.remixedArchetypeId;
  }

  if (raw.remixedTitle !== undefined) {
    const title = validateBoundedString(raw.remixedTitle, MAX_SHORT_TEXT);
    if (title === null) {
      return { ok: false, error: `Invalid custom workout title for ${expectedDate}.` };
    }
    override.remixedTitle = title;
  }

  if (raw.intensity !== undefined) {
    if (!isValidIntensity(raw.intensity)) {
      return { ok: false, error: `Invalid intensity preset for ${expectedDate}.` };
    }
    override.intensity = raw.intensity;
  }

  if (raw.remixedBlocks !== undefined) {
    if (
      !Array.isArray(raw.remixedBlocks) ||
      raw.remixedBlocks.length === 0 ||
      raw.remixedBlocks.length > MAX_BLOCKS_PER_DAY
    ) {
      return { ok: false, error: `Invalid workout block list for ${expectedDate}.` };
    }
    const blocks: WorkoutBlock[] = [];
    let totalSec = 0;
    for (const rawBlock of raw.remixedBlocks) {
      const block = validateWorkoutBlock(rawBlock);
      if (!block) {
        return { ok: false, error: `Invalid workout block inside ${expectedDate}.` };
      }
      totalSec += block.durationSec;
      blocks.push(block);
    }
    if (totalSec !== SESSION_SECONDS) {
      return {
        ok: false,
        error: `Custom workout for ${expectedDate} must total exactly 45 minutes.`,
      };
    }
    override.remixedBlocks = blocks;
  }

  return { ok: true, override };
}

function validateDateArray(raw: unknown, label: string): string[] | string {
  if (!Array.isArray(raw) || raw.length > 64) {
    return `${label} must be a list of January 2027 dates.`;
  }
  const unique = new Set<string>();
  for (const item of raw) {
    if (!isProgramDate(item)) {
      return `${label} contains a date outside January 2027.`;
    }
    unique.add(item);
  }
  return Array.from(unique).sort();
}

export function validateAppState(input: unknown): StateValidationResult {
  if (containsForbiddenOwnKey(input, 0)) {
    return {
      ok: false,
      error: 'Progress file contains unsupported property names.',
    };
  }

  if (!isPlainObject(input)) {
    return { ok: false, error: 'Progress file must be a JSON object.' };
  }

  if (input.schemaVersion !== 1) {
    return { ok: false, error: 'Unsupported progress file version.' };
  }

  if (!isValidEquipmentProfile(input.equipmentProfile)) {
    return { ok: false, error: 'Invalid equipment profile in progress file.' };
  }

  if (!isValidIntensity(input.intensity)) {
    return { ok: false, error: 'Invalid intensity setting in progress file.' };
  }

  if (typeof input.timerMuted !== 'boolean') {
    return { ok: false, error: 'Invalid timer sound setting in progress file.' };
  }

  const completedDates = validateDateArray(input.completedDates, 'Completed dates');
  if (typeof completedDates === 'string') {
    return { ok: false, error: completedDates };
  }

  const rawRestDates = validateDateArray(input.restProtectedDates, 'Rest dates');
  if (typeof rawRestDates === 'string') {
    return { ok: false, error: rawRestDates };
  }
  const completedSet = new Set(completedDates);
  const restProtectedDates = rawRestDates.filter((date) => !completedSet.has(date));

  if (!isPlainObject(input.checkedSlots)) {
    return { ok: false, error: 'Invalid checked exercises map.' };
  }
  const checkedKeys = Object.keys(input.checkedSlots);
  if (checkedKeys.length > MAX_CHECKED_SLOTS) {
    return { ok: false, error: 'Too many checked exercise records.' };
  }
  const checkedSlots: Record<string, boolean> = {};
  for (const key of checkedKeys) {
    if (!isSafeRecordKey(key)) {
      return { ok: false, error: 'Invalid checked exercise key.' };
    }
    const separator = key.indexOf('::');
    const datePart = separator > 0 ? key.slice(0, separator) : '';
    const slotPart = separator > 0 ? key.slice(separator + 2) : '';
    const value = input.checkedSlots[key];
    if (!isProgramDate(datePart) || !isSafeIdentifier(slotPart) || typeof value !== 'boolean') {
      return { ok: false, error: 'Invalid checked exercise entry.' };
    }
    if (value) {
      setSafeProp(checkedSlots, `${datePart}::${slotPart}`, true);
    }
  }

  if (!isPlainObject(input.checkIns)) {
    return { ok: false, error: 'Invalid brace check-in log.' };
  }
  const checkInKeys = Object.keys(input.checkIns);
  if (checkInKeys.length > 31) {
    return { ok: false, error: 'Too many brace check-in entries.' };
  }
  const checkIns: Record<string, BraceCheckInEntry> = {};
  for (const date of checkInKeys) {
    if (!isProgramDate(date)) {
      return { ok: false, error: 'Brace check-in contains a date outside January 2027.' };
    }
    const entry = input.checkIns[date];
    if (!isPlainObject(entry) || entry.date !== date || !isValidCheckInTier(entry.tier)) {
      return { ok: false, error: `Invalid brace check-in entry for ${date}.` };
    }
    if (typeof entry.updatedAt !== 'string' || entry.updatedAt.length === 0 || entry.updatedAt.length > 48) {
      return { ok: false, error: `Invalid check-in timestamp for ${date}.` };
    }
    let note: string | undefined;
    if (entry.note !== undefined) {
      if (typeof entry.note !== 'string') {
        return { ok: false, error: `Invalid check-in note for ${date}.` };
      }
      if (entry.note.length > MAX_NOTE_LENGTH) {
        return {
          ok: false,
          error: `Check-in note for ${date} exceeds ${MAX_NOTE_LENGTH} characters.`,
        };
      }
      note = sanitizeCheckInNote(entry.note);
    }

    const cleanEntry: BraceCheckInEntry =
      note !== undefined
        ? { date, tier: entry.tier, note, updatedAt: stripControlChars(entry.updatedAt).trim() }
        : { date, tier: entry.tier, updatedAt: stripControlChars(entry.updatedAt).trim() };
    setSafeProp(checkIns, date, cleanEntry);
  }

  if (!isPlainObject(input.customOverrides)) {
    return { ok: false, error: 'Invalid custom workout overrides.' };
  }
  const overrideKeys = Object.keys(input.customOverrides);
  if (overrideKeys.length > 31) {
    return { ok: false, error: 'Too many custom workout overrides.' };
  }
  const customOverrides: Record<string, CustomDayOverride> = {};
  for (const date of overrideKeys) {
    if (!isProgramDate(date)) {
      return { ok: false, error: 'Custom workout override contains a date outside January 2027.' };
    }
    const validated = validateCustomOverride(date, input.customOverrides[date]);
    if (!validated.ok) {
      return { ok: false, error: validated.error };
    }
    setSafeProp(customOverrides, date, validated.override);
  }

  return {
    ok: true,
    state: {
      schemaVersion: 1,
      equipmentProfile: input.equipmentProfile,
      intensity: input.intensity,
      timerMuted: input.timerMuted,
      completedDates,
      restProtectedDates,
      checkedSlots,
      checkIns,
      customOverrides,
    },
  };
}

function getUtf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).byteLength;
  }
  return text.length * 2;
}

export function parseImportAppState(rawJson: string): StateValidationResult {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { ok: false, error: 'Selected file is empty.' };
  }
  if (rawJson.length > MAX_STORAGE_BYTES || getUtf8ByteLength(rawJson) > MAX_STORAGE_BYTES) {
    return { ok: false, error: 'Progress file exceeds the 256 KB size limit.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }

  return validateAppState(parsed);
}

export function parseStoredAppState(rawJson: string | null): AppState {
  if (typeof rawJson !== 'string' || rawJson.length === 0) {
    return createDefaultAppState();
  }
  const result = parseImportAppState(rawJson);
  return result.ok ? result.state : createDefaultAppState();
}

export function serializeAppState(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function hasCustomOverrideContent(override: CustomDayOverride): boolean {
  return (
    Object.keys(override.slotSwaps).length > 0 ||
    override.remixedArchetypeId !== undefined ||
    override.remixedTitle !== undefined ||
    (override.remixedBlocks !== undefined && override.remixedBlocks.length > 0) ||
    override.intensity !== undefined
  );
}
