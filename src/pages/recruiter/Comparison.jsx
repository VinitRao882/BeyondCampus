import ReviewRoundPicker from '../../components/ReviewRoundPicker';
import { CANDIDATES, SHORTLIST_CUTOFF } from '../../services/mockData';
import { TEACHBACK_ENABLED } from '../../services/api';
import { Link } from 'react-router-dom';
import { ArrowRight, Lock } from 'lucide-react';
import { USE_MOCK_API } from '../../services/api';
import { assessmentSource, comparisonStatus, demoShortlistChange } from '../../services/workflowRules';
import { useI18n } from '../../hooks/useI18n';
import { useBeyondCampus } from '../../hooks/useBeyondCampusState';
import EvidenceBadge from '../../components/EvidenceBadge';

export default function Comparison() {
  const { t, l, lang } = useI18n();
  const rc = t.recruiter;
  const workflow = useBeyondCampus();
  const candidates = USE_MOCK_API ? workflow.candidates : [...CANDIDATES, ...workflow.candidates.filter(c => !["BC-101","BC-102","BC-103"].includes(c.id))];
  const cutoff = workflow.shortlistCutoff;

  const change = demoShortlistChange(candidates);
  const tr = (en, hi) => lang === 'hi' ? hi : en;
  const ordered = [...candidates].sort((a, b) => a.blindRank - b.blindRank);

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      <ReviewRoundPicker />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{rc.comparisonTitle}</h1>
          <p className="mt-1 text-xs text-[#464646] dark:text-[#8f8f8f]">{lang === 'hi' ? candidates.length + ' उम्मीदवारों की तुलना' : candidates.length + ' candidates compared · synthetic demo and selected assessment'}</p>
        </div>
        <Link to="/recruiter/reveal" className="lg-pill-dark inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold">
          <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>{rc.openRevealGate}</span>
        </Link>
      </div>

      {change.total === 3 && <section className="lg-card mt-4 rounded-xl p-4">
        <p className="text-xs font-semibold">{tr('Blind Shortlist Simulation — Advisory Comparison Only', 'ब्लाइंड शॉर्टलिस्ट सिमुलेशन — तुलनात्मक विश्लेषण')}</p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div><p className="text-xs">{tr('Résumé shortlist','रिज़्यूमे शॉर्टलिस्ट')}</p><p className="text-xl font-semibold">{change.baseline}/3</p></div>
          <div><p className="text-xs">{tr('Blind shortlist','ब्लाइंड शॉर्टलिस्ट')}</p><p className="text-xl font-semibold">{change.blind}/3</p></div>
          <div><p className="text-xs">{tr('Decisions changed','बदले निर्णय')}</p><p className="text-xl font-semibold">{change.changed}/3</p></div>
          <div><p className="text-xs">{tr('Change in selection','चयन में बदलाव')}</p><p className="text-xs mt-1">+ {change.added.join(', ') || '—'}<br/>− {change.removed.join(', ') || '—'}</p></div>
        </div>
        <p className="mt-3 text-[11px]">{tr('Three fictional candidates for the same role; a simulated benchmark, not a population-level fairness measure.', 'समान भूमिका के तीन काल्पनिक उम्मीदवारों की तुलना; वास्तविक भर्ती निर्णय नहीं।')}</p>
      </section>}
      <section className="bc-enter mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {ordered.map((c) => {
          const candidateCutoff = !USE_MOCK_API && ["BC-101","BC-102","BC-103"].includes(c.id) ? SHORTLIST_CUTOFF : cutoff;
          const isBelowCutoff = c.rubricScore < candidateCutoff;
          const barClass = c.shortlisted ? 'bg-[#eb5e28]' : c.evidenceStatus === 'cleared' ? 'bg-[#6a655e] dark:bg-[#ccc5b9]' : 'bg-[#ccc5b9] dark:bg-[#53514c]';
          const statusKey = comparisonStatus(c, candidateCutoff);

          return (
            <article key={c.id} className="bc-dash-card flex flex-col rounded-xl p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono-tabular text-[11px] text-[#575757] dark:text-[#7a7a7a]">{rc.rankPrefix}{String(c.blindRank).padStart(2, '0')}</span>
                  <h2 className="font-display mt-0.5 text-lg font-semibold text-[#000000] dark:text-[#e4e4e4]">{c.id}</h2>
                  <p className="text-[11px] text-[#575757] dark:text-[#a7a7a7]">{assessmentSource(c, USE_MOCK_API)}</p>
                </div>
                <EvidenceBadge status={statusKey} label={statusKey === 'flagged' ? (lang === 'hi' ? 'समीक्षा आवश्यक' : 'Flagged — review required') : statusKey === 'cleared' ? t.badges.humanCleared : statusKey === 'failed' ? t.badges.failed : c.shortlisted ? t.badges.verifiedTop : undefined} />
              </div>

              <div className="mt-5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display tabular-nums text-[34px] font-semibold leading-none tracking-[-0.02em] text-[#000000] dark:text-[#e4e4e4]">{c.rubricScore}</span>
                  <span className="font-mono-tabular text-xs text-[#575757] dark:text-[#7a7a7a]">/ 100 · {c.testsPassed}/{c.testsTotal} {t.reviewer.testsUnit}</span>
                </div>
                <div className="relative mt-3 h-1.5 w-full rounded-full bg-[#e0dcd4] dark:bg-[#34312e]">
                  <div className={`h-full rounded-full ${barClass}`} style={{ width: `${c.rubricScore}%` }} />
                  <span aria-hidden="true" className="absolute -top-0.5 h-2.5 w-px bg-[#6a655e] dark:bg-[#928c84]" style={{left: candidateCutoff + "%"}} />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#575757] dark:text-[#7a7a7a]">
                  <span>{l(c.defenseRating)}</span>
                  <span className="font-mono-tabular">{isBelowCutoff ? `${c.rubricScore - candidateCutoff} ${rc.vsCutoff}` : `+${c.rubricScore - candidateCutoff} ${rc.vsCutoff}`}</span>
                </div>
              </div>

              <div className="lg-well mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg p-3">
                <div className="min-w-0">
                  <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{rc.resumeShort}</span>
                  <span className="block truncate text-xs font-medium text-[#343434] dark:text-[#a7a7a7]">{l(c.resumeBaseline)}</span>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#696969]" strokeWidth={1.5} aria-hidden="true" />
                <div className="min-w-0 text-right">
                  <span className="block text-[11px] text-[#575757] dark:text-[#7a7a7a]">{rc.blindShort}</span>
                  <span className="block truncate text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">{l(c.blindShortlist)}</span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#e0dcd4] pt-3 font-mono-tabular text-[11px] text-[#6a655e] dark:border-[#34312e] dark:text-[#928c84]">
                <span>{rc.pastesLabel}: {c.telemetry.pasteBursts}</span>
                <span>{rc.maxLabel}: {c.telemetry.maxPasteLength}c</span>
                <span>{rc.tabsLabel}: {c.telemetry.tabSwitches}</span>
              </div>
            </article>
          );
        })}
      </section>

      <section className="bc-enter bc-delay-1 lg-card mt-4 overflow-hidden rounded-xl">
        <div className="border-b border-[#e0dcd4] px-5 py-3.5 dark:border-[#34312e]">
          <h2 className="font-display text-[13px] font-semibold text-[#252422] dark:text-[#fffcf2]">{rc.matrixTitle}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#e0dcd4] bg-[#f5f3f1] font-mono-tabular text-[11px] font-semibold text-[#403d39] dark:border-[#34312e] dark:bg-[#161615] dark:text-[#b6b2ad]">
              <tr>
                <th className="px-5 py-2.5">{rc.colCandidate}</th>
                <th className="px-5 py-2.5">{rc.colEvidence}</th>
                <th className="px-5 py-2.5">{rc.colFlags}</th>
                <th className="px-5 py-2.5">{rc.colStatus}</th>
                <th className="px-5 py-2.5">{rc.colResume}</th>
                <th className="px-5 py-2.5">{rc.colBlind}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e0dcd4] dark:divide-[#34312e]">
              {candidates.map((c) => (
                <tr key={c.id} className="hover:bg-[#f5f3f1]/80 dark:hover:bg-[#252422]">
                  <td className="px-5 py-3 font-medium text-[#000000] dark:text-[#e4e4e4]">
                    {l(c.label)} <span className="font-mono-tabular text-xs text-[#575757] dark:text-[#7a7a7a]">({c.id})</span>
                  </td>
                  <td className="px-5 py-3 text-xs text-[#464646] dark:text-[#8f8f8f]">
                    <span className="font-mono-tabular text-[#000000] dark:text-[#e4e4e4]">{c.testsPassed}/{c.testsTotal}</span> · {l(c.defenseRating)}
                  </td>
                  <td className="font-mono-tabular px-5 py-3 text-xs text-[#464646] dark:text-[#8f8f8f]">{c.telemetry.maxPasteLength > 40 ? `${c.telemetry.maxPasteLength}c` : rc.noneLabel}</td>
                  <td className="px-5 py-3"><EvidenceBadge status={c.evidenceStatus} /></td>
                  <td className="px-5 py-3 text-xs text-[#464646] dark:text-[#8f8f8f]">{l(c.resumeBaseline)}</td>
                  <td className="px-5 py-3 text-xs font-semibold text-[#000000] dark:text-[#e4e4e4]">{l(c.blindShortlist)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {TEACHBACK_ENABLED && <section className="lg-card mt-4 rounded-xl p-4"><h2 className="font-semibold text-sm">{tr('TeachBack · supplementary evidence','TeachBack · पूरक साक्ष्य')}</h2><p className="text-xs opacity-75 mt-1">{tr('Not part of blind ranking or baseline metrics.','ब्लाइंड रैंकिंग या बेसलाइन मेट्रिक्स का हिस्सा नहीं।')}</p><div className="mt-3 grid gap-2 sm:grid-cols-3">{ordered.map(c => <div key={c.id} className="lg-well rounded-lg p-3 text-xs flex justify-between"><span>{c.id}</span><strong>{Number.isFinite(c.reviewerDecision?.teachbackScore) ? c.reviewerDecision.teachbackScore + '/100' : '—'}</strong></div>)}</div></section>}
    </div>
  );
}
