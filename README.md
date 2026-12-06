# Routh Studio — Routh-Hurwitz Stability Evaluator

- **Course:** Control Systems Engineering
- **Topic:** Routh-Hurwitz Stability Criterion, Special Case Reductions, & Root Locus Analysis
- **Repository:** https://github.com/Eyasu-Tesfaye/Control-Routh-Simulator
- **Team:** Eyasu Tesfaye & Abenezer

---

## Overview

**Routh Studio** is an interactive Control Systems Stability Laboratory built for evaluating linear time-invariant (LTI) system stability via the Routh-Hurwitz criterion, complex $s$-plane pole-zero mapping, and unity-feedback root locus analysis.

The simulator accepts either a rational transfer function $G(s) = N(s)/D(s)$ (supporting both **Open-Loop** $D(s) = 0$ and **Unity Feedback** $1 + K \cdot G(s) = 0$ evaluation targets) or a direct characteristic polynomial $P(s) = 0$. It constructs the complete Routh array from $s^n$ down to $s^0$, automatically resolves Special Case A (zero pivot) and Special Case B (all-zero row), computes numerical poles and modal parameters ($\omega_n$, $\zeta$), and plots interactive $s$-plane trajectories with pan and zoom controls.

---

## Running the Simulator Locally

### Prerequisites

- **Node.js** (v18+ or v20+ LTS recommended)
- **npm** (bundled with Node.js)

### 1. Clone the Repository

```bash
git clone https://github.com/Eyasu-Tesfaye/Control-Routh-Simulator.git
cd Control-Routh-Simulator
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Start the Development Server

```bash
npm run dev
```

Once started, open `http://localhost:3000` in your browser.

### 4. Type Check, Production Build, & Preview

```bash
# Run TypeScript type checks
npm run lint

# Build the production bundle into dist/
npm run build

# Preview the production build locally
npm run preview
```

---

## Project Structure

```text
├── index.html                   # HTML entry point, metadata, and typography links
├── metadata.json                # Application manifest and metadata
├── package.json                 # Project dependencies and npm scripts
├── tsconfig.json                # TypeScript compiler configuration
├── vite.config.ts               # Vite + Tailwind CSS build configuration
├── README.md                    # Project documentation
└── src/
    ├── App.tsx                  # Main laboratory workspace, input modes, and evaluation target state
    ├── main.tsx                 # React application mount entry point
    ├── index.css                # Global Tailwind CSS stylesheet
    ├── components/
    │   ├── RouthTable.tsx       # Stability verdict banner, Routh array matrix, and special-case log
    │   └── SPlanePlot.tsx       # Interactive s-plane pole-zero map, root locus plot, pan/zoom, & pole table
    └── lib/
        ├── routhMath.ts         # Polynomial parser, Routh array builder, root solver, & root locus engine
        └── presets.ts           # Laboratory presets (stable, Case 1, Case 2, non-minimum phase, root locus)
```

---

## Core Capabilities

- **Transfer Function & Polynomial Input (Descending Powers of $s$):**
  - Accepts numerator $N(s)$ and denominator $D(s)$ polynomials or a direct characteristic polynomial $P(s)$ as symbolic expressions (including scientific notation such as `1e-2s^2 + 2s + 1`), `N(s) / D(s)` expressions, or comma/space-separated descending coefficient lists.
  - Reports explicit parsing errors on invalid or identically zero inputs without silent fallback to default polynomials.
- **Characteristic Polynomial Extraction & Evaluation Targets:**
  - Supports **Open-Loop** ($D(s) = 0$) and **Unity Feedback** ($D(s) + K \cdot N(s) = 0$ with interactive loop gain $K$ sweep) evaluation targets, plus standalone **Characteristic $P(s)$** mode.
- **Leading-Sign & Scale Normalization:**
  - Normalizes negative leading polarity and scales coefficients into canonical positive monic form while preserving scale-aware zero tolerances across small and wide-dynamic-range coefficients.
- **Routh-Hurwitz Array Construction ($s^n$ to $s^0$):**
  - Constructs rows from $s^n$ down to $s^0$ via determinant cross-multiplication from the two preceding rows, annotating every row's first-column sign and sign flips.
- **Special Case A — Zero Pivot ($\varepsilon$-Substitution & Dual-Limit Check):**
  - Replaces a zero first-column pivot in a non-zero row with $\varepsilon$ to prevent division-by-zero errors, formats asymptotic $1/\varepsilon$ and $1/\varepsilon^2$ entries, and evaluates sign-change behavior across both $\varepsilon \to 0^+$ and $\varepsilon \to 0^-$ limits.
- **Special Case B — Vanishing Row (Auxiliary Polynomial Differentiation):**
  - Detects an all-zero row, builds the even-power auxiliary polynomial $A(s)$ from the row immediately above, computes its symmetric roots, and differentiates $\frac{dA}{ds}$ to form the replacement row.
- **First-Column Sign Changes & Stability Classification:**
  - Counts first-column sign changes to determine the exact Right-Half Plane (RHP) pole count, detects repeated imaginary-axis or origin poles algebraically via polynomial GCD checks, and classifies systems as **Asymptotically Stable**, **Marginally Stable**, or **Unstable** with LHP, $j\omega$-axis, and RHP pole counts (including degree-0 constant handling).
- **Complex $s$-Plane Pole Map & Root Locus Visualization:**
  - Computes complex roots via exact degree 1–2 formulas and Aberth-Ehrlich iteration, renders 1:1 isotropic $s$-plane plots with scroll-to-zoom and drag-to-pan controls, plots $0^\circ$ and $180^\circ$ root locus branches with adaptive refinement, asymptotes, real-axis segments, bisection-refined $j\omega$-axis crossings, and displays modal natural frequency ($\omega_n$) and damping ratio ($\zeta$) in an accompanying pole table.

---

## Academic Integrity & References

### Academic Integrity Statement

This project was developed by **Eyasu Tesfaye & Abenezer** for academic coursework in Control Systems Engineering. All mathematical algorithms, special-case reductions, and interactive visualizations were implemented and verified by the team for educational and evaluation purposes in accordance with institutional academic integrity guidelines.

### References

1. E. J. Routh, *A Treatise on the Stability of a Given State of Motion*, Macmillan, 1877.
2. A. Hurwitz, "Ueber die Bedingungen, unter welchen eine Gleichung nur Wurzeln mit negativen reellen Theilen besitzt," *Mathematische Annalen*, vol. 46, pp. 273–284, 1895.
3. K. Ogata, *Modern Control Engineering*, 5th ed., Prentice Hall, 2010.
4. N. S. Nise, *Control Systems Engineering*, 8th ed., Wiley, 2019.
5. R. C. Dorf and R. H. Bishop, *Modern Control Systems*, 14th ed., Pearson, 2022.
