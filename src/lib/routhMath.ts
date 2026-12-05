export interface Complex {
  re: number;
  im: number;
}

export interface RouthCell {
  value: number;
  display: string;
  isEpsilon?: boolean;
  isAsymptoticEps?: boolean;
  sign: 1 | -1 | 0;
}

export interface RouthSpecialCase {
  type: 'epsilon' | 'auxiliary';
  rowIndex: number;
  power: number;
  auxDegree?: number;
  auxPolynomial?: string;
  derivPolynomial?: string;
  auxRoots?: Complex[];
  epsSignChangesPos?: number;
  epsSignChangesNeg?: number;
  epsSignInvariant?: boolean;
}

export interface RouthRow {
  power: number;
  label: string;
  cells: RouthCell[];
  signInFirstCol: 1 | -1 | 0;
  isAuxReplacement?: boolean;
  hasEpsilonSubstitution?: boolean;
}

export type StabilityVerdict = 'stable' | 'marginal' | 'unstable';

export interface RouthAnalysis {
  coefficients: number[];
  degree: number;
  normalizedSign: boolean;
  normalizedScale: boolean;
  scaleFactor: number;
  originZeroCount: number;
  rows: RouthRow[];
  specialCases: RouthSpecialCase[];
  signChanges: number;
  epsSignChangesPos?: number;
  epsSignChangesNeg?: number;
  epsSignInvariant?: boolean;
  rhpCount: number;
  jOmegaCount: number;
  lhpCount: number;
  verdict: StabilityVerdict;
  verdictReason: string;
  roots: Complex[];
}

export interface RootLocusResult {
  openLoopPoles: Complex[];
  openLoopZeros: Complex[];
  currentPoles: Complex[];
  branches: Complex[][];
  kValues: number[];
  asymptoteCentroid: number | null;
  asymptoteAnglesDeg: number[];
  realAxisSegments: Array<[number, number]>;
  criticalGains: Array<{ k: number; omega: number }>;
  bounds: { minRe: number; maxRe: number; minIm: number; maxIm: number };
}

// Complex arithmetic helpers
function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

function cMul(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}

function cDiv(a: Complex, b: Complex): Complex {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) return { re: 0, im: 0 };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

function cAbs(a: Complex): number {
  return Math.hypot(a.re, a.im);
}

export function trimLeadingZeros(coeffs: number[]): number[] {
  const maxAbs = coeffs.reduce((m, c) => Math.max(m, Math.abs(c)), 0);
  if (maxAbs === 0) return [0];
  const thresh = Math.max(1e-30, maxAbs * 1e-13);
  const idx = coeffs.findIndex((c) => Math.abs(c) > thresh);
  if (idx === -1) return [0];
  return coeffs.slice(idx);
}

export function combineClosedLoop(den: number[], num: number[], k: number): number[] {
  const len = Math.max(den.length, num.length);
  const out = new Array<number>(len).fill(0);
  for (let i = 0; i < den.length; i++) {
    out[len - den.length + i] += den[i];
  }
  for (let i = 0; i < num.length; i++) {
    out[len - num.length + i] += k * num[i];
  }
  return trimLeadingZeros(out);
}

export function formatNumber(n: number, decimals = 3): string {
  if (!Number.isFinite(n)) return n > 0 ? '+∞' : '-∞';
  if (Math.abs(n) < 1e-9) return '0';
  if (Math.abs(n) >= 1e5 || (Math.abs(n) > 0 && Math.abs(n) < 1e-3)) {
    return n.toExponential(2);
  }
  const rounded = Number(n.toFixed(decimals));
  if (Object.is(rounded, -0)) return '0';
  if (Math.abs(rounded - Math.round(rounded)) < 1e-6) {
    return String(Math.round(rounded));
  }
  return String(rounded);
}

