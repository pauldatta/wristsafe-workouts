import { describe, expect, it } from 'vitest';
import type {
  ArchetypeId,
  CheckInTier,
  DayOfWeek,
  EquipmentProfile,
  IntensityLevel,
} from '../../types/workout';
import {
  buildRemixedWorkout,
  createRemixedOverride,
  getAvailableSwapsForSlot,
} from '../../utils/workoutRemix';
import {
  TOTAL_WORKOUT_SECONDS,
  buildTimelineSegments,
  computeZoneMinutes,
  flattenWorkoutToTimerSteps,
  formatSecondsMmSs,
  measureRawBlockDurationSec,
  resolveEffectivePrescription,
  resolveSlotExercise,
} from '../../utils/timerTimeline';
import {
  ARCHETYPES,
  ARCHETYPE_LIST,
  COMPACT_STUDIO_ALLOWED_EQUIPMENT,
  EQUIPMENT_LABELS,
  EQUIPMENT_PROFILES,
  HOME_MINIMAL_ALLOWED_EQUIPMENT,
  HR_ZONES,
  OPTIONAL_ONLY_EQUIPMENT,
} from '../archetypes';
import { EXERCISES, EXERCISE_LIST, getExerciseById } from '../exercises';
import {
  PLAN_BY_DATE,
  PLAN_JAN_2027,
  PROGRAM_END_DATE,
  PROGRAM_START_DATE,
  WEEK_PHASES,
  WEEK_PHASES_BY_ID,
  applyDayOverride,
  getAdjacentDates,
  getDaysByPhase,
  getRequiredEquipmentForDay,
  getWorkoutDayByDate,
  getWorkoutDayByNumber,
  resolveDefaultPlanDate,
} from '../planJan2027';
import { SAFETY_GUIDE } from '../safetyGuide';

