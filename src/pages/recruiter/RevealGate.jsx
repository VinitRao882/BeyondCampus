import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Unlock, ArrowLeft } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
import { fetchCandidates } from '../../services/api';

export default function RevealGate() {
  const { t } = useI18n();
  const [candidates, setCandidates] = useState([]);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    fetchCandidates().then(setCandidates);
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link
        to="/recruiter/comparison"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Comparison</span>
      </Link>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
              {revealed ? (
                <Unlock className="h-6 w-6 text-[#059669]" />
              ) : (
                <Lock className="h-6 w-6 text-slate-700" />
              )}
              <span>Reveal Gate</span>
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Lock blind scores before revealing real names and colleges.{' '}
              {t.stub.stubDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRevealed((prev) => !prev)}
            className="rounded-xl bg-[#065f46] px-4 py-2 text-sm font-semibold text-white hover:bg-[#059669]"
          >
            {revealed ? 'Hide Identities' : 'Lock Scores & Reveal'}
          </button>
        </div>

        <div className="mt-6 space-y-3">
          {candidates.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm"
            >
              <div>
                <p className="font-bold text-slate-900">
                  {c.id}{' '}
                  {revealed ? `— ${c.identity.realName}` : '— [Identity Locked]'}
                </p>
                <p className="text-xs text-slate-600">
                  {revealed
                    ? `${c.identity.college} (${c.identity.collegeTier})`
                    : 'College hidden until Reveal Gate confirmation'}
                </p>
              </div>
              <span className="font-semibold text-[#065f46]">
                {c.blindShortlist}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