export function formatComplex(c: Complex, decimals = 3): string {
  const re = Math.abs(c.re) < 1e-6 ? 0 : c.re;
  const im = Math.abs(c.im) < 1e-6 ? 0 : c.im;
  if (im === 0) return formatNumber(re, decimals);
  const absIm = formatNumber(Math.abs(im), decimals);
  const imPart = absIm === '1' ? 'j' : `${absIm}j`;
  if (re === 0) return im > 0 ? imPart : `-${imPart}`;
  return `${formatNumber(re, decimals)} ${im > 0 ? '+' : '-'} ${imPart}`;
}

export function formatPolynomial(coeffs: number[], variable = 's'): string {
  const clean = trimLeadingZeros(coeffs);
  const deg = clean.length - 1;
  if (deg === 0) return formatNumber(clean[0]);

  const parts: string[] = [];
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (Math.abs(c) < 1e-9) continue;
    const p = deg - i;
    const absC = Math.abs(c);
    const sign = c < 0 ? '-' : '+';

    let coefStr = '';
    if (p === 0 || Math.abs(absC - 1) > 1e-6) {
      coefStr = formatNumber(absC);
    }

    let varStr = '';
    if (p === 1) varStr = variable;
    else if (p > 1) varStr = `${variable}^${p}`;

    const term = `${coefStr}${varStr}`;
    if (parts.length === 0) {
      parts.push(c < 0 ? `-${term}` : term);
    } else {
      parts.push(`${sign} ${term}`);
    }
  }
  return parts.length > 0 ? parts.join(' ') : '0';
}

export function parsePolynomial(input: string): { coeffs: number[]; error?: string } {
  const trimmed = input.trim();
  if (!trimmed) {
    return { coeffs: [], error: 'Enter polynomial coefficients or an expression in s.' };
  }

  // Expression mode when variable 's' is present (note: avoid matching 'e' in scientific notation)
  if (/[sS]/.test(trimmed)) {
    const normalized = trimmed.replace(/\s+/g, '').replace(/\*/g, '');
    // Split on '+' or '-' except immediately following 'e' or 'E' (scientific notation exponents)
    const termRegex = /([+-]?(?:[^+-]|(?<=[eE])[+-])+)/g;
    const matches = normalized.match(termRegex);
    if (!matches || matches.join('') !== normalized) {
      return { coeffs: [], error: 'Could not parse polynomial expression.' };
    }

    const powerMap = new Map<number, number>();
    let maxPower = 0;

    for (const term of matches) {
      const m = term.match(
        /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[+-])?([sS](?:\^(\d+))?)?$/
      );
      if (!m || (!m[1] && !m[2])) {
        return { coeffs: [], error: `Invalid term "${term}". Use terms like 2s^3, 1e-2s^2, -s, or 5.` };
      }
      const [, rawCoef, sPart, rawPow] = m;
      let coef: number;
      if (!rawCoef || rawCoef === '+') coef = 1;
      else if (rawCoef === '-') coef = -1;
      else coef = Number(rawCoef);

      if (!Number.isFinite(coef)) {
        return { coeffs: [], error: `Invalid coefficient in "${term}".` };
      }

      const power = sPart ? (rawPow ? Number(rawPow) : 1) : 0;
      if (!Number.isInteger(power) || power < 0 || power > 12) {
        return { coeffs: [], error: `Power in "${term}" must be an integer between 0 and 12.` };
      }

      maxPower = Math.max(maxPower, power);
      powerMap.set(power, (powerMap.get(power) ?? 0) + coef);
    }

    const coeffs = new Array<number>(maxPower + 1).fill(0);
    for (const [p, c] of powerMap.entries()) {
      coeffs[maxPower - p] = c;
    }
    const clean = trimLeadingZeros(coeffs);
    if (clean.length === 1 && clean[0] === 0) {
      return { coeffs: [], error: 'Polynomial cannot be identically zero.' };
    }
    return { coeffs: clean };
  }

  // Coefficient list mode: e.g. "1, 2, 3, 6, 2" or "1 2 3 6 2"
  const tokens = trimmed
    .replace(/[\[\]]/g, '')
    .split(/[\s,]+/)
    .filter(Boolean);

  if (tokens.length === 0) {
    return { coeffs: [], error: 'Enter at least one coefficient.' };
  }

  const nums = tokens.map(Number);
  if (nums.some((n) => !Number.isFinite(n))) {
    return { coeffs: [], error: 'All coefficients must be valid finite numbers.' };
  }
  if (nums.length > 13) {
    return { coeffs: [], error: 'Maximum supported polynomial degree is 12.' };
  }

  const clean = trimLeadingZeros(nums);
  if (clean.length === 1 && clean[0] === 0) {
    return { coeffs: [], error: 'Polynomial cannot be identically zero.' };
  }
  return { coeffs: clean };
}

