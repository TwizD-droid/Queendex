import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlgorithmId } from './algorithms/types';
import { Navbar, NavPage } from './components/Navbar';
import { AlgorithmsView } from './views/AlgorithmsView';
import { ChallengeView } from './views/ChallengeView';
import { ComparisonView } from './views/ComparisonView';
import { HomeView } from './views/HomeView';
import { LearnView } from './views/LearnView';
import { ProblemSolverView } from './views/ProblemSolverView';

const STORAGE_ALG_KEY = 'queendex_selected_algorithm';

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('home');

  const [selectedAlgorithm, setSelectedAlgorithm] = useState<AlgorithmId>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_ALG_KEY);
      if (saved === 'csp' || saved === 'backtracking' || saved === 'local-search') {
        return saved;
      }
    } catch {
      // Ignore storage access failures
    }
    return 'csp';
  });

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_ALG_KEY, selectedAlgorithm);
    } catch {
      // Ignore storage access failures
    }
  }, [selectedAlgorithm]);

  const handleNavigate = (page: NavPage) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAlgorithmFromHome = (alg: AlgorithmId) => {
    setSelectedAlgorithm(alg);
    setActivePage('algorithms');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#262522] text-[#F5F5F0]">
      <Navbar activePage={activePage} onNavigate={handleNavigate} />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={activePage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {activePage === 'home' && (
              <HomeView
                onNavigate={handleNavigate}
                onSelectAlgorithm={handleSelectAlgorithmFromHome}
              />
            )}
            {activePage === 'solver' && (
              <ProblemSolverView initialAlgorithm={selectedAlgorithm} />
            )}
            {activePage === 'algorithms' && (
              <AlgorithmsView
                selectedAlgorithm={selectedAlgorithm}
                onSelectAlgorithm={setSelectedAlgorithm}
                onOpenSolver={() => handleNavigate('solver')}
              />
            )}
            {activePage === 'comparison' && <ComparisonView />}
            {activePage === 'learn' && <LearnView onNavigate={handleNavigate} />}
            {activePage === 'challenge' && <ChallengeView />}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="border-t border-[#45433E] bg-[#262522] mt-auto">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex items-center justify-center text-xs text-[#A8A59E]">
          <div className="flex flex-wrap items-center justify-center gap-5">
            {(
              [
                { id: 'solver', label: 'Problem Solver' },
                { id: 'algorithms', label: 'Algorithms' },
                { id: 'comparison', label: 'Comparison' },
                { id: 'learn', label: 'Learn' },
                { id: 'challenge', label: 'Challenge Mode' },
              ] as { id: NavPage; label: string }[]
            ).map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-underline-link="true"
                  onClick={() => handleNavigate(item.id)}
                  className={`px-1 py-1 underline-offset-4 decoration-1 transition-colors cursor-pointer hover:text-[#F5F5F0] hover:underline active:text-[#F5F5F0] active:underline ${
                    isActive ? 'text-[#F5F5F0] underline' : ''
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </footer>
    </div>
  );
}
