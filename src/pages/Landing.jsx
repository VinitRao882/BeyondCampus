import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ShieldCheck,
  ClipboardCheck,
  Lock,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import DeckCard from '../components/DeckCard';
import CurveChart from '../components/CurveChart';
import { CANDIDATES, SHORTLIST_CUTOFF } from '../services/mockData';

function DeltaSlot({ fromLabel, fromValue, toLabel, toValue }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-2.5 dark:border-[#222226] dark:bg-[#111113]">
      <div className="min-w-0">
        <span className="block truncate text-[11px] text-[#64748B] dark:text-[#8A8A93]">
          {fromLabel}
        </span>
        <span className="font-mono-tabular block truncate text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
          {fromValue}
        </span>
      </div>
      <ArrowRight
        className="h-3.5 w-3.5 shrink-0 text-[#64748B] dark:text-[#8A8A93]"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <div className="min-w-0 text-right">
        <span className="block truncate text-[11px] text-[#64748B] dark:text-[#8A8A93]">
          {toLabel}
        </span>
        <span className="font-mono-tabular block truncate text-xs font-medium text-[#059669] dark:text-[#10B981]">
          {toValue}
        </span>
      </div>
    </div>
  );
}

export default function Landing() {
  const { t } = useI18n();
  const { left, center, right } = t.landing.deck;
  const ranked = [...CANDIDATES].sort((a, b) => a.blindRank - b.blindRank);

  const metrics = [
    {
      label: 'Top blind score',
      value: '92',
      delta: '+17 vs cutoff',
      tone: 'text-[#059669] dark:text-[#10B981]',
    },
    {
      label: 'Hidden tests passed',
      value: '05/05',
      delta: 'BC-101 verified',
      tone: 'text-[#059669] dark:text-[#10B981]',
    },
    {
      label: 'Integrity flags',
      value: '01',
      delta: 'Cleared live',
      tone: 'text-[#0284C7] dark:text-[#38BDF8]',
    },
    {
      label: 'Shortlist cutoff',
      value: String(SHORTLIST_CUTOFF),
      delta: 'Blind threshold',
      tone: 'text-[#64748B] dark:text-[#8A8A93]',
    },
  ];

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-[1360px] flex-col px-4 py-6 sm:px-6 lg:px-8">
      {/* Clean Modular Hero Header */}
      <section className="bc-enter flex flex-col justify-between gap-5 pb-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <h1 className="text-[30px] font-medium leading-[1.12] tracking-[-0.025em] text-[#18181B] sm:text-[40px] dark:text-[#F4F4F5]">
            {t.landing.headline}
          </h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-[#64748B] dark:text-[#8A8A93]">
            {t.landing.subhead}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link
            to="/candidate/workspace"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#18181B] px-5 text-[13px] font-medium text-white transition-colors hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 dark:bg-[#F4F4F5] dark:text-[#0A0A0B] dark:hover:bg-white"
          >
            <span>{t.landing.ctaStart}</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>

          <Link
            to="/recruiter/comparison"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-4 text-[13px] font-medium text-[#18181B] transition-colors hover:border-[#D4D4D8] hover:bg-[#F6F6F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 dark:border-[#222226] dark:bg-[#141417] dark:text-[#F4F4F5] dark:hover:border-[#32323A] dark:hover:bg-[#1A1A1F]"
          >
            <span>{t.landing.ctaCompare}</span>
          </Link>
        </div>
      </section>

      {/* Compact Metric Strip (matching bottom-right reference $48,210 / 07 style) */}
      <section
        aria-label="Snapshot metrics"
        className="bc-enter bc-delay-1 grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        {metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#222226] dark:bg-[#141417]"
          >
            <p className="text-xs text-[#64748B] dark:text-[#8A8A93]">{m.label}</p>
            <p className="font-mono-tabular mt-2 text-[28px] font-medium leading-none tracking-[-0.02em] text-[#18181B] dark:text-[#F4F4F5]">
              {m.value}
            </p>
            <p className={`mt-2.5 text-xs font-medium ${m.tone}`}>{m.delta}</p>
          </div>
        ))}
      </section>

      {/* Curve Visual + Blind Ranking Breakdown */}
      <section className="bc-enter bc-delay-1 mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 lg:col-span-8 dark:border-[#222226] dark:bg-[#141417]">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-[#64748B] dark:text-[#8A8A93]">
                Blind evaluation score progression
              </p>
              <p className="font-mono-tabular mt-1 text-[26px] font-medium leading-none text-[#18181B] dark:text-[#F4F4F5]">
                92 <span className="text-sm font-normal text-[#64748B] dark:text-[#8A8A93]">/ 100 peak</span>
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-[#059669] dark:text-[#10B981]">
              +48 vs résumé #1 (BC-102)
            </span>
          </div>
          <CurveChart />
        </div>

        <div className="flex flex-col rounded-xl border border-[#E4E4E7] bg-white p-5 lg:col-span-4 dark:border-[#222226] dark:bg-[#141417]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
              Blind shortlist order
            </h2>
            <span className="font-mono-tabular text-[11px] text-[#64748B] dark:text-[#8A8A93]">
              3 entries
            </span>
          </div>

          <div className="mt-4 space-y-4">
            {ranked.map((c) => {
              const barColor = c.shortlisted
                ? 'bg-[#059669] dark:bg-[#10B981]'
                : c.evidenceStatus === 'cleared'
                ? 'bg-[#0284C7] dark:bg-[#38BDF8]'
                : 'bg-[#E11D48] dark:bg-[#F43F5E]';

              return (
                <div key={c.id}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${barColor}`}
                        aria-hidden="true"
                      />
                      <span className="font-mono-tabular font-medium text-[#18181B] dark:text-[#F4F4F5]">
                        {c.id}
                      </span>
                      <span className="text-[#64748B] dark:text-[#8A8A93]">
                        {c.label}
                      </span>
                    </span>
                    <span className="font-mono-tabular text-[#18181B] dark:text-[#F4F4F5]">
                      {c.rubricScore}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EFEFF1] dark:bg-[#222226]">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${c.rubricScore}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <Link
            to="/recruiter/comparison"
            className="mt-auto inline-flex items-center justify-between border-t border-[#E4E4E7] pt-3.5 text-xs font-medium text-[#18181B] transition-colors hover:text-[#059669] dark:border-[#222226] dark:text-[#F4F4F5] dark:hover:text-[#10B981]"
          >
            <span>Open 3-Candidate Demo</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Structured 3-Card Modular Grid */}
      <section
        aria-label="Platform modules"
        className="bc-enter bc-delay-2 mt-4 grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        <DeckCard
          to="/candidate/workspace"
          Icon={ShieldCheck}
          moduleLabel={center.moduleLabel}
          badgeText={center.tag}
          dotColor="bg-[#059669] dark:bg-[#10B981]"
          title={center.title}
          note={center.collegeNote}
          subtitle={center.subtitle}
          pills={center.pills}
          action={center.action}
        >
          <div className="rounded-lg border border-[#E4E4E7] bg-[#F6F6F7] p-3 dark:border-[#222226] dark:bg-[#111113]">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1" aria-label="5 of 5 tests passed">
                {[0, 1, 2, 3, 4].map((n) => (
                  <span
                    key={n}
                    className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] bg-[#059669] text-white dark:bg-[#10B981] dark:text-[#0A0A0B]"
                  >
                    <Check className="h-2.5 w-2.5" strokeWidth={2.5} aria-hidden="true" />
                  </span>
                ))}
              </div>
              <span className="font-mono-tabular font-medium text-[#059669] dark:text-[#10B981]">
                {center.metaValue}
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E4E4E7] dark:bg-[#222226]">
              <div className="h-full w-[92%] rounded-full bg-[#059669] dark:bg-[#10B981]" />
            </div>
          </div>
        </DeckCard>

        <DeckCard
          to="/reviewer/console"
          Icon={ClipboardCheck}
          moduleLabel={left.moduleLabel}
          badgeText={left.tag}
          dotColor="bg-[#0284C7] dark:bg-[#38BDF8]"
          title={left.title}
          subtitle={left.subtitle}
          pills={left.pills}
          action={left.action}
        >
          <DeltaSlot
            fromLabel={left.fromLabel}
            fromValue={left.fromValue}
            toLabel={left.toLabel}
            toValue={left.toValue}
          />
        </DeckCard>

        <DeckCard
          to="/recruiter/comparison"
          Icon={Lock}
          moduleLabel={right.moduleLabel}
          badgeText={right.tag}
          dotColor="bg-[#D97706] dark:bg-[#F59E0B]"
          title={right.title}
          subtitle={right.subtitle}
          pills={right.pills}
          action={right.action}
        >
          <DeltaSlot
            fromLabel={right.fromLabel}
            fromValue={right.fromValue}
            toLabel={right.toLabel}
            toValue={right.toValue}
          />
        </DeckCard>
      </section>

      {/* Minimal Footer */}
      <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] pt-5 text-xs text-[#64748B] dark:border-[#222226] dark:text-[#8A8A93]">
        <span>Blind, skill-first hiring</span>
        <div className="flex items-center gap-4">
          <Link to="/candidate/task" className="hover:text-[#18181B] dark:hover:text-[#F4F4F5]">
            Task Brief
          </Link>
          <Link to="/candidate/proof-card" className="hover:text-[#18181B] dark:hover:text-[#F4F4F5]">
            Proof Card
          </Link>
          <Link to="/recruiter/reveal" className="hover:text-[#18181B] dark:hover:text-[#F4F4F5]">
            Reveal Gate
          </Link>
        </div>
      </footer>
    </div>
  );
}