function polyDerivative(p: number[]): number[] {
  const n = p.length - 1;
  if (n <= 0) return [0];
  const d: number[] = [];
  for (let i = 0; i < n; i++) {
    d.push(p[i] * (n - i));
  }
  return trimLeadingZeros(d);
}

function polyRemainder(a: number[], b: number[]): number[] {
  let rem = [...a];
  const leadB = b[0];
  const degB = b.length - 1;
  const maxAbsA = Math.max(1, ...a.map(Math.abs));

  while (rem.length - 1 >= degB && !(rem.length === 1 && Math.abs(rem[0]) < 1e-9 * maxAbsA)) {
    const shift = rem.length - 1 - degB;
    const factor = rem[0] / leadB;
    for (let i = 0; i <= degB; i++) {
      rem[i] -= factor * b[i];
    }
    rem.shift();
    if (rem.length === 0) return [0];
    while (rem.length > 1 && Math.abs(rem[0]) < 1e-6 * maxAbsA) {
      rem.shift();
    }
    if (shift === 0) break;
  }
  return trimLeadingZeros(rem);
}

function polyGcd(rawA: number[], rawB: number[]): number[] {
  let a = trimLeadingZeros(rawA);
  let b = trimLeadingZeros(rawB);
  const norm = (p: number[]) => {
    const l = p[0];
    return Math.abs(l) > 1e-12 ? p.map((v) => v / l) : [0];
  };
  a = norm(a);
  b = norm(b);

  for (let step = 0; step < 30; step++) {
    if (b.length === 1 && Math.abs(b[0]) < 1e-6) break;
    const r = polyRemainder(a, b);
    if (r.length === 1 && Math.abs(r[0]) < 1e-6) {
      return norm(b);
    }
    a = b;
    b = norm(r);
  }
  return norm(a);
}

/**
 * Computes all complex roots of a real-coefficient polynomial using
 * exact formulas for degrees 1-2 and Aberth-Ehrlich iteration for degree >= 3.
 */