const PROFILES: readonly EquipmentProfile[] = ['full-gym', 'compact-studio', 'home-minimal'];
const INTENSITIES: readonly IntensityLevel[] = ['gentle', 'standard', 'spicy'];
const CHECK_IN_TIERS: readonly CheckInTier[] = ['green', 'amber'];
const ARCHETYPE_IDS: readonly ArchetypeId[] = ARCHETYPE_LIST.map((a) => a.id);
const UTC_DAY_NAMES: readonly DayOfWeek[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

describe('January 2027 plan calendar & metadata', () => {
  it('contains exactly 31 sorted unique days from 2027-01-01 to 2027-01-31 with exact weekdays', () => {
    expect(PLAN_JAN_2027).toHaveLength(31);
    expect(PLAN_JAN_2027[0].date).toBe(PROGRAM_START_DATE);
    expect(PLAN_JAN_2027[30].date).toBe(PROGRAM_END_DATE);

    const seenDates = new Set<string>();
    for (let i = 0; i < 31; i += 1) {
      const day = PLAN_JAN_2027[i];
      const expectedDate = `2027-01-${String(i + 1).padStart(2, '0')}`;
      expect(day.date).toBe(expectedDate);
      expect(seenDates.has(day.date)).toBe(false);
      seenDates.add(day.date);

      expect(day.dayNumber).toBe(i + 1);
      const utc = new Date(Date.UTC(2027, 0, i + 1));
      const expectedDow = UTC_DAY_NAMES[utc.getUTCDay()];
      const expectedWeekDayIndex = (utc.getUTCDay() + 6) % 7; // Mon=0..Sun=6
      expect(day.dayOfWeek).toBe(expectedDow);
      expect(day.weekDayIndex).toBe(expectedWeekDayIndex);

      const phase = WEEK_PHASES_BY_ID[day.phaseId];
      expect(phase).toBeDefined();
      expect(day.date >= phase.startDate && day.date <= phase.endDate).toBe(true);
      expect(ARCHETYPES[day.archetypeId]).toBeDefined();
      expect(day.hrZoneProfile.length).toBeGreaterThanOrEqual(9);
      expect(day.focusRegions.length).toBeGreaterThanOrEqual(1);
    }

    expect(PLAN_JAN_2027[0].dayOfWeek).toBe('Fri');
    expect(PLAN_JAN_2027[27].dayOfWeek).toBe('Thu');
    expect(PLAN_JAN_2027[30].dayOfWeek).toBe('Sun');
  });

  it('groups into 3-day Ramp-In + four 7-day Mon-Sun weeks with milestones and Week 4 taper cap', () => {
    expect(WEEK_PHASES).toHaveLength(5);
    expect(getDaysByPhase('ramp-in')).toHaveLength(3);
    expect(getDaysByPhase('week-1')).toHaveLength(7);
    expect(getDaysByPhase('week-2')).toHaveLength(7);
    expect(getDaysByPhase('week-3')).toHaveLength(7);
    expect(getDaysByPhase('week-4')).toHaveLength(7);

    expect(getWorkoutDayByDate('2027-01-01')?.milestone?.kind).toBe('start');
    expect(getWorkoutDayByDate('2027-01-16')?.milestone?.kind).toBe('midpoint');
    expect(getWorkoutDayByDate('2027-01-28')?.milestone?.kind).toBe('four-week-check');
    expect(getWorkoutDayByDate('2027-01-31')?.milestone?.kind).toBe('finish');

    for (const day of getDaysByPhase('week-4')) {
      expect(day.wristLoad).toBe('none');
      expect(day.primaryHrZone).toBeLessThanOrEqual(3);
      for (const block of day.blocks) {
        expect(block.hrZone).toBeLessThanOrEqual(3);
      }
    }
  });

  it('resolves lookups, adjacent dates, default date clamping, and overrides cleanly', () => {
    expect(Object.keys(PLAN_BY_DATE)).toHaveLength(31);
    expect(getWorkoutDayByNumber(1)?.date).toBe('2027-01-01');
    expect(getWorkoutDayByNumber(0)).toBeUndefined();
    expect(getWorkoutDayByNumber(32)).toBeUndefined();
    expect(getWorkoutDayByDate('__proto__')).toBeUndefined();

    expect(getAdjacentDates('2027-01-01')).toEqual({ prevDate: null, nextDate: '2027-01-02' });
    expect(getAdjacentDates('2027-01-15')).toEqual({
      prevDate: '2027-01-14',
      nextDate: '2027-01-16',
    });
    expect(getAdjacentDates('2027-01-31')).toEqual({ prevDate: '2027-01-30', nextDate: null });

    expect(resolveDefaultPlanDate('2026-12-31').date).toBe('2027-01-01');
    expect(resolveDefaultPlanDate('2026-12-31').notice).toBeTruthy();
    expect(resolveDefaultPlanDate('2027-01-12')).toEqual({ date: '2027-01-12', notice: null });
    expect(resolveDefaultPlanDate('2027-02-05').date).toBe('2027-01-31');
    expect(resolveDefaultPlanDate('2027-02-05').notice).toBeTruthy();

    expect(EQUIPMENT_PROFILES.map((p) => p.id)).toEqual(PROFILES);
    expect(Object.keys(HR_ZONES)).toHaveLength(5);
    expect(ARCHETYPE_LIST).toHaveLength(7);
    for (const meta of ARCHETYPE_LIST) {
      expect(meta.mediaFile).toBe(`archetype-${meta.id}.webp`);
    }
  });
});

describe('Strict 2700-second timing & timerTimeline flattening', () => {
  it('ensures every day and block sums strictly to 2700s with zero raw overflow', () => {
    for (const day of PLAN_JAN_2027) {
      expect(day.totalMinutes).toBe(45);
      expect(day.totalSeconds).toBe(TOTAL_WORKOUT_SECONDS);
      expect(day.wristLoad).toBe('none');
      expect(day.blocks.length).toBeGreaterThanOrEqual(4);

      const seenBlockIds = new Set<string>();
      const seenSlotIds = new Set<string>();
      let daySum = 0;

      for (const block of day.blocks) {
        expect(seenBlockIds.has(block.id)).toBe(false);
        seenBlockIds.add(block.id);
        expect(block.durationSec).toBeGreaterThan(0);
        expect(Number.isInteger(block.durationSec)).toBe(true);
        expect(block.exercises.length).toBeGreaterThanOrEqual(1);
        daySum += block.durationSec;

        const rawSec = measureRawBlockDurationSec(block);
        expect(rawSec, `${day.date} ${block.id} raw overflow`).toBeLessThanOrEqual(
          block.durationSec,
        );
        expect(
          block.durationSec - rawSec,
          `${day.date} ${block.id} slack too large`,
        ).toBeLessThanOrEqual(60);

        for (const slot of block.exercises) {
          expect(seenSlotIds.has(slot.slotId)).toBe(false);
          seenSlotIds.add(slot.slotId);

          const std = resolveEffectivePrescription(block, slot, 'standard', 'green');
          const gen = resolveEffectivePrescription(block, slot, 'gentle', 'green');
          const spi = resolveEffectivePrescription(block, slot, 'spicy', 'green');
          expect(gen.workSec + gen.restSec).toBe(std.workSec + std.restSec);
          expect(spi.workSec + spi.restSec).toBe(std.workSec + std.restSec);
        }
      }

      expect(daySum, `${day.date} total seconds`).toBe(TOTAL_WORKOUT_SECONDS);
      expect(buildTimelineSegments(day.blocks).reduce((s, seg) => s + seg.seconds, 0)).toBe(
        TOTAL_WORKOUT_SECONDS,
      );
      const zm = computeZoneMinutes(day.blocks);
      expect(zm[1] + zm[2] + zm[3] + zm[4] + zm[5]).toBeCloseTo(45, 5);
    }
  });

  it('flattens all 31 days x 3 profiles x 3 intensities x 2 check-in tiers strictly to 2700s', () => {
    let checked = 0;
    const violations: string[] = [];

    for (const day of PLAN_JAN_2027) {
      for (const profile of PROFILES) {
        for (const intensity of INTENSITIES) {
          for (const checkInTier of CHECK_IN_TIERS) {
            const steps = flattenWorkoutToTimerSteps(day, {
              profile,
              intensity,
              checkInTier,
            });
            const tag = `${day.date} ${profile} ${intensity} ${checkInTier}`;
            if (steps.length === 0) {
              violations.push(`${tag}: empty steps`);
              continue;
            }

            let total = 0;
            for (let idx = 0; idx < steps.length; idx += 1) {
              const step = steps[idx];
              if (step.index !== idx) violations.push(`${tag}[${idx}]: bad index ${step.index}`);
              if (step.durationSec <= 0) violations.push(`${tag}[${idx}]: non-positive duration`);
              if (step.hrZone < 1 || step.hrZone > 5) {
                violations.push(`${tag}[${idx}]: bad hrZone ${step.hrZone}`);
              }
              total += step.durationSec;

              if ((intensity === 'gentle' || checkInTier === 'amber') && step.hrZone > 3) {
                violations.push(`${tag}[${idx}]: hrZone ${step.hrZone} exceeds cap 3`);
              }
              if (step.exerciseId) {
                const ex = EXERCISES[step.exerciseId];
                if (!ex || ex.wristLoad !== 'none') {
                  violations.push(`${tag}[${idx}]: invalid/unsafe exercise ${step.exerciseId}`);
                  continue;
                }
                if (checkInTier === 'amber' && ex.braceComfortTier !== 'all') {
                  violations.push(`${tag}[${idx}]: green-only ${ex.id} emitted in amber mode`);
                }
                if (checkInTier === 'amber' && !ex.profiles.includes(profile)) {
                  violations.push(`${tag}[${idx}]: amber ${ex.id} incompatible with ${profile}`);
                }
                if (
                  ex.category === 'upper-left' &&
                  step.subtitle &&
                  (step.subtitle.includes('Right side') || step.subtitle.includes('Right leg'))
                ) {
                  violations.push(`${tag}[${idx}]: upper-left emitted right-side cue`);
                }
              }
            }

            if (total !== TOTAL_WORKOUT_SECONDS) {
              violations.push(`${tag}: total ${total} !== ${TOTAL_WORKOUT_SECONDS}`);
            }
            checked += 1;
          }
        }
      }
    }
    expect(violations).toEqual([]);
    expect(checked).toBe(31 * 3 * 3 * 2);
    expect(formatSecondsMmSs(2700)).toBe('45:00');
    expect(formatSecondsMmSs(65)).toBe('01:05');
  }, 15000);

  it('applies custom slot swaps safely and ignores invalid or unsafe keys', () => {
    const day = PLAN_JAN_2027[3]; // Jan 4
    const firstSlot = day.blocks[1].exercises[0];
    const swapped = resolveSlotExercise(
      firstSlot,
      'full-gym',
      { [firstSlot.slotId]: 'lb-bw-squat' },
      'green',
    );
    expect(swapped.exerciseId).toBe('lb-bw-squat');
    expect(swapped.isCustomSwap).toBe(true);

    const incompatible = resolveSlotExercise(
      firstSlot,
      'home-minimal',
      { [firstSlot.slotId]: 'lb-box-squat-lh' },
      'green',
    );
    expect(incompatible.exerciseId).toBe(firstSlot.exerciseByProfile['home-minimal']);
    expect(incompatible.isCustomSwap).toBe(false);

    // Prototype keys (e.g. from crafted JSON imports) must safely return undefined / ignore
    for (const protoKey of ['toString', 'valueOf', 'constructor', '__proto__']) {
      expect(getExerciseById(protoKey)).toBeUndefined();
      const poisonedSlot = {
        ...firstSlot,
        exerciseByProfile: {
          'full-gym': protoKey,
          'compact-studio': protoKey,
          'home-minimal': protoKey,
        },
        swapOptionIds: [protoKey, 'lb-bw-squat'],
      };
      expect(getAvailableSwapsForSlot(poisonedSlot, 'full-gym').map((e) => e.id)).toEqual([
        'lb-bw-squat',
      ]);
      const resolved = resolveSlotExercise(
        firstSlot,
        'full-gym',
        { [firstSlot.slotId]: protoKey },
        'green',
      );
      expect(resolved.exerciseId).toBe(firstSlot.exerciseByProfile['full-gym']);
      expect(resolved.isCustomSwap).toBe(false);
    }

    // M1 & L2 regression checks
    expect(EXERCISES['lb-hip-thrust-elev'].floorTransition).toBe(true);
    expect(EXERCISES['ub-lh-pulldown'].floorTransition).toBe(true);
    expect(EXERCISES['lb-bulgarian-bw'].watchOut.toLowerCase()).not.toContain('hop gently');
  });
});

describe('workoutRemix engine', () => {
  it('builds valid 2700s workouts for every archetype x profile x intensity x tier x floor mode', () => {
    const baseDay = PLAN_JAN_2027[3];
    let seed = 101;
    let combos = 0;
    const violations: string[] = [];

    for (const archetypeId of ARCHETYPE_IDS) {
      for (const equipmentProfile of PROFILES) {
        for (const intensity of INTENSITIES) {
          for (const checkInTier of CHECK_IN_TIERS) {
            for (const noFloorTransitions of [false, true]) {
              seed += 7;
              const tag = `${archetypeId}/${equipmentProfile}/${intensity}/${checkInTier}/nf=${noFloorTransitions}`;
              const blocks = buildRemixedWorkout(
                {
                  targetDate: '2027-01-12',
                  equipmentProfile,
                  archetypeId,
                  intensity,
                  noFloorTransitions,
                  pinnedSlotIds: [],
                },
                baseDay,
                undefined,
                { seed, checkInTier },
              );

              const blockTotal = blocks.reduce((s, b) => s + b.durationSec, 0);
              if (blockTotal !== TOTAL_WORKOUT_SECONDS) {
                violations.push(`${tag}: blockTotal ${blockTotal}`);
              }

              for (const block of blocks) {
                if (measureRawBlockDurationSec(block) > block.durationSec) {
                  violations.push(`${tag} ${block.id}: raw overflow`);
                }
                for (const slot of block.exercises) {
                  for (const p of PROFILES) {
                    const id = slot.exerciseByProfile[p];
                    const ex = EXERCISES[id];
                    if (!ex || ex.wristLoad !== 'none' || !ex.profiles.includes(p)) {
                      violations.push(`${tag} ${slot.slotId}: bad ${p} ref ${id}`);
                      continue;
                    }
                    for (const eq of ex.equipment) {
                      if (OPTIONAL_ONLY_EQUIPMENT.has(eq)) {
                        violations.push(`${tag} ${slot.slotId}: optional eq ${eq}`);
                      }
                    }
                  }
                  const active = EXERCISES[slot.exerciseByProfile[equipmentProfile]];
                  if (noFloorTransitions && active.floorTransition) {
                    violations.push(`${tag}: floorTransition on ${active.id}`);
                  }
                  if (checkInTier === 'amber' && active.braceComfortTier !== 'all') {
                    violations.push(`${tag}: green-only ${active.id}`);
                  }
                  if (
                    slot.isPerSide &&
                    (active.category === 'upper-left' || active.loadingSide === 'left-only')
                  ) {
                    violations.push(`${tag}: isPerSide on ${active.id}`);
                  }
                }
              }

              const steps = flattenWorkoutToTimerSteps(baseDay, {
                profile: equipmentProfile,
                intensity,
                checkInTier,
                blocksOverride: blocks,
              });
              const stepTotal = steps.reduce((s, st) => s + st.durationSec, 0);
              if (stepTotal !== TOTAL_WORKOUT_SECONDS) {
                violations.push(`${tag}: stepTotal ${stepTotal}`);
              }
              combos += 1;
            }
          }
        }
      }
    }
    expect(violations).toEqual([]);
    expect(combos).toBe(7 * 3 * 3 * 2 * 2);
  }, 15000);

  it('preserves pinned slots across shuffles and builds valid overrides', () => {
    const baseDay = PLAN_JAN_2027[3];
    const first = buildRemixedWorkout(
      {
        targetDate: baseDay.date,
        equipmentProfile: 'full-gym',
        archetypeId: 'lower-drive',
        intensity: 'standard',
        noFloorTransitions: false,
        pinnedSlotIds: [],
      },
      baseDay,
      undefined,
      { seed: 42 },
    );
    const pinnedSlot = first[1].exercises[0];
    const second = buildRemixedWorkout(
      {
        targetDate: baseDay.date,
        equipmentProfile: 'full-gym',
        archetypeId: 'lower-drive',
        intensity: 'spicy',
        noFloorTransitions: false,
        pinnedSlotIds: [pinnedSlot.slotId],
      },
      baseDay,
      first,
      { seed: 999 },
    );
    expect(second[1].exercises[0].exerciseByProfile['full-gym']).toBe(
      pinnedSlot.exerciseByProfile['full-gym'],
    );

    const override = createRemixedOverride(
      {
        targetDate: baseDay.date,
        equipmentProfile: 'full-gym',
        archetypeId: 'lower-drive',
        intensity: 'spicy',
        noFloorTransitions: false,
        pinnedSlotIds: [],
      },
      second,
    );
    const merged = applyDayOverride(baseDay, override);
    expect(merged.blocks).toBe(second);
    expect(merged.title).toContain('Lower Drive');
  });

  it('avoids duplicate exercises across blocks whenever distinct compatible candidates exist', () => {
    const jan28 = PLAN_JAN_2027[27]; // Thu Jan 28 (Reset & Flow)
    const violations: string[] = [];

    for (const equipmentProfile of PROFILES) {
      for (const checkInTier of CHECK_IN_TIERS) {
        for (const noFloorTransitions of [false, true]) {
          for (const seed of [1, 17, 42, 108, 777]) {
            const blocks = buildRemixedWorkout(
              {
                targetDate: jan28.date,
                equipmentProfile,
                archetypeId: 'reset-flow',
                intensity: 'standard',
                noFloorTransitions,
                pinnedSlotIds: [],
              },
              jan28,
              undefined,
              { seed, checkInTier },
            );
            const seen = new Set<string>();
            for (const block of blocks) {
              for (const slot of block.exercises) {
                const id = slot.exerciseByProfile[equipmentProfile];
                if (seen.has(id)) {
                  violations.push(
                    `reset-flow/${equipmentProfile}/${checkInTier}/nf=${noFloorTransitions}/seed=${seed}: duplicate ${id}`,
                  );
                }
                seen.add(id);
              }
            }
          }
        }
      }
    }

    // Across all 7 archetypes x 3 profiles x standard x green (floor allowed), zero duplicates.
    for (const archetypeId of ARCHETYPE_IDS) {
      for (const equipmentProfile of PROFILES) {
        const blocks = buildRemixedWorkout(
          {
            targetDate: jan28.date,
            equipmentProfile,
            archetypeId,
            intensity: 'standard',
            noFloorTransitions: false,
            pinnedSlotIds: [],
          },
          jan28,
          undefined,
          { seed: 2027, checkInTier: 'green' },
        );
        const seen = new Set<string>();
        for (const block of blocks) {
          for (const slot of block.exercises) {
            const id = slot.exerciseByProfile[equipmentProfile];
            if (seen.has(id)) {
              violations.push(`${archetypeId}/${equipmentProfile}: duplicate ${id}`);
            }
            seen.add(id);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });
});

describe('Exercise catalog safety, equipment alignment & referential integrity', () => {
  it('enforces wristLoad none, zero/low impact, complete coaching fields, and profile equipment rules', () => {
    expect(EXERCISE_LIST.length).toBeGreaterThanOrEqual(70);

    const seenIds = new Set<string>();
    for (const ex of EXERCISE_LIST) {
      expect(seenIds.has(ex.id)).toBe(false);
      seenIds.add(ex.id);
      expect(ex.wristLoad).toBe('none');
      expect(['zero', 'low']).toContain(ex.impactLevel);
      expect(ex.profiles.length).toBeGreaterThanOrEqual(1);
      expect(ex.equipment.length).toBeGreaterThanOrEqual(1);
      expect(ex.setupTip.trim().length).toBeGreaterThan(5);
      expect(ex.whySafe.trim().length).toBeGreaterThan(5);
      expect(ex.watchOut.trim().length).toBeGreaterThan(5);
      expect(ex.rightArmCue.trim().length).toBeGreaterThan(5);
      expect(ex.formCues.length).toBeGreaterThanOrEqual(2);
      expect(ex.targetMuscles.length).toBeGreaterThanOrEqual(1);
      expect(ex.bodyRegions.length).toBeGreaterThanOrEqual(1);
      expect(Boolean(ex.greenOnly)).toBe(ex.braceComfortTier === 'green-only');

      for (const eq of ex.equipment) {
        expect(EQUIPMENT_LABELS[eq]).toBeTruthy();
      }
      if (ex.profiles.includes('compact-studio')) {
        for (const eq of ex.equipment) {
          expect(
            COMPACT_STUDIO_ALLOWED_EQUIPMENT.has(eq),
            `${ex.id} uses disallowed compact-studio equipment ${eq}`,
          ).toBe(true);
        }
      }
      if (ex.profiles.includes('home-minimal')) {
        for (const eq of ex.equipment) {
          expect(
            HOME_MINIMAL_ALLOWED_EQUIPMENT.has(eq),
            `${ex.id} uses disallowed home-minimal equipment ${eq}`,
          ).toBe(true);
        }
      }

      if (ex.category === 'upper-left') {
        expect(ex.loadingSide).toBe('left-only');
        const joined = `${ex.name} ${ex.setupTip} ${ex.formCues.join(' ')}`.toLowerCase();
        expect(joined).not.toMatch(/\b(both arms|switch arms|right arm press|right hand grip)\b/);
      }

      for (const swapId of ex.swapPool) {
        expect(EXERCISES[swapId], `${ex.id} bad swapPool ref ${swapId}`).toBeDefined();
      }
      for (const p of ex.profiles) {
        const compatibleSwaps = ex.swapPool.filter((sid) => EXERCISES[sid]?.profiles.includes(p));
        expect(
          compatibleSwaps.length,
          `${ex.id} needs >= 1 swap compatible with ${p}`,
        ).toBeGreaterThanOrEqual(1);
      }

      if (ex.braceComfortTier === 'green-only') {
        expect(ex.amberSwapId, `${ex.id} missing amberSwapId`).toBeTruthy();
        const amber = ex.amberSwapId ? EXERCISES[ex.amberSwapId] : undefined;
        expect(amber, `${ex.id} amberSwapId missing in catalog`).toBeDefined();
        expect(amber?.braceComfortTier).toBe('all');
        for (const p of ex.profiles) {
          expect(
            amber?.profiles,
            `${ex.id} amberSwap ${amber?.id} must support ${p}`,
          ).toContain(p);
        }
      }
    }
  });

  it('verifies all 31 days resolve cleanly, avoid optional-only defaults, and protect upper-left spacing', () => {
    const upperLeftDayNumbers: number[] = [];

    for (const day of PLAN_JAN_2027) {
      if (day.archetypeId === 'single-side-strong') {
        upperLeftDayNumbers.push(day.dayNumber);
      }
      let usesUpperLeft = false;

      for (const profile of PROFILES) {
        expect(getRequiredEquipmentForDay(day, profile).length).toBeGreaterThanOrEqual(1);
      }

      for (const block of day.blocks) {
        for (const slot of block.exercises) {
          for (const p of PROFILES) {
            const id = slot.exerciseByProfile[p];
            const ex = EXERCISES[id];
            expect(ex, `${day.date} ${slot.slotId} missing ${id}`).toBeDefined();
            expect(ex.profiles, `${day.date} ${slot.slotId} ${id} lacks ${p}`).toContain(p);
            for (const eq of ex.equipment) {
              expect(
                OPTIONAL_ONLY_EQUIPMENT.has(eq),
                `${day.date} ${slot.slotId} ${id} must not require optional ${eq}`,
              ).toBe(false);
            }
            if (ex.category === 'upper-left') usesUpperLeft = true;
            if (slot.isPerSide) {
              expect(ex.category, `${day.date} ${slot.slotId}`).not.toBe('upper-left');
              expect(ex.loadingSide, `${day.date} ${slot.slotId}`).not.toBe('left-only');
            }
            expect(getAvailableSwapsForSlot(slot, p, 'green', id).length).toBeGreaterThanOrEqual(1);
          }

          if (slot.swapOptionIds) {
            for (const sid of slot.swapOptionIds) {
              expect(EXERCISES[sid], `${day.date} ${slot.slotId} bad swap ${sid}`).toBeDefined();
            }
          }
        }
      }

      if (usesUpperLeft && day.archetypeId !== 'single-side-strong') {
        // Ensure every day containing left-arm upper exercises has >= 2 days gap from single-side-strong
        for (const ssDay of upperLeftDayNumbers) {
          expect(Math.abs(day.dayNumber - ssDay)).toBeGreaterThanOrEqual(2);
        }
      }
    }

    for (let i = 1; i < upperLeftDayNumbers.length; i += 1) {
      expect(upperLeftDayNumbers[i] - upperLeftDayNumbers[i - 1]).toBeGreaterThanOrEqual(2);
    }

    // Verify no consecutive days anywhere prescribe upper-left exercises
    const allUpperDays = PLAN_JAN_2027.filter((d) =>
      d.blocks.some((b) =>
        b.exercises.some((s) =>
          PROFILES.some((p) => EXERCISES[s.exerciseByProfile[p]].category === 'upper-left'),
        ),
      ),
    ).map((d) => d.dayNumber);
    for (let i = 1; i < allUpperDays.length; i += 1) {
      expect(allUpperDays[i] - allUpperDays[i - 1]).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('Forbidden-movement linter & public-ready hygiene', () => {
  const BANNED_MOVEMENT_PATTERNS: readonly RegExp[] = [
    /\bburpee/i,
    /\bpush[\s-]?up/i,
    /\bbarbell\b/i,
    /\bjump rope\b/i,
    /\bbox jump\b/i,
    /\bjump squat\b/i,
    /\bsmith machine\b/i,
    /\bskierg\b/i,
    /\browing machine\b/i,
    /\brower\b/i,
    /\bassault bike\b/i,
    /\bair bike\b/i,
    /\bbattle rope\b/i,
    /\bpull[\s-]?up\b/i,
    /\bchin[\s-]?up\b/i,
    /\bbird[\s-]?dog\b/i,
    /\bdownward dog\b/i,
    /\bab wheel\b/i,
    /\bcaptain'?s? chair\b/i,
    /\bsled\b/i,
    /\bmed(?:icine)? ball slam\b/i,
    /\bheavy bag\b/i,
    /\bpull[\s-]?apart\b/i,
    /\bsafety squat bar\b/i,
    /\bweighted vest\b/i,
    /\bwrist cuff\b/i,
    /\bforearm cuff\b/i,
    /\bjumping jack\b/i,
    /\bfire hydrant\b/i,
    /\bdonkey kick\b/i,
    /\bcobra\b/i,
    /\bsphinx\b/i,
    /\bpigeon\b/i,
    /\bright[\s-]?side.*plank\b/i,
    /\bskater\b/i,
    /\bleg press\b/i,
    /\bhack squat\b/i,
    /\bstairmaster\b/i,
    /\bstepmill\b/i,
    /\bgoblet\b/i,
  ];

  it('rejects any forbidden movement in active exercise names and day titles', () => {
    for (const ex of EXERCISE_LIST) {
      for (const label of [ex.name, ex.shortName]) {
        for (const pat of BANNED_MOVEMENT_PATTERNS) {
          expect(label, `${ex.id} matched ${pat}`).not.toMatch(pat);
        }
        if (/\bplank\b/i.test(label)) {
          expect(label, `${ex.id} plank must be left-side only`).toMatch(/left[\s-]?side/i);
        }
        if (/\bcat[\s-]?cow\b/i.test(label)) {
          expect(label, `${ex.id} cat-cow must be standing or seated`).toMatch(/standing|seated/i);
        }
        if (/\bfoam roll/i.test(label)) {
          expect(label, `${ex.id} foam roll must be thoracic only`).toMatch(/thoracic/i);
        }
      }
    }
    for (const day of PLAN_JAN_2027) {
      for (const pat of BANNED_MOVEMENT_PATTERNS) {
        expect(day.title).not.toMatch(pat);
      }
    }
  });

  it('keeps public dataset free of em dashes, internal shortlinks, external URLs, emails, and local paths', () => {
    expect(SAFETY_GUIDE.sixRules).toHaveLength(6);
    expect(SAFETY_GUIDE.redFlags.length).toBeGreaterThanOrEqual(5);
    expect(SAFETY_GUIDE.optionalRunChecklist).toHaveLength(5);
    expect(SAFETY_GUIDE.checkInGuidance).toHaveLength(3);
    expect(SAFETY_GUIDE.disclaimer.toLowerCase()).toContain('not medical advice');

    const serialized = JSON.stringify({
      ARCHETYPES,
      EQUIPMENT_PROFILES,
      EQUIPMENT_LABELS,
      HR_ZONES,
      EXERCISES,
      SAFETY_GUIDE,
      WEEK_PHASES,
      PLAN_JAN_2027,
    });

    expect(serialized).not.toContain('\u2014');
    expect(serialized).not.toMatch(/\bgo\/[a-z0-9-]+/i);
    expect(serialized).not.toMatch(/https?:\/\//i);
    expect(serialized).not.toMatch(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
    expect(serialized).not.toMatch(/\/usr\/local\/|\/home\/|\/depot\/|\/Users\//);
    expect(serialized).not.toMatch(/\bAIza[0-9A-Za-z_-]{10,}|\bsk-[0-9A-Za-z]{10,}/);
  });
});
