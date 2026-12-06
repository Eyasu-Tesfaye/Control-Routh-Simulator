import { Maximize2, Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Complex, formatComplex, formatNumber, RootLocusResult } from '../lib/routhMath';

interface SPlanePlotProps {
  mode: 'open-loop' | 'closed-loop' | 'characteristic';
  roots: Complex[] | null;
  openLoopZeros?: Complex[];
  rootLocus?: RootLocusResult | null;
  currentK?: number;
  resetSignal?: string;
  fullscreen?: boolean;
  hidePolesTable?: boolean;
  onToggleFullscreen?: () => void;
}

interface ViewportBounds {
  minRe: number;
  maxRe: number;
  minIm: number;
  maxIm: number;
}

const BRANCH_COLORS = ['#2563eb', '#7c3aed', '#0891b2', '#d97706', '#db2777', '#059669'];

export function SPlanePlot({
  mode,
  roots,
  openLoopZeros = [],
  rootLocus,
  currentK,
  resetSignal,
  fullscreen = false,
  hidePolesTable = false,
  onToggleFullscreen,
}: SPlanePlotProps) {
  const [hoveredPole, setHoveredPole] = useState<{ label: string; point: Complex } | null>(null);
  const [customBounds, setCustomBounds] = useState<ViewportBounds | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 560,
    height: 400,
  });

  const svgContainerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startBounds: ViewportBounds;
  } | null>(null);

  useEffect(() => {
    if (!fullscreen) {
      setContainerSize({ width: 560, height: 400 });
      return;
    }
    const el = svgContainerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width >= 160 && rect.height >= 160) {
        setContainerSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fullscreen]);

  const width = fullscreen ? containerSize.width : 560;
  const height = fullscreen ? containerSize.height : 400;
  const pad = 44;
  const plotW = Math.max(120, width - 2 * pad);
  const plotH = Math.max(120, height - 2 * pad);

  const baseBounds: ViewportBounds = useMemo(() => {
    const aspect = plotW / plotH;
    const fitIsotropic = (rawMinRe: number, rawMaxRe: number, rawMaxIm: number): ViewportBounds => {
      const spanRe = Math.max(2, rawMaxRe - rawMinRe);
      const spanIm = Math.max(4, 2 * rawMaxIm);
      if (spanRe / spanIm < aspect) {
        const targetSpanRe = spanIm * aspect;
        const centerRe = 0.5 * (rawMinRe + rawMaxRe);
        return {
          minRe: centerRe - 0.5 * targetSpanRe,
          maxRe: centerRe + 0.5 * targetSpanRe,
          minIm: -0.5 * spanIm,
          maxIm: 0.5 * spanIm,
        };
      }
      const targetHalfIm = (spanRe / aspect) * 0.5;
      return {
        minRe: rawMinRe,
        maxRe: rawMaxRe,
        minIm: -targetHalfIm,
        maxIm: targetHalfIm,
      };
    };

    if (mode === 'closed-loop' && rootLocus) {
      return fitIsotropic(
        rootLocus.bounds.minRe,
        rootLocus.bounds.maxRe,
        Math.max(Math.abs(rootLocus.bounds.minIm), Math.abs(rootLocus.bounds.maxIm))
      );
    }
    let minRe = -4;
    let maxRe = 2;
    let maxIm = 4;
    const points = [...(roots ?? []), ...(mode === 'open-loop' ? openLoopZeros : [])];
    for (const r of points) {
      if (!Number.isFinite(r.re) || !Number.isFinite(r.im)) continue;
      minRe = Math.min(minRe, r.re);
      maxRe = Math.max(maxRe, r.re);
      maxIm = Math.max(maxIm, Math.abs(r.im));
    }
    const spanRe = Math.max(2, maxRe - minRe);
    const padRe = spanRe * 0.22;
    const padIm = Math.max(1, maxIm * 0.25);
    const finalMaxIm = Math.max(3, maxIm + padIm);
    return fitIsotropic(minRe - padRe, Math.max(1.5, maxRe + padRe), finalMaxIm);
  }, [mode, openLoopZeros, plotH, plotW, rootLocus, roots]);

  // Reset pan/zoom when mode or preset changes
  useEffect(() => {
    setCustomBounds(null);
  }, [mode, resetSignal]);

  const bounds = customBounds ?? baseBounds;

  const zoomFactor = useMemo(() => {
    const baseSpan = baseBounds.maxRe - baseBounds.minRe;
    const curSpan = bounds.maxRe - bounds.minRe;
    return curSpan > 0 ? baseSpan / curSpan : 1;
  }, [baseBounds, bounds]);

  const mapX = (re: number) => {
    const ratio = (re - bounds.minRe) / (bounds.maxRe - bounds.minRe);
    return pad + ratio * plotW;
  };

  const mapY = (im: number) => {
    const ratio = (bounds.maxIm - im) / (bounds.maxIm - bounds.minIm);
    return pad + ratio * plotH;
  };

  const applyZoom = (factor: number, anchorSvgX = width / 2, anchorSvgY = height / 2) => {
    setCustomBounds((prev) => {
      const cur = prev ?? baseBounds;
      const spanRe = cur.maxRe - cur.minRe;
      const spanIm = cur.maxIm - cur.minIm;
      const baseSpan = baseBounds.maxRe - baseBounds.minRe;

      const nextSpanRe = Math.min(baseSpan * 12, Math.max(baseSpan / 60, spanRe * factor));
      const actualFactor = nextSpanRe / spanRe;
      const nextSpanIm = spanIm * actualFactor;

      const u = Math.min(1, Math.max(0, (anchorSvgX - pad) / plotW));
      const v = Math.min(1, Math.max(0, (anchorSvgY - pad) / plotH));

      const anchorRe = cur.minRe + u * spanRe;
      const anchorIm = cur.maxIm - v * spanIm;

      return {
        minRe: anchorRe - u * nextSpanRe,
        maxRe: anchorRe + (1 - u) * nextSpanRe,
        maxIm: anchorIm + v * nextSpanIm,
        minIm: anchorIm - (1 - v) * nextSpanIm,
      };
    });
  };

  useEffect(() => {
    const el = svgContainerRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const svg = el.querySelector('svg');
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const svgX = ((e.clientX - rect.left) / rect.width) * width;
      const svgY = ((e.clientY - rect.top) / rect.height) * height;
      const zoomScale = e.deltaY > 0 ? 1.15 : 1 / 1.15;
      applyZoom(zoomScale, svgX, svgY);
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  });

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startBounds: bounds,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dxSvg = ((e.clientX - drag.startX) / rect.width) * width;
    const dySvg = ((e.clientY - drag.startY) / rect.height) * height;

    const spanRe = drag.startBounds.maxRe - drag.startBounds.minRe;
    const spanIm = drag.startBounds.maxIm - drag.startBounds.minIm;

    const dRe = -(dxSvg / plotW) * spanRe;
    const dIm = (dySvg / plotH) * spanIm;

    setCustomBounds({
      minRe: drag.startBounds.minRe + dRe,
      maxRe: drag.startBounds.maxRe + dRe,
      minIm: drag.startBounds.minIm + dIm,
      maxIm: drag.startBounds.maxIm + dIm,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragStateRef.current && dragStateRef.current.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      dragStateRef.current = null;
      setIsDragging(false);
    }
  };

  const originX = mapX(0);
  const originY = mapY(0);

  // Nice grid ticks
  const reTicks = useMemo(() => {
    const span = bounds.maxRe - bounds.minRe;
    if (span <= 0) return [];
    const rawStep = span / 6;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const step = ([1, 2, 5, 10].find((m) => m * mag >= rawStep) ?? 10) * mag;
    const ticks: number[] = [];
    const start = Math.ceil(bounds.minRe / step) * step;
    for (let v = start; v <= bounds.maxRe + step * 1e-6; v += step) {
      if (Math.abs(v) > step * 1e-4) ticks.push(Number(v.toFixed(6)));
    }
    return ticks;
  }, [bounds]);

  const imTicks = useMemo(() => {
    const span = bounds.maxIm - bounds.minIm;
    if (span <= 0) return [];
    const rawStep = span / 6;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const step = ([1, 2, 5, 10].find((m) => m * mag >= rawStep) ?? 10) * mag;
    const ticks: number[] = [];
    const start = Math.ceil(bounds.minIm / step) * step;
    for (let v = start; v <= bounds.maxIm + step * 1e-6; v += step) {
      if (Math.abs(v) > step * 1e-4) ticks.push(Number(v.toFixed(6)));
    }
    return ticks;
  }, [bounds]);

  const activeRoots = roots ?? (mode === 'closed-loop' && rootLocus ? rootLocus.currentPoles : []);
  const displayedZeros =
    mode === 'closed-loop' && rootLocus
      ? rootLocus.openLoopZeros
      : mode === 'open-loop'
        ? openLoopZeros
        : [];

  return (
    <div className={fullscreen ? 'flex h-full min-h-0 flex-col' : 'flex flex-col gap-4'}>
      <div
        className={
          fullscreen
            ? 'flex h-full min-h-0 flex-col overflow-hidden bg-white dark:bg-slate-900/90'
            : 'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900/90'
        }
      >
        {!fullscreen && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {mode === 'closed-loop'
                ? 'Complex s-Plane & Root Locus'
                : mode === 'open-loop'
                  ? 'Open-Loop Pole-Zero Map'
                  : 'Complex s-Plane Pole Map'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {mode === 'closed-loop'
                ? `Closed-loop pole trajectories as K sweeps [0, ${formatNumber(
                    rootLocus?.kValues[rootLocus.kValues.length - 1] ?? 10,
                    1
                  )}] (active K = ${formatNumber(currentK ?? 0, 2)}) · Scroll to zoom, drag to pan`
                : mode === 'open-loop'
                  ? 'Open-loop poles (×) and zeros (○) of G(s) = N(s)/D(s) · Scroll to zoom, drag to pan'
                  : 'Exact numerical roots of P(s) = 0 · Scroll to zoom, drag to pan'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => applyZoom(1 / 1.35)}
                title="Zoom in"
                aria-label="Zoom in"
                className="rounded p-1 text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <span className="px-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {zoomFactor.toFixed(1)}×
              </span>
              <button
                type="button"
                onClick={() => applyZoom(1.35)}
                title="Zoom out"
                aria-label="Zoom out"
                className="rounded p-1 text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              {customBounds && (
                <button
                  type="button"
                  onClick={() => setCustomBounds(null)}
                  title="Reset pan and zoom"
                  aria-label="Reset view"
                  className="ml-0.5 rounded border-l border-slate-200 p-1 pl-1.5 text-slate-600 hover:bg-white hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium">
              <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" /> LHP
              </span>
              <span className="flex items-center gap-1 text-amber-700 dark:text-amber-300">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" /> jω-axis
              </span>
              <span className="flex items-center gap-1 text-rose-700 dark:text-rose-300">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-500" /> RHP
              </span>
            </div>
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                title="Expand to fullscreen simulator"
                aria-label="Expand to fullscreen simulator"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Fullscreen</span>
              </button>
            )}
          </div>
        </div>
        )}

        <div
          ref={svgContainerRef}
          className={
            fullscreen
              ? 'relative flex-1 min-h-0 overflow-hidden bg-slate-50/40 dark:bg-slate-950/40'
              : 'relative bg-slate-50/40 p-2 dark:bg-slate-950/40'
          }
        >
          {fullscreen && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-2.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-lg border border-slate-200/90 bg-white/90 px-2.5 py-1 shadow-xs backdrop-blur-xs dark:border-slate-700/90 dark:bg-slate-900/90"
            >
              <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => applyZoom(1 / 1.35)}
                  title="Zoom in"
                  aria-label="Zoom in"
                  className="rounded p-1 text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <span className="px-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {zoomFactor.toFixed(1)}×
                </span>
                <button
                  type="button"
                  onClick={() => applyZoom(1.35)}
                  title="Zoom out"
                  aria-label="Zoom out"
                  className="rounded p-1 text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                {customBounds && (
                  <button
                    type="button"
                    onClick={() => setCustomBounds(null)}
                    title="Reset pan and zoom"
                    aria-label="Reset view"
                    className="ml-0.5 rounded border-l border-slate-200 p-1 pl-1.5 text-slate-600 hover:bg-white hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <span className="hidden items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 sm:inline-flex">
                <Move className="h-3 w-3" /> Drag to pan
              </span>
              <div className="flex items-center gap-2.5 border-l border-slate-200 pl-2.5 text-[11px] font-medium dark:border-slate-700">
                <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" /> LHP
                </span>
                <span className="flex items-center gap-1 text-amber-700 dark:text-amber-300">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" /> jω-axis
                </span>
                <span className="flex items-center gap-1 text-rose-700 dark:text-rose-300">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-500" /> RHP
                </span>
              </div>
            </div>
          )}
          <svg
            viewBox={`0 0 ${width} ${height}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDoubleClick={() => setCustomBounds(null)}
            className={`${
              fullscreen ? 'block h-full w-full' : 'h-auto w-full'
            } touch-none select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          >
            <defs>
              <clipPath id="splane-plot-area">
                <rect x={pad} y={pad} width={width - 2 * pad} height={height - 2 * pad} />
              </clipPath>
            </defs>

            {/* LHP & RHP subtle region shading */}
            <g clipPath="url(#splane-plot-area)">
              {originX > pad && (
                <rect
                  x={pad}
                  y={pad}
                  width={Math.min(plotW, originX - pad)}
                  height={plotH}
                  className="fill-emerald-500/[0.045] dark:fill-emerald-400/[0.05]"
                />
              )}
              {originX < width - pad && (
                <rect
                  x={Math.max(pad, originX)}
                  y={pad}
                  width={Math.min(plotW, width - pad - Math.max(pad, originX))}
                  height={plotH}
                  className="fill-rose-500/[0.06] dark:fill-rose-400/[0.07]"
                />
              )}

              {/* Grid lines */}
              {reTicks.map((t) => (
                <line
                  key={`gx-${t}`}
                  x1={mapX(t)}
                  y1={pad}
                  x2={mapX(t)}
                  y2={height - pad}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth={1}
                />
              ))}
              {imTicks.map((t) => (
                <line
                  key={`gy-${t}`}
                  x1={pad}
                  y1={mapY(t)}
                  x2={width - pad}
                  y2={mapY(t)}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth={1}
                />
              ))}

              {/* Principal axes */}
              <line
                x1={pad}
                y1={originY}
                x2={width - pad}
                y2={originY}
                className="stroke-slate-400 dark:stroke-slate-600"
                strokeWidth={1.25}
              />
              <line
                x1={originX}
                y1={pad}
                x2={originX}
                y2={height - pad}
                className="stroke-slate-500 dark:stroke-slate-500"
                strokeDasharray="4 3"
                strokeWidth={1.5}
              />

              {/* Root Locus Asymptotes & Real-axis segments */}
              {mode === 'closed-loop' && rootLocus && (
                <>
                  {rootLocus.realAxisSegments.map(([left, right], i) => (
                    <line
                      key={`real-seg-${i}`}
                      x1={left === Number.NEGATIVE_INFINITY ? pad : mapX(left)}
                      y1={originY}
                      x2={right === Number.POSITIVE_INFINITY ? width - pad : mapX(right)}
                      y2={originY}
                      stroke="#3b82f6"
                      strokeOpacity={0.35}
                      strokeWidth={4}
                    />
                  ))}

                  {rootLocus.asymptoteCentroid !== null &&
                    rootLocus.asymptoteAnglesDeg.map((deg, idx) => {
                      const rad = (deg * Math.PI) / 180;
                      const cx = rootLocus.asymptoteCentroid!;
                      const len = Math.max(bounds.maxRe - bounds.minRe, bounds.maxIm - bounds.minIm) * 2;
                      const tx = cx + len * Math.cos(rad);
                      const ty = len * Math.sin(rad);
                      return (
                        <line
                          key={`asym-${idx}`}
                          x1={mapX(cx)}
                          y1={originY}
                          x2={mapX(tx)}
                          y2={mapY(ty)}
                          className="stroke-slate-400/60 dark:stroke-slate-500/50"
                          strokeDasharray="5 5"
                          strokeWidth={1}
                        />
                      );
                    })}

                  {/* Root Locus Branches */}
                  {rootLocus.branches.map((branch, bIdx) => {
                    const d = branch
                      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.re).toFixed(2)} ${mapY(pt.im).toFixed(2)}`)
                      .join(' ');
                    return (
                      <path
                        key={`branch-${bIdx}`}
                        d={d}
                        fill="none"
                        stroke={BRANCH_COLORS[bIdx % BRANCH_COLORS.length]}
                        strokeWidth={2}
                        strokeOpacity={0.78}
                      />
                    );
                  })}

                  {/* Open-loop Poles (muted X) */}
                  {rootLocus.openLoopPoles.map((p, i) => {
                    const x = mapX(p.re);
                    const y = mapY(p.im);
                    return (
                      <g
                        key={`ol-pole-${i}`}
                        onMouseEnter={() => setHoveredPole({ label: 'Open-loop Pole (K=0)', point: p })}
                        onMouseLeave={() => setHoveredPole(null)}
                        className="cursor-pointer opacity-60"
                      >
                        <line x1={x - 4.5} y1={y - 4.5} x2={x + 4.5} y2={y + 4.5} stroke="#64748b" strokeWidth={1.75} />
                        <line x1={x + 4.5} y1={y - 4.5} x2={x - 4.5} y2={y + 4.5} stroke="#64748b" strokeWidth={1.75} />
                      </g>
                    );
                  })}

                  {/* Critical jω-axis crossings */}
                  {rootLocus.criticalGains.map((cg, i) => {
                    const pts = cg.omega > 1e-4 ? [cg.omega, -cg.omega] : [0];
                    return pts.map((omegaVal, j) => {
                      const cx = mapX(0);
                      const cy = mapY(omegaVal);
                      return (
                        <polygon
                          key={`crit-${i}-${j}`}
                          points={`${cx},${cy - 5} ${cx + 5},${cy} ${cx},${cy + 5} ${cx - 5},${cy}`}
                          fill="#f59e0b"
                          fillOpacity={0.85}
                          stroke="#ffffff"
                          strokeWidth={1}
                          onMouseEnter={() =>
                            setHoveredPole({
                              label: `jω Crossing (K ≈ ${formatNumber(cg.k, 3)})`,
                              point: { re: 0, im: omegaVal },
                            })
                          }
                          onMouseLeave={() => setHoveredPole(null)}
                          className="cursor-pointer"
                        />
                      );
                    });
                  })}
                </>
              )}

              {/* Open-loop Zeros (circles) */}
              {displayedZeros.map((z, i) => (
                <circle
                  key={`ol-zero-${i}`}
                  cx={mapX(z.re)}
                  cy={mapY(z.im)}
                  r={5}
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  onMouseEnter={() => setHoveredPole({ label: 'Open-loop Zero', point: z })}
                  onMouseLeave={() => setHoveredPole(null)}
                  className="cursor-pointer"
                />
              ))}

              {/* Active Closed-Loop / Open-Loop / Characteristic Poles */}
              {activeRoots.map((r, i) => {
                const x = mapX(r.re);
                const y = mapY(r.im);
                const color = r.re > 1e-5 ? '#e11d48' : r.re < -1e-5 ? '#10b981' : '#f59e0b';
                return (
                  <g
                    key={`active-pole-${i}`}
                    onMouseEnter={() =>
                      setHoveredPole({
                        label:
                          mode === 'closed-loop'
                            ? `Closed-loop Pole (K=${formatNumber(currentK ?? 0, 2)})`
                            : mode === 'open-loop'
                              ? 'Open-loop Pole'
                              : 'Pole',
                        point: r,
                      })
                    }
                    onMouseLeave={() => setHoveredPole(null)}
                    className="cursor-pointer"
                  >
                    <circle cx={x} cy={y} r={9} fill={color} fillOpacity={0.14} />
                    <line x1={x - 5} y1={y - 5} x2={x + 5} y2={y + 5} stroke={color} strokeWidth={2.4} />
                    <line x1={x + 5} y1={y - 5} x2={x - 5} y2={y + 5} stroke={color} strokeWidth={2.4} />
                  </g>
                );
              })}
            </g>

            {/* Plot Border */}
            <rect
              x={pad}
              y={pad}
              width={width - 2 * pad}
              height={height - 2 * pad}
              fill="none"
              className="stroke-slate-300 dark:stroke-slate-700"
              strokeWidth={1}
            />

            {/* Tick Labels */}
            {reTicks.map((t) => (
              <text
                key={`tx-${t}`}
                x={mapX(t)}
                y={height - pad + 16}
                textAnchor="middle"
                className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400"
              >
                {formatNumber(t, 2)}
              </text>
            ))}
            {imTicks.map((t) => (
              <text
                key={`ty-${t}`}
                x={pad - 8}
                y={mapY(t) + 3}
                textAnchor="end"
                className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400"
              >
                {formatNumber(t, 2)}j
              </text>
            ))}

            {/* Axis Titles */}
            <text
              x={width - pad}
              y={pad - 12}
              textAnchor="end"
              className="fill-rose-600 font-mono text-[10px] font-semibold dark:fill-rose-400"
            >
              RHP (Unstable)
            </text>
            <text
              x={pad}
              y={pad - 12}
              textAnchor="start"
              className="fill-emerald-600 font-mono text-[10px] font-semibold dark:fill-emerald-400"
            >
              LHP (Stable)
            </text>
            <text
              x={width / 2}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-500 font-mono text-[11px] dark:fill-slate-400"
            >
              Real Axis (σ)
            </text>
            <text
              x={14}
              y={height / 2}
              textAnchor="middle"
              transform={`rotate(-90 14 ${height / 2})`}
              className="fill-slate-500 font-mono text-[11px] dark:fill-slate-400"
            >
              Imaginary Axis (jω)
            </text>
          </svg>

          {hoveredPole && (
            <div className="pointer-events-none absolute top-4 right-4 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95">
              <div className="font-semibold text-slate-800 dark:text-slate-100">{hoveredPole.label}</div>
              <div className="mt-0.5 font-mono text-slate-600 dark:text-slate-300">
                s = {formatComplex(hoveredPole.point, 4)}
              </div>
              {Math.hypot(hoveredPole.point.re, hoveredPole.point.im) > 1e-6 && (
                <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  ωₙ = {formatNumber(Math.hypot(hoveredPole.point.re, hoveredPole.point.im), 3)} rad/s, ζ ={' '}
                  {formatNumber(
                    -hoveredPole.point.re / Math.hypot(hoveredPole.point.re, hoveredPole.point.im),
                    3
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Root Locus Critical Gains Summary */}
        {mode === 'closed-loop' && rootLocus && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/50">
            <div className="font-mono text-slate-600 dark:text-slate-300">
              {rootLocus.asymptoteCentroid !== null ? (
                <>
                  Asymptotes: σₐ = <strong>{formatNumber(rootLocus.asymptoteCentroid, 3)}</strong> at{' '}
                  {rootLocus.asymptoteAnglesDeg.map((a) => `${formatNumber(a, 1)}°`).join(', ')}
                </>
              ) : (
                'No finite-to-infinite asymptotes (n ≤ m)'
              )}
            </div>
            <div className="font-mono text-slate-600 dark:text-slate-300">
              {rootLocus.criticalGains.length > 0 ? (
                <>
                  jω crossings:{' '}
                  {rootLocus.criticalGains
                    .map((c) => `K ≈ ${formatNumber(c.k, 2)} (ω = ${formatNumber(c.omega, 2)})`)
                    .join(' · ')}
                </>
              ) : (
                'No jω-axis crossing in [0, K_max]'
              )}
            </div>
          </div>
        )}
      </div>

      {!hidePolesTable && <PolesTable activeRoots={activeRoots} hasError={roots === null} />}
    </div>
  );
}

interface PolesTableProps {
  activeRoots: Complex[];
  hasError?: boolean;
}

export function PolesTable({ activeRoots, hasError = false }: PolesTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
      <div className="border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Computed Poles &amp; Modal Parameters
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left font-mono text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
              <th className="px-4 py-2 font-medium">#</th>
              <th className="px-4 py-2 font-medium">Root (s)</th>
              <th className="px-4 py-2 font-medium">Half-Plane</th>
              <th className="px-4 py-2 font-medium">ωₙ (rad/s)</th>
              <th className="px-4 py-2 font-medium">Damping (ζ)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {activeRoots.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-4 text-center font-sans text-xs text-slate-500 dark:text-slate-400">
                  {hasError
                    ? 'Fix polynomial input errors to compute s-plane poles.'
                    : 'No finite poles (constant degree-0 polynomial).'}
                </td>
              </tr>
            ) : (
              activeRoots.map((r, i) => {
                const wn = Math.hypot(r.re, r.im);
                const zeta = wn > 1e-6 ? -r.re / wn : 0;
                const region =
                  r.re > 1e-5
                    ? { label: 'RHP', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' }
                    : r.re < -1e-5
                      ? { label: 'LHP', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' }
                      : { label: 'jω-axis', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' };
                return (
                  <tr key={i} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2 text-slate-400">p{i + 1}</td>
                    <td className="px-4 py-2 font-medium text-slate-900 dark:text-slate-100">{formatComplex(r, 4)}</td>
                    <td className="px-4 py-2">
                      <span className={`inline-block rounded px-1.5 py-0.5 font-sans text-[11px] font-medium ${region.cls}`}>
                        {region.label}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-slate-600 dark:text-slate-300">{formatNumber(wn, 3)}</td>
                    <td className="px-4 py-2 text-slate-600 dark:text-slate-300">
                      {wn > 1e-6 ? formatNumber(zeta, 3) : '—'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