export function solveRoots(rawCoeffs: number[], warmStart?: Complex[]): Complex[] {
  const coeffs = trimLeadingZeros(rawCoeffs);
  if (coeffs.length <= 1) return [];

  const maxAbs = Math.max(1, ...coeffs.map(Math.abs));
  // Extract s = 0 roots first
  let zeroCount = 0;
  let end = coeffs.length - 1;
  while (end > 0 && Math.abs(coeffs[end]) < 1e-12 * maxAbs) {
    zeroCount++;
    end--;
  }

  const core = coeffs.slice(0, end + 1);
  const d = core.length - 1;
  const roots: Complex[] = [];

  if (d === 1) {
    roots.push({ re: -core[1] / core[0], im: 0 });
  } else if (d === 2) {
    const a = core[0];
    const b = core[1];
    const c = core[2];
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      roots.push({ re: (-b + sq) / (2 * a), im: 0 });
      roots.push({ re: (-b - sq) / (2 * a), im: 0 });
    } else {
      const sq = Math.sqrt(-disc);
      roots.push({ re: -b / (2 * a), im: sq / (2 * a) });
      roots.push({ re: -b / (2 * a), im: -sq / (2 * a) });
    }
  } else if (d >= 3) {
    const lead = core[0];
    const p = core.map((c) => c / lead);

    // Cauchy radius bound
    const maxRatio = p.slice(1).reduce((acc, v) => Math.max(acc, Math.abs(v)), 0);
    const radius = 1 + maxRatio;

    let z: Complex[];
    if (warmStart && warmStart.length === d) {
      // Slight perturbation if two warm-start roots coincide
      z = warmStart.map((w, i) => ({
        re: w.re + 1e-5 * Math.cos(i * 1.3),
        im: w.im + 1e-5 * Math.sin(i * 1.3),
      }));
    } else {
      z = Array.from({ length: d }, (_, k) => {
        const angle = (2 * Math.PI * k) / d + 0.1739;
        const r = (radius * 0.45) * (0.7 + (0.6 * k) / d);
        return { re: r * Math.cos(angle), im: r * Math.sin(angle) };
      });
    }

    for (let iter = 0; iter < 240; iter++) {
      let maxStep = 0;
      for (let i = 0; i < d; i++) {
        // Horner evaluate P(z_i) and P'(z_i)
        let pv: Complex = { re: p[0], im: 0 };
        let dpv: Complex = { re: 0, im: 0 };
        for (let k = 1; k <= d; k++) {
          dpv = cAdd(cMul(dpv, z[i]), pv);
          pv = cAdd(cMul(pv, z[i]), { re: p[k], im: 0 });
        }

        if (cAbs(pv) < 1e-13) continue;
        const w = cAbs(dpv) > 1e-15 ? cDiv(pv, dpv) : pv;

        let sum = { re: 0, im: 0 };
        for (let j = 0; j < d; j++) {
          if (i === j) continue;
          const diff = cSub(z[i], z[j]);
          if (cAbs(diff) > 1e-14) {
            sum = cAdd(sum, cDiv({ re: 1, im: 0 }, diff));
          }
        }

        const denom = cSub({ re: 1, im: 0 }, cMul(w, sum));
        const delta = cAbs(denom) > 1e-15 ? cDiv(w, denom) : w;
        z[i] = cSub(z[i], delta);
        maxStep = Math.max(maxStep, cAbs(delta));
      }
      if (maxStep < 1e-11) break;
    }

    for (const r of z) {
      roots.push({
        re: Math.abs(r.re) < 1e-7 ? 0 : r.re,
        im: Math.abs(r.im) < 1e-7 ? 0 : r.im,
      });
    }
  }

  for (let i = 0; i < zeroCount; i++) {
    roots.push({ re: 0, im: 0 });
  }

  if (!warmStart) {
    roots.sort((a, b) => {
      if (Math.abs(a.re - b.re) > 1e-5) return b.re - a.re;
      return b.im - a.im;
    });
  }
  return roots;
}

