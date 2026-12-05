import { Activity, Moon, RotateCcw, Sliders, Sun } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { RouthTable } from './components/RouthTable';
import { SPlanePlot } from './components/SPlanePlot';
import { SYSTEM_PRESETS, SystemPreset } from './lib/presets';
import {
  buildRouthArray,
  combineClosedLoop,
  computeRootLocus,
  formatPolynomial,
  parsePolynomial,
  solveRoots,
} from './lib/routhMath';

export function App() {
  const [dark, setDark] = useState(false);
  const [mode, setMode] = useState<'transfer-function' | 'characteristic'>('transfer-function');
  const [tfFeedback, setTfFeedback] = useState<'open-loop' | 'closed-loop'>('open-loop');
  const [activePresetId, setActivePresetId] = useState<string>('stable-cubic');

  // Characteristic polynomial mode state
  const [charInput, setCharInput] = useState<string>('s^4 + 2s^3 + 3s^2 + 6s + 2');

  // Transfer function mode state: G(s) = N(s) / D(s)
  const [numInput, setNumInput] = useState<string>('s + 5');
  const [denInput, setDenInput] = useState<string>('s^3 + 6s^2 + 11s + 6');
  const [gainK, setGainK] = useState<number>(2.5);
  const [kMax, setKMax] = useState<number>(12);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const applyPreset = (preset: SystemPreset) => {
    setActivePresetId(preset.id);
    setMode(preset.mode);
    if (preset.mode === 'characteristic' && preset.characteristic) {
      setCharInput(preset.characteristic);
    } else if (preset.mode === 'transfer-function') {
      setTfFeedback(preset.tfFeedback ?? 'open-loop');
      setNumInput(preset.numerator ?? '1');
      setDenInput(preset.denominator ?? 's^3 + 3s^2 + 2s');
      if (preset.denominator) setCharInput(preset.denominator);
      if (preset.defaultK !== undefined) setGainK(preset.defaultK);
      if (preset.kMax !== undefined) setKMax(preset.kMax);
    }
  };

  // Allow entering "N(s) / D(s)" directly into the Characteristic P(s) box by auto-splitting
  const handleCharInputChange = (val: string) => {
    setActivePresetId('');
    if (val.includes('/')) {
      const parts = val.split('/');
      if (parts.length === 2) {
        const cleanNum = parts[0].trim().replace(/^\((.*)\)$/, '$1');
        const cleanDen = parts[1].trim().replace(/^\((.*)\)$/, '$1');
        if (cleanNum && cleanDen) {
          setNumInput(cleanNum);
          setDenInput(cleanDen);
          setMode('transfer-function');
          return;
        }
      }
    }
    setCharInput(val);
  };

  const charParsed = useMemo(() => parsePolynomial(charInput), [charInput]);
  const numParsed = useMemo(() => parsePolynomial(numInput), [numInput]);
  const denParsed = useMemo(() => parsePolynomial(denInput), [denInput]);

  const inputError = useMemo(() => {
    if (mode === 'characteristic') return charParsed.error;
    if (numParsed.error) return `Numerator N(s): ${numParsed.error}`;
    if (denParsed.error) return `Denominator D(s): ${denParsed.error}`;
    return undefined;
  }, [mode, charParsed.error, numParsed.error, denParsed.error]);

  const activeCoeffs = useMemo(() => {
    if (inputError) return null;
    if (mode === 'characteristic') {
      return charParsed.coeffs;
    }
    if (tfFeedback === 'open-loop') {
      return denParsed.coeffs;
    }
    return combineClosedLoop(denParsed.coeffs, numParsed.coeffs, gainK);
  }, [inputError, mode, tfFeedback, charParsed.coeffs, denParsed.coeffs, numParsed.coeffs, gainK]);

  const routhAnalysis = useMemo(
    () => (activeCoeffs ? buildRouthArray(activeCoeffs) : null),
    [activeCoeffs]
  );

  const openLoopZeros = useMemo(() => {
    if (mode !== 'transfer-function' || numParsed.error) return [];
    return solveRoots(numParsed.coeffs);
  }, [mode, numParsed]);

  const rootLocus = useMemo(() => {
    if (mode !== 'transfer-function' || tfFeedback !== 'closed-loop' || numParsed.error || denParsed.error) {
      return null;
    }
    return computeRootLocus(denParsed.coeffs, numParsed.coeffs, 0, kMax);
  }, [mode, tfFeedback, numParsed, denParsed, kMax]);

  const plotMode =
    mode === 'characteristic'
      ? 'characteristic'
      : tfFeedback === 'closed-loop'
        ? 'closed-loop'
        : 'open-loop';

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-[#0F172A] transition-colors dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Routh Studio
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Control Systems Stability Laboratory
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mode Switch */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setMode('transfer-function')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'transfer-function'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Transfer Function G(s)
              </button>
              <button
                type="button"
                onClick={() => setMode('characteristic')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'characteristic'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Characteristic P(s)
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label="Toggle color theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {/* Preset Selector Strip */}
        <section className="mb-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Laboratory Presets
            </span>
            <button
              type="button"
              onClick={() => applyPreset(SYSTEM_PRESETS[0])}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {SYSTEM_PRESETS.map((preset) => {
              const selected =
                activePresetId === preset.id &&
                mode === preset.mode &&
                (mode !== 'transfer-function' || tfFeedback === (preset.tfFeedback ?? 'open-loop'));
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  title={preset.description}
                  className={`flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-all ${
                    selected
                      ? 'border-sky-500 bg-sky-50/70 ring-1 ring-sky-500/40 dark:border-sky-400 dark:bg-sky-950/35'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-slate-700'
                  }`}
                >
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {preset.tag}
                  </span>
                  <span className="mt-1.5 line-clamp-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {preset.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Polynomial / Transfer Function Control Panel */}
        <section className="mb-5 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
          {mode === 'characteristic' ? (
            <div className="flex flex-col gap-3 md:flex-row md:items-end">
              <div className="flex-1">
                <label
                  htmlFor="char-poly-input"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  Characteristic Polynomial P(s) = 0 (or paste N(s) / D(s))
                </label>
                <input
                  id="char-poly-input"
                  type="text"
                  value={charInput}
                  onChange={(e) => handleCharInputChange(e.target.value)}
                  placeholder="e.g. s^4 + 2s^3 + 3s^2 + 6s + 2  or  1, 2, 3, 6, 2"
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                <span className="text-slate-400">Parsed: </span>
                {charParsed.error ? '—' : `[${charParsed.coeffs.join(', ')}]`}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Evaluation Target:
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-950">
                    <button
                      type="button"
                      onClick={() => setTfFeedback('open-loop')}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                        tfFeedback === 'open-loop'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      Open-Loop G(s) · D(s) = 0
                    </button>
                    <button
                      type="button"
                      onClick={() => setTfFeedback('closed-loop')}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                        tfFeedback === 'closed-loop'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      Unity Feedback 1 + K·G(s) = 0
                    </button>
                  </div>
                </div>

                {!numParsed.error && !denParsed.error && (
                  <div className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    G(s) = ({formatPolynomial(numParsed.coeffs)}) / ({formatPolynomial(denParsed.coeffs)})
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className={tfFeedback === 'closed-loop' ? 'lg:col-span-4' : 'lg:col-span-6'}>
                  <label
                    htmlFor="num-input"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Numerator N(s) (descending powers or coefficients)
                  </label>
                  <input
                    id="num-input"
                    type="text"
                    value={numInput}
                    onChange={(e) => {
                      setActivePresetId('');
                      setNumInput(e.target.value);
                    }}
                    placeholder="e.g. s + 5  or  1, 5"
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div className={tfFeedback === 'closed-loop' ? 'lg:col-span-4' : 'lg:col-span-6'}>
                  <label
                    htmlFor="den-input"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Denominator D(s) (characteristic polynomial in open-loop)
                  </label>
                  <input
                    id="den-input"
                    type="text"
                    value={denInput}
                    onChange={(e) => {
                      setActivePresetId('');
                      setDenInput(e.target.value);
                    }}
                    placeholder="e.g. s^3 + 6s^2 + 11s + 6  or  1, 6, 11, 6"
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                {tfFeedback === 'closed-loop' && (
                  <div className="lg:col-span-4">
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="gain-slider"
                        className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                      >
                        <Sliders className="h-3.5 w-3.5" /> Loop Gain K
                      </label>
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <span className="font-semibold text-sky-600 dark:text-sky-400">
                          K = {gainK.toFixed(2)}
                        </span>
                        <label className="flex items-center gap-1 text-slate-400">
                          Max:
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={kMax}
                            onChange={(e) => {
                              const v = Math.max(1, Number(e.target.value) || 10);
                              setKMax(v);
                              if (gainK > v) setGainK(v);
                            }}
                            className="w-14 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-right font-mono text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                          />
                        </label>
                      </div>
                    </div>
                    <input
                      id="gain-slider"
                      type="range"
                      min={0}
                      max={kMax}
                      step={kMax / 200}
                      value={gainK}
                      onChange={(e) => setGainK(Number(e.target.value))}
                      className="mt-2 h-2 w-full cursor-pointer accent-sky-600 dark:accent-sky-400"
                    />
                    {activeCoeffs && (
                      <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        D(s) + K·N(s) = {formatPolynomial(activeCoeffs)} = 0
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {inputError && (
            <p className="mt-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {inputError}
            </p>
          )}
        </section>

        {/* Main Split Laboratory Workspace */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <RouthTable analysis={routhAnalysis} />
          </div>
          <div className="lg:col-span-6">
            <SPlanePlot
              mode={plotMode}
              roots={routhAnalysis?.roots ?? null}
              openLoopZeros={openLoopZeros}
              rootLocus={rootLocus}
              currentK={gainK}
              resetSignal={`${mode}-${tfFeedback}-${activePresetId}`}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
