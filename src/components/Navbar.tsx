import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Menu, X } from 'lucide-react';

export type NavPage = 'home' | 'solver' | 'algorithms' | 'comparison' | 'learn' | 'challenge';

interface NavbarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
}

const NAV_ITEMS: { id: NavPage; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'solver', label: 'Problem Solver' },
  { id: 'algorithms', label: 'Algorithms' },
  { id: 'comparison', label: 'Comparison' },
  { id: 'learn', label: 'Learn' },
];

export const Navbar: React.FC<NavbarProps> = ({ activePage, onNavigate }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoRotation, setLogoRotation] = useState(0);
  const logoRef = useRef<HTMLImageElement | null>(null);
  const wasNearRef = useRef(false);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const el = logoRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
      const isNear = dist < 110;
      if (isNear && !wasNearRef.current) {
        setLogoRotation((prev) => prev + 180);
      }
      wasNearRef.current = isNear;
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const handleSelect = (page: NavPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#262522]/95 backdrop-blur-sm border-b border-[#45433E]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Static Brand Lockup (not a button — only the logo rotates when cursor is near) */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleSelect('home');
          }}
          className="inline-flex items-center gap-2.5 font-editorial text-xl font-semibold tracking-tight text-[#F5F5F0] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <motion.img
            ref={logoRef}
            src="/assets/aistudio/image_ec8bf206.png"
            alt="QUEENDEX emblem"
            referrerPolicy="no-referrer"
            animate={{ rotate: logoRotation }}
            transition={{ type: 'spring', stiffness: 220, damping: 18 }}
            className="w-6 h-6 rounded-[4px] object-cover shrink-0 shadow-sm"
          />
          <span>QUEENDEX</span>
        </a>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-5" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#98C36E]'
                    : 'text-[#A8A59E] hover:text-[#F5F5F0] hover:bg-[#302E2B]'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute left-3 right-3 -bottom-[1px] h-[2px] bg-[#98C36E] rounded-full"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Challenge Mode CTA + Mobile Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('challenge')}
            className={`px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              activePage === 'challenge'
                ? 'bg-[#C5A028] text-[#262421]'
                : 'bg-[#5D823D] text-[#F5F5F0] hover:bg-[#4A6B2F]'
            }`}
          >
            Challenge Mode
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-[#F5F5F0] hover:bg-[#302E2B] cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileOpen && (
        <nav
          className="md:hidden border-t border-[#45433E] bg-[#262522] px-4 py-3 space-y-1"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                  isActive
                    ? 'bg-[#5D823D]/15 text-[#98C36E]'
                    : 'text-[#F5F5F0] hover:bg-[#302E2B]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