function runRouthPass(coeffs: number[], epsValue: number) {
  const n = coeffs.length - 1;
  const cols = Math.ceil((n + 1) / 2);
  const numericRows: number[][] = [];
  const isEpsRow = new Array<boolean>(n + 1).fill(false);
  const isAuxRow = new Array<boolean>(n + 1).fill(false);
  const specialCases: RouthSpecialCase[] = [];
  let hasPriorEpsilon = false;

  const row0 = new Array<number>(cols).fill(0);
  const row1 = new Array<number>(cols).fill(0);
  for (let k = 0; k < cols; k++) {
    row0[k] = coeffs[2 * k] ?? 0;
    row1[k] = coeffs[2 * k + 1] ?? 0;
  }
  numericRows.push(row0);
  if (n >= 1) {
    numericRows.push(row1);
  }

  const rowZeroTol = (row: number[]) => {
    const scale = Math.max(1, ...row.map(Math.abs));
    // Preserve O(eps^2) terms (~1e-10) when an epsilon substitution is active
    return (hasPriorEpsilon ? 1e-12 : 1e-9) * scale;
  };

  const handleRowSpecialCase = (rowIndex: number) => {
    const row = numericRows[rowIndex];
    const tol = rowZeroTol(row);
    const allZero = row.every((v) => Math.abs(v) < tol);
    if (allZero && rowIndex > 0) {
      const prevRow = numericRows[rowIndex - 1];
      const auxDeg = n - (rowIndex - 1);
      // Build A(s) coefficients of degree auxDeg
      const auxFull = new Array<number>(auxDeg + 1).fill(0);
      for (let k = 0; k < prevRow.length; k++) {
        const pow = auxDeg - 2 * k;
        if (pow >= 0) auxFull[auxDeg - pow] = prevRow[k];
      }

      // Compute dA/ds coefficients and populate current row
      const derivRow = new Array<number>(cols).fill(0);
      for (let k = 0; k < prevRow.length; k++) {
        const pow = auxDeg - 2 * k;
        if (pow > 0) {
          derivRow[k] = prevRow[k] * pow;
        }
      }
      numericRows[rowIndex] = derivRow;
      isAuxRow[rowIndex] = true;

      // Also build dA/ds full poly for display
      const derivFull = new Array<number>(Math.max(1, auxDeg)).fill(0);
      for (let k = 0; k < derivRow.length; k++) {
        const pow = auxDeg - 1 - 2 * k;
        if (pow >= 0) derivFull[derivFull.length - 1 - pow] = derivRow[k];
      }

      specialCases.push({
        type: 'auxiliary',
        rowIndex,
        power: n - rowIndex,
        auxDegree: auxDeg,
        auxPolynomial: formatPolynomial(auxFull),
        derivPolynomial: formatPolynomial(derivFull),
        auxRoots: solveRoots(auxFull),
      });

      const derivTol = rowZeroTol(numericRows[rowIndex]);
      if (
        Math.abs(numericRows[rowIndex][0]) < derivTol &&
        numericRows[rowIndex].some((v) => Math.abs(v) >= derivTol)
      ) {
        numericRows[rowIndex][0] = epsValue;
        isEpsRow[rowIndex] = true;
        hasPriorEpsilon = true;
      }
    } else if (Math.abs(row[0]) < tol && row.some((v) => Math.abs(v) >= tol)) {
      row[0] = epsValue;
      isEpsRow[rowIndex] = true;
      hasPriorEpsilon = true;
      specialCases.push({
        type: 'epsilon',
        rowIndex,
        power: n - rowIndex,
      });
    }
  };

  if (n >= 1) {
    handleRowSpecialCase(1);
  }

  for (let i = 2; i <= n; i++) {
    const prev2 = numericRows[i - 2];
    const prev1 = numericRows[i - 1];
    const newRow = new Array<number>(cols).fill(0);
    const pivot = prev1[0];

    if (Math.abs(pivot) < 1e-18) {
      numericRows.push(newRow);
    } else {
      for (let k = 0; k < cols - 1; k++) {
        const a = prev2[k + 1] ?? 0;
        const b = prev1[k + 1] ?? 0;
        newRow[k] = (pivot * a - prev2[0] * b) / pivot;
      }
      numericRows.push(newRow);
    }
    handleRowSpecialCase(i);
  }

  return { numericRows, isEpsRow, isAuxRow, specialCases };
}

function countFirstColSignChanges(numericRows: number[][], isEpsRow: boolean[]): number {
  let signChanges = 0;
  let lastSign: 1 | -1 | 0 = 0;
  for (let i = 0; i < numericRows.length; i++) {
    const val = numericRows[i][0] ?? 0;
    const sign: 1 | -1 | 0 = isEpsRow[i]
      ? val > 0
        ? 1
        : -1
      : Math.abs(val) < 1e-12
        ? 0
        : val > 0
          ? 1
          : -1;
    if (sign === 0) continue;
    if (lastSign !== 0 && sign !== lastSign) {
      signChanges++;
    }
    lastSign = sign;
  }
  return signChanges;
}

