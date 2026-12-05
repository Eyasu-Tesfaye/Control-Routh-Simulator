export interface SystemPreset {
  id: string;
  name: string;
  tag: string;
  description: string;
  mode: 'transfer-function' | 'characteristic';
  tfFeedback?: 'open-loop' | 'closed-loop';
  characteristic?: string;
  numerator?: string;
  denominator?: string;
  defaultK?: number;
  kMax?: number;
}

export const SYSTEM_PRESETS: SystemPreset[] = [
  {
    id: 'stable-cubic',
    name: 'Damped Third-Order Plant',
    tag: 'Stable',
    description: 'Open-loop G(s) = (s+5)/(s³+6s²+11s+6) with poles at -1, -2, -3.',
    mode: 'transfer-function',
    tfFeedback: 'open-loop',
    numerator: 's + 5',
    denominator: 's^3 + 6s^2 + 11s + 6',
  },
  {
    id: 'epsilon-case',
    name: 'First-Column Zero (ε Method)',
    tag: 'Special Case 1',
    description: 'Produces a zero in the s² first column with non-zero remainder; substitutes ε → 0⁺ / 0⁻.',
    mode: 'characteristic',
    characteristic: 's^4 + 2s^3 + 3s^2 + 6s + 2',
  },
  {
    id: 'aux-case',
    name: 'All-Zero Row (Auxiliary Poly)',
    tag: 'Special Case 2',
    description: 'Row s¹ vanishes identically; builds A(s) = 2s² + 18 revealing symmetric poles at ±j3.',
    mode: 'characteristic',
    characteristic: 's^4 + 2s^3 + 11s^2 + 18s + 18',
  },
  {
    id: 'unstable-quartic',
    name: 'Non-Minimum Phase Instability',
    tag: 'Unstable',
    description: 'Exhibits two sign changes in the first column corresponding to RHP complex conjugate poles.',
    mode: 'characteristic',
    characteristic: 's^4 + 2s^3 + 3s^2 + 4s + 5',
  },
  {
    id: 'unity-feedback-type1',
    name: 'Type-1 Unity Feedback Loop',
    tag: 'Root Locus',
    description: 'G(s) = K / [s(s+1)(s+2)]. Crosses jω-axis at K_crit = 6 (ω = √2 ≈ 1.414 rad/s).',
    mode: 'transfer-function',
    tfFeedback: 'closed-loop',
    numerator: '1',
    denominator: 's^3 + 3s^2 + 2s',
    defaultK: 2.5,
    kMax: 12,
  },
  {
    id: 'lead-compensated',
    name: 'Zero-Added 4th-Order Loop',
    tag: 'Root Locus',
    description: 'G(s) = K(s+3) / [s(s+1)(s+2)(s+4)]. Zero pulls branches leftward into LHP.',
    mode: 'transfer-function',
    tfFeedback: 'closed-loop',
    numerator: 's + 3',
    denominator: 's^4 + 7s^3 + 14s^2 + 8s',
    defaultK: 8,
    kMax: 45,
  },
];
