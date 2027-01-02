import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Cake,
  Heart,
  Users,
  Sparkles,
  Gem,
  MessageCircleHeart,
  Puzzle,
  Ribbon,
  Moon,
  Menu,
  X,
} from 'lucide-react';
import { OCCASIONS } from '../data/catalog';

const OCCASION_ICON: Record<string, React.FC<{ className?: string }>> = {
  maanjao: Moon,
  newyear: Sparkles,
  birthday: Cake,
  girlfriend: Heart,
  friendship: Users,
  anniversary: Sparkles,
  surprise: Gem,
  apology: MessageCircleHeart,
  puzzle: Puzzle,
  'raksha-bandhan': Ribbon,
};

export const BrandMark: React.FC<{ inverted?: boolean }> = ({ inverted = false }) => (
  <span className="inline-flex items-center gap-2 select-none">
    <img
      src="/logo.png"
      alt="SmoochPage"
      width={40}
      height={40}
      draggable={false}
      className="h-10 w-10 object-contain drop-shadow-[0_4px_10px_rgba(212,11,82,0.2)]"
    />
    <span
      className={`font-display text-[20px] tracking-[-0.015em] ${
        inverted ? 'text-white' : 'text-[#3B1D2A]'
      }`}
    >
      SmoochPage
    </span>
  </span>
);

export const OccasionPillStrip: React.FC = () => (
  <div className="border-t border-b border-[#F2DCE4]/80 bg-[#FFF3F6]/90">
    <div className="mx-auto max-w-[1280px] px-4 sm:px-8 h-[46px] flex items-center gap-2 overflow-x-auto no-scrollbar">
      <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#9B7E89] pr-1.5">
        Gifts
      </span>
      {OCCASIONS.map((occ) => {
        const Icon = OCCASION_ICON[occ.id] || Heart;
        return (
          <Link
            key={occ.id}
            to={occ.status === 'soon' ? '/#experiences' : occ.href}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-[10px] border border-[#F2DCE4] bg-white px-3 py-1 text-[13px] font-medium text-[#3B1D2A] hover:bg-[#FCE8EE] hover:border-[#FFB6D4] transition-colors whitespace-nowrap"
          >
            <Icon className="h-3.5 w-3.5 text-[#A8284E]" />
            <span>{occ.title}</span>
            {occ.status === 'soon' && (
              <span className="ml-0.5 rounded bg-[#F2DCE4] px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#8B1F3F]">
                Soon
              </span>
            )}
          </Link>
        );
      })}
    </div>
  </div>
);

export const Navbar: React.FC = () => {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Hide the marketing header & pill strip inside full-screen gift builders & New Year 2027
  if (
    pathname.startsWith('/newyear') ||
    pathname.startsWith('/new-year-2027') ||
    pathname.startsWith('/birthday') ||
    pathname.startsWith('/girlfriend') ||
    pathname.startsWith('/friendship') ||
    pathname.startsWith('/anniversary') ||
    pathname.startsWith('/surprise') ||
    pathname.startsWith('/apology') ||
    pathname.startsWith('/puzzle')
  ) {
    return null;
  }

  return (
    <header className="sticky top-0 z-40 bg-[#FFFBF7]/92 backdrop-blur-md border-b border-[#F2DCE4]">
      {/* Primary Navigation Row */}
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 h-[64px] flex items-center justify-between gap-4">
        <Link to="/" className="shrink-0 focus:outline-none">
          <BrandMark />
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          <Link
            to="/templates"
            className="omh-nav-link text-[15px] font-medium text-[#6B4D59] hover:text-[#3B1D2A] transition-colors"
          >
            Templates
          </Link>
          <Link
            to="/bouquet"
            className="omh-nav-link text-[15px] font-medium text-[#6B4D59] hover:text-[#3B1D2A] transition-colors"
          >
            3D Bouquet
          </Link>
          <a
            href="/#how-it-works"
            className="omh-nav-link text-[15px] font-medium text-[#6B4D59] hover:text-[#3B1D2A] transition-colors"
          >
            How it works
          </a>
          <Link
            to="/pricing"
            className="omh-nav-link text-[15px] font-medium text-[#6B4D59] hover:text-[#3B1D2A] transition-colors"
          >
            Pricing
          </Link>
          <Link
            to="/account"
            className="omh-nav-link text-[15px] font-medium text-[#6B4D59] hover:text-[#3B1D2A] transition-colors"
          >
            My Account
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link to="/templates" className="omh-cta px-5 py-2.5 text-[14.5px]">
            Make a gift
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#F2DCE4] bg-white text-[#3B1D2A]"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#F2DCE4] bg-white px-5 py-4 space-y-2 anim-pop">
          <a href="/#experiences" onClick={() => setMobileOpen(false)} className="block py-2 text-[15px] font-medium text-[#3B1D2A]">
            Gifts
          </a>
          <a href="/#how-it-works" onClick={() => setMobileOpen(false)} className="block py-2 text-[15px] font-medium text-[#3B1D2A]">
            How it works
          </a>
          <a href="/#faq" onClick={() => setMobileOpen(false)} className="block py-2 text-[15px] font-medium text-[#3B1D2A]">
            Help
          </a>
        </div>
      )}

      {/* Horizontal Occasion Pill Strip */}
      <div className="border-t border-[#F2DCE4]/80 bg-[#FFF3F6]/75">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8 h-[46px] flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#9B7E89] pr-1.5">
            Gifts
          </span>
          {OCCASIONS.map((occ) => {
            const Icon = OCCASION_ICON[occ.id] || Heart;
            return (
              <Link
                key={occ.id}
                to={occ.status === 'soon' ? '/#experiences' : occ.href}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-[10px] border border-[#F2DCE4] bg-white px-3 py-1 text-[13px] font-medium text-[#3B1D2A] hover:bg-[#FCE8EE] hover:border-[#FFB6D4] transition-colors whitespace-nowrap"
              >
                <Icon className="h-3.5 w-3.5 text-[#A8284E]" />
                <span>{occ.title}</span>
                {occ.status === 'soon' && (
                  <span className="ml-0.5 rounded bg-[#F2DCE4] px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#8B1F3F]">
                    Soon
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </div>
    </header>
  );
};