function formatRouthCell(
  val1: number,
  val2: number,
  eps1: number,
  isExactEps: boolean,
  hasPriorEpsilon: boolean
): RouthCell {
  if (isExactEps) {
    return {
      value: val1,
      display: 'ε',
      isEpsilon: true,
      sign: eps1 > 0 ? 1 : -1,
    };
  }

  if (Math.abs(val1) < 1e-11) {
    return { value: 0, display: '0', sign: 0 };
  }

  // Detect 1/ε or 1/ε² blow-up from comparing ε1 = 1e-5 vs ε2 = 2e-5 when ε is active
  if (hasPriorEpsilon && Math.abs(val1) > 20 && Math.abs(val2) > 5) {
    const ratio = val1 / val2;
    if (ratio > 1.8 && ratio < 2.2) {
      const coeff = val1 * eps1;
      return {
        value: val1,
        display: `${formatNumber(coeff, 2)}/ε`,
        isAsymptoticEps: true,
        sign: val1 > 0 ? 1 : -1,
      };
    }
    if (ratio > 3.6 && ratio < 4.4) {
      const coeff = val1 * eps1 * eps1;
      return {
        value: val1,
        display: `${formatNumber(coeff, 2)}/ε²`,
        isAsymptoticEps: true,
        sign: val1 > 0 ? 1 : -1,
      };
    }
  }

  return {
    value: val1,
    display: formatNumber(val1, 3),
    sign: val1 > 0 ? 1 : -1,
  };
}

