import { useMemo, useState } from 'react';
import type { ArchetypeId, SessionCategory } from '../../types/workout';
import type { PlanViewProps } from '../../types/store';
import { WristSafeBadge } from '../common/WristSafeBadge';
import { ProgressStrip } from '../progress/ProgressStrip';
import { WeeklySplitStrip } from './WeeklySplitStrip';
import { CalendarGrid } from './CalendarGrid';
import { WeekSummaryCard } from './WeekSummaryCard';
import styles from './PlanView.module.css';

export function PlanView({
  plan,
  phases,
  archetypes,
  equipmentProfiles,
  activeDate,
  defaultDate,
  store,
  progress,
  onNavigate,
}: PlanViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<SessionCategory | 'all'>('all');
  const [selectedArchetypeId, setSelectedArchetypeId] = useState<ArchetypeId | null>(null);

  const equipmentLabel = useMemo(() => {
    const match = equipmentProfiles.find((p) => p.id === store.state.equipmentProfile);
    return match?.shortLabel ?? match?.label ?? store.state.equipmentProfile;
  }, [equipmentProfiles, store.state.equipmentProfile]);

  const weeklyCountMap = useMemo(() => {
    const map = new Map(progress.weeklyCounts.map((w) => [w.phaseId, w]));
    return map;
  }, [progress.weeklyCounts]);

  const completedSet = useMemo(
    () => new Set(store.state.completedDates),
    [store.state.completedDates],
  );
  const restSet = useMemo(
    () => new Set(store.state.restProtectedDates),
    [store.state.restProtectedDates],
  );

  function handleSelectDay(date: string) {
    onNavigate({ view: 'today', date });
  }

  function handleRemixArchetype(archetypeId: ArchetypeId) {
    const preferred =
      plan.find((d) => d.archetypeId === archetypeId && d.date >= activeDate) ??
      plan.find((d) => d.archetypeId === archetypeId && d.phaseId === 'week-1') ??
      plan.find((d) => d.archetypeId === archetypeId);
    onNavigate({ view: 'remix', date: preferred?.date ?? activeDate });
  }

  function handleCategoryChange(next: SessionCategory | 'all') {
    setCategoryFilter(next);
    if (next !== 'all' && selectedArchetypeId) {
      const selected = archetypes[selectedArchetypeId];
      if (selected && selected.category !== next) {
        setSelectedArchetypeId(null);
      }
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroMeta}>
          <span className="eyebrow">January 2027 · 31 Days</span>
          <WristSafeBadge label="Guard on · Rest when you need to" />
        </div>
        <h1>Your January training plan</h1>
        <p className={styles.heroLead}>
          Three gentle ramp-in days followed by four balanced Monday to Sunday weeks. Every session
          is locked to 45 minutes, and Days 29 to 31 stay unloaded until your clinician clears you.
        </p>
      </header>

      <section className={styles.section} aria-labelledby="plan-progress-heading">
        <div className="section-head">
          <span className="sec-num">01</span>
          <h2 id="plan-progress-heading">Progress so far</h2>
        </div>
        <ProgressStrip progress={progress} equipmentLabel={equipmentLabel} />
      </section>

      <section className={styles.section} aria-labelledby="plan-split-heading">
        <div className="section-head">
          <span className="sec-num">02</span>
          <h2 id="plan-split-heading">Weekly 7-day cadence</h2>
        </div>
        <WeeklySplitStrip
          archetypes={archetypes}
          categoryFilter={categoryFilter}
          selectedArchetypeId={selectedArchetypeId}
          onCategoryChange={handleCategoryChange}
          onSelectArchetype={setSelectedArchetypeId}
          onRemixArchetype={handleRemixArchetype}
        />
      </section>

      <section className={styles.section} aria-labelledby="plan-calendar-heading">
        <div className="section-head">
          <span className="sec-num">03</span>
          <h2 id="plan-calendar-heading">January 2027 calendar</h2>
        </div>
        <CalendarGrid
          plan={plan}
          phases={phases}
          archetypes={archetypes}
          activeDate={activeDate}
          defaultDate={defaultDate}
          completedDates={completedSet}
          restProtectedDates={restSet}
          customOverrides={store.state.customOverrides}
          categoryFilter={categoryFilter}
          selectedArchetypeId={selectedArchetypeId}
          onClearFilters={() => {
            setCategoryFilter('all');
            setSelectedArchetypeId(null);
          }}
          onSelectDay={handleSelectDay}
        />
      </section>

      <section className={styles.section} aria-labelledby="plan-phases-heading">
        <div className="section-head">
          <span className="sec-num">04</span>
          <h2 id="plan-phases-heading">Five-phase progression</h2>
        </div>
        <div className={styles.phaseGrid}>
          {phases.map((phase) => {
            const counts = weeklyCountMap.get(phase.id);
            const phaseDays = plan.filter((d) => d.phaseId === phase.id);
            const completed =
              counts?.completed ??
              phaseDays.filter((d) => completedSet.has(d.date)).length;
            const restProtected =
              counts?.restProtected ??
              phaseDays.filter((d) => restSet.has(d.date) && !completedSet.has(d.date)).length;
            const total = counts?.total ?? (phaseDays.length > 0 ? phaseDays.length : phase.id === 'ramp-in' ? 3 : 7);

            return (
              <WeekSummaryCard
                key={phase.id}
                phase={phase}
                completed={completed}
                restProtected={restProtected}
                total={total}
                onOpenStart={() => handleSelectDay(phase.startDate)}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
