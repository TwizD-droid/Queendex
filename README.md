# QUEENDEX â€” Intelligent 8 Queens Problem Solver

An interactive, client-side Artificial Intelligence workbench for modeling, solving, and visualizing the **8 Queens Problem** using **Constraint Satisfaction (CSP)**, **Depth-First Backtracking**, and **Local Search (Min-Conflicts / Hill Climbing)**.

**Live Demo:** [https://queendex.vercel.app/](https://queendex.vercel.app/)

![QUEENDEX Homepage](screenshots/01_QUEENDEX_Homepage.png)

---

## Overview

The 8 Queens Problem requires placing eight chess queens on an $8 \times 8$ chessboard so that no two queens attack each other along any row, column, or diagonal. Out of $\binom{64}{8} = 4{,}426{,}165{,}368$ naive board placements (or $8^8 = 16{,}777{,}216$ column-restricted states), only **92 distinct valid solutions** exist (**12 fundamental solutions** up to symmetry).

**QUEENDEX** turns this classic combinatorial problem into a transparent, visual AI laboratory where users can manually test placements, inspect conflict heatmaps, step through live execution traces, explore recursion call stacks and search trees, benchmark all three algorithms side by side, and test their understanding in Challenge Mode.

---

## Key Features

- **Interactive 8Ã—8 Chessboard (`Problem Solver`):**
  - **Place / Remove** and **Inspect Attacks** modes with algebraic coordinates (`A`â€“`H`, `8`â€“`1`).
  - **Safety Heatmap** displaying per-square threat counts (`0 = Safe`, `1 = Caution`, `2+ = High conflict`) and attack dots.
  - Real-time conflict highlighting with red dashed attack lines and `Attacking Pairs` counter $h(n)$.
- **Three AI Solvers:**
  - **CSP:** Minimum Remaining Values (MRV) variable ordering + Forward Checking domain pruning.
  - **Backtracking:** Systematic column-by-column Depth-First Search (DFS).
  - **Local Search:** Min-Conflicts Hill Climbing with Random Restart to escape local minima.
- **Step-by-Step Visualization & Playback:**
  - Live **Execution Trace** log with compute time (`ms`) and step counter.
  - Playback controls (`Step Back`, `Play`/`Pause`, `Step Forward`, `Speed` slider, and interactive timeline scrubber).
  - **Interactive Search Tree & Recursion Call Stack** with zoom/pan, active branch highlighting, conflict/wipeout markers, and clickable stack frames.
- **Side-by-Side Benchmarking (`Comparison`):**
  - Concurrent execution of all three algorithms with toggles for **CSP Forward Checking**, **CSP MRV**, and **Local Random Restart**.
  - Live metrics table and charts (Search Operations, `performance.now()` Execution Time, Conflict/Gap Progress, and Search Efficiency).
- **Educational Modules (`Learn` & `Challenge Mode`):**
  - **Learn:** Four interactive modules covering threat-ray geometry, CSP domain filtering, backtracking stages, and local-minimum escape curves.
  - **Challenge Mode:** Five-part interactive quiz testing conflict detection, $h(n)$ counting, backtracking prediction, and forward-checking pruning.

---

## Screenshots

### Interactive Board & Conflict Detection
| Empty Board (`Problem Solver`) | Single Queen (`A8` Â· 21 Attacked Squares) |
| :---: | :---: |
| ![Empty Chessboard](screenshots/02_Problem_Solver_Empty_Board.png) | ![Queen Placement A8](screenshots/03_Queen_Placement_A8.png) |

![Conflict Detection at E5 and E7](screenshots/04_Conflict_Detection_E5_E7.png)

### Algorithm Executions & Search Tree Visualization
| CSP (`MRV + Forward Checking`) | CSP Search Tree & Call Stack |
| :---: | :---: |
| ![CSP Solved](screenshots/05_CSP_Execution_Solved.png) | ![CSP Search Tree](screenshots/06_CSP_Search_Tree_Call_Stack.png) |

| Backtracking (`DFS`) | Backtracking Search Tree & Call Stack |
| :---: | :---: |
| ![Backtracking Solved](screenshots/07_Backtracking_Execution_Solved.png) | ![Backtracking Search Tree](screenshots/08_Backtracking_Search_Tree_Call_Stack.png) |

![Local Search Solved](screenshots/09_Local_Search_Execution_Solved.png)

### Side-by-Side Comparison & Performance Charts
![Comparison Benchmark](screenshots/10_Comparison_Benchmark.png)

![Comparison Performance Charts](screenshots/11_Comparison_Performance_Charts.png)

---

## Observed Algorithm Benchmark

Measured in-browser via the **Comparison** view (`performance.now()`):

| Metric | CSP (MRV + FC) | Backtracking (DFS) | Local Search (Min-Conflicts) |
| :--- | :---: | :---: | :---: |
| **Assignments** | 75 | 113 | 225 |
| **Backtracks** | 67 | 105 | N/A |
| **Iterations** | 75 | 876 | 77 |
| **Conflicts** | 0 | 0 | 0 |
| **Execution Time** | 1 ms | 20.3 ms | 1.1 ms |
| **Status** | Solved | Solved | Solved |

---

## Tech Stack

- **Frontend:** [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Build Tool:** [Vite](https://vite.dev/)
- **Styling & Animation:** [Tailwind CSS](https://tailwindcss.com/) + [Motion](https://motion.dev/)
- **Charts & Icons:** [Recharts](https://recharts.org/) + [Lucide React](https://lucide.dev/)
- **Package Manager:** [Bun](https://bun.sh/) (`bun.lock`)
- **Deployment:** [Vercel](https://vercel.com/)

---

## Getting Started

```bash
# 1. Clone the repository
git clone https://github.com/TwizD-droid/Queendex.git
cd Queendex

# 2. Install dependencies
bun install

# 3. Start the development server
bun run dev
```

Available scripts in `package.json`:
- `bun run dev` â€” Start the Vite dev server on port `3000`
- `bun run build` â€” Build for production
- `bun run preview` â€” Preview the production build locally
- `bun run lint` â€” Type-check with `tsc --noEmit`

---

## Project Structure

```text
Queendex/
â”œâ”€â”€ public/assets/aistudio/
â”œâ”€â”€ screenshots/          # App screenshots referenced in README
â”œâ”€â”€ src/
â”‚   â””â”€â”€ App.tsx
â”œâ”€â”€ index.html
â”œâ”€â”€ metadata.json
â”œâ”€â”€ package.json
â”œâ”€â”€ tsconfig.json
â”œâ”€â”€ vite.config.ts
â””â”€â”€ README.md
```

---

## License

MIT License