export function buildRouthArray(rawCoeffs: number[]): RouthAnalysis {
  const trimmed = trimLeadingZeros(rawCoeffs);
  const lead = trimmed[0];
  const normalizedSign = lead < 0;
  const normalizedScale = Math.abs(Math.abs(lead) - 1) > 1e-9;
  const scaleFactor = lead;
  const working = trimmed.map((c) => (Math.abs(lead) > 0 ? c / lead : c));
  const degree = working.length - 1;

  // Count roots at s = 0
  let originZeroCount = 0;
  for (let i = working.length - 1; i >= 0; i--) {
    if (Math.abs(working[i]) < 1e-11) originZeroCount++;
    else break;
  }

  const roots = solveRoots(working);

  const EPS1 = 1e-5;
  const EPS2 = 2e-5;
  const EPS_NEG = -1e-5;
  const pass1 = runRouthPass(working, EPS1);
  const pass2 = runRouthPass(working, EPS2);
  const passNeg = runRouthPass(working, EPS_NEG);

  let seenEpsilon = false;
  const rows: RouthRow[] = pass1.numericRows.map((rowVals, i) => {
    const rowVals2 = pass2.numericRows[i] ?? rowVals;
    const isRowEps = pass1.isEpsRow[i];
    const cells: RouthCell[] = rowVals.map((v1, j) =>
      formatRouthCell(v1, rowVals2[j] ?? v1, EPS1, isRowEps && j === 0, seenEpsilon)
    );
    if (isRowEps) seenEpsilon = true;
    const power = degree - i;
    return {
      power,
      label: `s^${power}`,
      cells,
      signInFirstCol: cells[0]?.sign ?? 0,
      isAuxReplacement: pass1.isAuxRow[i],
      hasEpsilonSubstitution: isRowEps,
    };
  });

  const signChanges = countFirstColSignChanges(pass1.numericRows, pass1.isEpsRow);
  const epsSignChangesNeg = countFirstColSignChanges(passNeg.numericRows, passNeg.isEpsRow);
  const hasEpsilon = pass1.specialCases.some((sc) => sc.type === 'epsilon');
  const epsSignInvariant = hasEpsilon ? signChanges === epsSignChangesNeg : undefined;

  const specialCases: RouthSpecialCase[] = pass1.specialCases.map((sc) =>
    sc.type === 'epsilon'
      ? {
          ...sc,
          epsSignChangesPos: signChanges,
          epsSignChangesNeg,
          epsSignInvariant,
        }
      : sc
  );

  // Authoritative RHP pole count from Routh-Hurwitz first-column sign changes
  const rhpCount = signChanges;

  // Determine jω-axis pole count and multiplicity algebraically
  const auxCases = specialCases.filter((sc) => sc.type === 'auxiliary');
  let jOmegaCount = 0;
  let hasRepeatedJOmega = originZeroCount > 1;

  if (auxCases.length > 0) {
    const topAux = auxCases[0];
    if (rhpCount === 0) {
      jOmegaCount = Math.max(topAux.auxDegree ?? 0, originZeroCount);
    } else {
      const auxJ = (topAux.auxRoots ?? []).filter((r) => Math.abs(r.re) <= 1e-4).length;
      jOmegaCount = Math.max(auxJ, originZeroCount);
    }

    if (jOmegaCount > 0) {
      const gcd = polyGcd(working, polyDerivative(working));
      if (gcd.length - 1 > 0) {
        const gcdRoots = solveRoots(gcd);
        if (gcdRoots.some((r) => Math.abs(r.re) <= 1e-3)) {
          hasRepeatedJOmega = true;
        }
      }
    }
  } else {
    jOmegaCount = originZeroCount;
  }

  const lhpCount = Math.max(0, degree - rhpCount - jOmegaCount);

  let verdict: StabilityVerdict = 'stable';
  let verdictReason =
    'All first-column entries are strictly positive with zero sign changes; every pole lies strictly in the open Left-Half Plane (LHP).';

  if (rhpCount > 0 || signChanges > 0) {
    verdict = 'unstable';
    const rhp = Math.max(rhpCount, signChanges);
    verdictReason = `Detected ${signChanges} sign change${signChanges === 1 ? '' : 's'} in the first column (${rhp} RHP pole${rhp === 1 ? '' : 's'} with Re(s) > 0).`;
  } else if (hasRepeatedJOmega) {
    verdict = 'unstable';
    verdictReason = 'Repeated poles on the imaginary axis (or at s = 0) produce unbounded polynomial growth.';
  } else if (jOmegaCount > 0) {
    verdict = 'marginal';
    verdictReason = `No RHP poles, but ${jOmegaCount} simple pole${jOmegaCount === 1 ? '' : 's'} lie on the jω-axis (sustained oscillation / integrator).`;
  }

  return {
    coefficients: working,
    degree,
    normalizedSign,
    normalizedScale,
    scaleFactor,
    originZeroCount,
    rows,
    specialCases,
    signChanges,
    epsSignChangesPos: hasEpsilon ? signChanges : undefined,
    epsSignChangesNeg: hasEpsilon ? epsSignChangesNeg : undefined,
    epsSignInvariant,
    rhpCount,
    jOmegaCount,
    lhpCount,
    verdict,
    verdictReason,
    roots,
  };
}

