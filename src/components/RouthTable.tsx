import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { formatComplex, formatNumber, formatPolynomial, RouthAnalysis } from '../lib/routhMath';

interface RouthTableProps {
  analysis: RouthAnalysis | null;
}

export function RouthTable({ analysis }: RouthTableProps) {
  if (!analysis) {
    return (
      <div className="rounded-xl border border-rose-300/60 bg-rose-50/70 p-6 text-sm text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-200">
        <div className="flex items-center gap-2 font-semibold">
          <XCircle className="h-4 w-4 shrink-0" />
          Unable to Construct Routh-Hurwitz Array
        </div>
        <p className="mt-1.5 text-xs text-rose-700 dark:text-rose-300">
          Fix the polynomial syntax error above to compute the Routh array, special-case reductions, and stability verdict.
        </p>
      </div>
    );
  }

  const verdictStyles = {
    stable: {
      border: 'border-emerald-500/30 dark:border-emerald-400/30',
      bg: 'bg-emerald-50/80 dark:bg-emerald-950/30',
      badge: 'bg-emerald-600 text-white dark:bg-emerald-500',
      text: 'text-emerald-900 dark:text-emerald-200',
      label: 'ASYMPTOTICALLY STABLE',
      Icon: CheckCircle2,
    },
    marginal: {
      border: 'border-amber-500/30 dark:border-amber-400/30',
      bg: 'bg-amber-50/80 dark:bg-amber-950/30',
      badge: 'bg-amber-600 text-white dark:bg-amber-500',
      text: 'text-amber-900 dark:text-amber-200',
      label: 'MARGINALLY STABLE',
      Icon: AlertTriangle,
    },
    unstable: {
      border: 'border-rose-500/30 dark:border-rose-400/30',
      bg: 'bg-rose-50/80 dark:bg-rose-950/30',
      badge: 'bg-rose-600 text-white dark:bg-rose-500',
      text: 'text-rose-900 dark:text-rose-200',
      label: 'UNSTABLE',
      Icon: XCircle,
    },
  }[analysis.verdict];

  const VerdictIcon = verdictStyles.Icon;

  return (
    <div className="flex flex-col gap-4">
      {/* Verdict Banner */}
      <motion.div
        key={`${analysis.verdict}-${analysis.signChanges}-${analysis.degree}`}
        initial={{ opacity: 0.7, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className={`rounded-xl border p-4 ${verdictStyles.border} ${verdictStyles.bg}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold tracking-wide ${verdictStyles.badge}`}
            >
              <VerdictIcon className="h-3.5 w-3.5" />
              {verdictStyles.label}
            </span>
            <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
              P(s) = {formatPolynomial(analysis.coefficients)} = 0
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono text-xs">
            <span className="text-slate-600 dark:text-slate-300">
              Sign changes: <strong className="text-slate-900 dark:text-white">{analysis.signChanges}</strong>
            </span>
            <span className="text-slate-400">|</span>
            <span className="text-emerald-700 dark:text-emerald-300">LHP: {analysis.lhpCount}</span>
            <span className="text-amber-700 dark:text-amber-300">jω: {analysis.jOmegaCount}</span>
            <span className="text-rose-700 dark:text-rose-300">RHP: {analysis.rhpCount}</span>
          </div>
        </div>
        <p className={`mt-2 text-sm leading-relaxed ${verdictStyles.text}`}>{analysis.verdictReason}</p>
        {(analysis.normalizedSign || analysis.normalizedScale) && (
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <Info className="h-3.5 w-3.5 shrink-0" />
            Normalized characteristic equation by dividing by leading coefficient (
            <code className="font-mono">{formatNumber(analysis.scaleFactor, 4)}</code>) to obtain canonical positive monic form.
          </p>
        )}
      </motion.div>

      {/* Routh Array Matrix */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Routh-Hurwitz Array</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              First column signs determine RHP pole count via Hurwitz determinant minors
            </p>
          </div>
          <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Order n = {analysis.degree}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left font-mono text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                <th className="w-20 px-4 py-2.5 font-medium">Row</th>
                <th className="w-16 px-3 py-2.5 font-medium">Sign</th>
                {analysis.rows[0]?.cells.map((_, colIdx) => (
                  <th key={colIdx} className="px-4 py-2.5 font-medium">
                    {colIdx === 0 ? 'Col 1 (Pivot)' : `Col ${colIdx + 1}`}
                  </th>
                ))}
                <th className="px-4 py-2.5 text-right font-medium">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {analysis.rows.map((row, rIdx) => {
                const prevRow = rIdx > 0 ? analysis.rows[rIdx - 1] : null;
                const signChanged =
                  prevRow &&
                  prevRow.signInFirstCol !== 0 &&
                  row.signInFirstCol !== 0 &&
                  prevRow.signInFirstCol !== row.signInFirstCol;

                return (
                  <tr
                    key={`${row.power}-${rIdx}`}
                    className={`transition-colors ${
                      row.isAuxReplacement
                        ? 'bg-indigo-50/60 dark:bg-indigo-950/25'
                        : row.hasEpsilonSubstitution
                          ? 'bg-amber-50/60 dark:bg-amber-950/20'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-200">
                      s<sup>{row.power}</sup>
                    </td>
                    <td className="px-3 py-2.5">
                      {row.signInFirstCol === 1 && (
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded text-xs font-bold ${
                            signChanged
                              ? 'bg-rose-600 text-white ring-2 ring-rose-300 dark:ring-rose-500/40'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          }`}
                        >
                          +
                        </span>
                      )}
                      {row.signInFirstCol === -1 && (
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded text-xs font-bold ${
                            signChanged
                              ? 'bg-rose-600 text-white ring-2 ring-rose-300 dark:ring-rose-500/40'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          }`}
                        >
                          −
                        </span>
                      )}
                      {row.signInFirstCol === 0 && (
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-slate-100 text-xs font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          0
                        </span>
                      )}
                    </td>
                    {row.cells.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-4 py-2.5 ${
                          cIdx === 0
                            ? 'font-semibold text-slate-900 dark:text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <span
                          className={
                            cell.isEpsilon
                              ? 'rounded bg-amber-200/80 px-1.5 py-0.5 text-amber-950 dark:bg-amber-500/20 dark:text-amber-200'
                              : cell.isAsymptoticEps
                                ? 'rounded bg-rose-100/80 px-1.5 py-0.5 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200'
                                : ''
                          }
                        >
                          {cell.display}
                        </span>
                      </td>
                    ))}
                    <td className="px-4 py-2.5 text-right text-xs">
                      {row.hasEpsilonSubstitution && (
                        <span className="inline-block rounded bg-amber-100 px-2 py-0.5 font-sans font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                          0 → ε (Case 1)
                        </span>
                      )}
                      {row.isAuxReplacement && (
                        <span className="inline-block rounded bg-indigo-100 px-2 py-0.5 font-sans font-medium text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200">
                          dA/ds (Case 2)
                        </span>
                      )}
                      {signChanged && (
                        <span className="ml-1.5 inline-block rounded bg-rose-100 px-2 py-0.5 font-sans font-medium text-rose-700 dark:bg-rose-900/40 dark:text-rose-200">
                          Sign flip
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Special Case Step-by-Step Breakdown */}
      {analysis.specialCases.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Special Case Resolution Log
          </h3>
          <div className="mt-3 flex flex-col gap-3">
            {analysis.specialCases.map((sc, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-sm dark:border-slate-800 dark:bg-slate-950/60"
              >
                {sc.type === 'epsilon' ? (
                  <div>
                    <div className="font-semibold text-amber-800 dark:text-amber-300">
                      Case 1 — Zero in First Column at row s<sup>{sc.power}</sup>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      The pivot element vanished while subsequent columns remained non-zero. Replaced{' '}
                      <code className="rounded bg-slate-200/70 px-1 dark:bg-slate-800">0</code> with{' '}
                      <code className="rounded bg-slate-200/70 px-1 dark:bg-slate-800">ε</code> and evaluated both{' '}
                      <code className="font-mono">ε → 0⁺</code> ({sc.epsSignChangesPos} sign changes) and{' '}
                      <code className="font-mono">ε → 0⁻</code> ({sc.epsSignChangesNeg} sign changes) —{' '}
                      <span className="font-medium">
                        {sc.epsSignInvariant ? 'sign-change count is invariant.' : 'limit directions differ (review boundary poles).'}
                      </span>
                    </p>
                  </div>
                ) : (
                  <div>
                    <div className="font-semibold text-indigo-800 dark:text-indigo-300">
                      Case 2 — All-Zero Row at row s<sup>{sc.power}</sup> (Symmetric Roots)
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      Constructed Auxiliary Polynomial from row s<sup>{sc.auxDegree}</sup>:{' '}
                      <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono dark:bg-slate-800">
                        A(s) = {sc.auxPolynomial}
                      </code>
                      . Replaced row s<sup>{sc.power}</sup> with derivative{' '}
                      <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono dark:bg-slate-800">
                        dA/ds = {sc.derivPolynomial}
                      </code>
                      .
                    </p>
                    {sc.auxRoots && sc.auxRoots.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Symmetric roots of A(s)=0:</span>
                        {sc.auxRoots.map((r, rIdx) => (
                          <span
                            key={rIdx}
                            className="rounded bg-indigo-100 px-1.5 py-0.5 font-mono text-indigo-900 dark:bg-indigo-900/50 dark:text-indigo-200"
                          >
                            {formatComplex(r, 3)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