export function computeRootLocus(
  denCoeffs: number[],
  numCoeffs: number[],
  currentK: number,
  kMax: number
): RootLocusResult {
  const den = trimLeadingZeros(denCoeffs);
  const num = trimLeadingZeros(numCoeffs);
  const openLoopPoles = solveRoots(den);
  const openLoopZeros = solveRoots(num);
  const n = Math.max(0, den.length - 1);
  const m = Math.max(0, num.length - 1);

  const steps = 120;
  const kValues: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Concentrate samples near K = 0 where breakaway points often occur
    const k = kMax * (0.25 * t + 0.75 * t * t);
    kValues.push(k);
  }

  const branches: Complex[][] = Array.from({ length: n }, () => []);
  let prevRoots = openLoopPoles;
  const criticalGains: Array<{ k: number; omega: number }> = [];

  for (let idx = 0; idx < kValues.length; idx++) {
    const k = kValues[idx];
    const poly = combineClosedLoop(den, num, k);
    const roots = solveRoots(poly, prevRoots.length === poly.length - 1 ? prevRoots : undefined);

    for (let b = 0; b < n; b++) {
      const r = roots[b] ?? { re: 0, im: 0 };
      branches[b].push(r);

      // Detect imaginary-axis crossings between idx-1 and idx
      if (idx > 0 && prevRoots[b]) {
        const rPrev = prevRoots[b];
        if ((rPrev.re < -1e-4 && r.re > 1e-4) || (rPrev.re > 1e-4 && r.re < -1e-4)) {
          // Avoid duplicate conjugate reports by only recording im >= 0
          if (r.im >= -1e-4) {
            const frac = Math.abs(rPrev.re) / (Math.abs(rPrev.re) + Math.abs(r.re));
            const kCross = kValues[idx - 1] + frac * (k - kValues[idx - 1]);
            const omegaCross = Math.abs(rPrev.im + frac * (r.im - rPrev.im));
            criticalGains.push({ k: kCross, omega: omegaCross });
          }
        }
      }
    }
    prevRoots = roots;
  }

  const currentPoly = combineClosedLoop(den, num, currentK);
  const currentPoles = solveRoots(currentPoly);

  // Asymptotes when n > m
  const excess = n - m;
  let asymptoteCentroid: number | null = null;
  const asymptoteAnglesDeg: number[] = [];
  if (excess > 0) {
    const sumP = openLoopPoles.reduce((acc, p) => acc + p.re, 0);
    const sumZ = openLoopZeros.reduce((acc, z) => acc + z.re, 0);
    asymptoteCentroid = (sumP - sumZ) / excess;
    for (let q = 0; q < excess; q++) {
      asymptoteAnglesDeg.push(((2 * q + 1) * 180) / excess);
    }
  }

  // Real-axis segments (odd number of real open-loop poles + zeros to the right)
  const realPoints = [
    ...openLoopPoles.filter((p) => Math.abs(p.im) < 1e-5).map((p) => p.re),
    ...openLoopZeros.filter((z) => Math.abs(z.im) < 1e-5).map((z) => z.re),
  ].sort((a, b) => b - a);

  const realAxisSegments: Array<[number, number]> = [];
  for (let i = 0; i < realPoints.length; i += 2) {
    const right = realPoints[i];
    const left = realPoints[i + 1] ?? Number.NEGATIVE_INFINITY;
    realAxisSegments.push([left, right]);
  }

  // Compute pleasant viewport bounds
  const allPts = [
    ...openLoopPoles,
    ...openLoopZeros,
    ...currentPoles,
    ...branches.flat(),
  ];
  let minRe = -4;
  let maxRe = 2;
  let maxIm = 4;
  for (const pt of allPts) {
    if (!Number.isFinite(pt.re) || !Number.isFinite(pt.im)) continue;
    minRe = Math.min(minRe, pt.re);
    maxRe = Math.max(maxRe, pt.re);
    maxIm = Math.max(maxIm, Math.abs(pt.im));
  }
  const padRe = Math.max(1, (maxRe - minRe) * 0.18);
  const padIm = Math.max(1, maxIm * 0.22);
  const finalMaxIm = Math.max(3, maxIm + padIm);

  return {
    openLoopPoles,
    openLoopZeros,
    currentPoles,
    branches,
    kValues,
    asymptoteCentroid,
    asymptoteAnglesDeg,
    realAxisSegments,
    criticalGains,
    bounds: {
      minRe: minRe - padRe,
      maxRe: Math.max(1.5, maxRe + padRe),
      minIm: -finalMaxIm,
      maxIm: finalMaxIm,
    },
  };
}
