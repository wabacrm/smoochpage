import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Mail, MessageCircle } from 'lucide-react';
import { BrandMark } from './Navbar';

const FOOTER_LINKS = [
  { label: 'Templates', to: '/templates' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
  { label: 'Privacy', to: '/privacy-policy' },
  { label: 'Terms', to: '/terms' },
  { label: 'Refunds', to: '/refund-policy' },
  { label: 'Admin', to: '/admin' },
];

export const Footer: React.FC = () => {
  const { pathname } = useLocation();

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
    <div className="w-full">
      {/* Crisp, Balanced Postcard Support Banner */}
      <section className="omh-paper px-4 sm:px-8 pt-4 pb-10 sm:pb-12">
        <div className="omh-in">
          <div className="relative overflow-hidden rounded-[22px] border border-[#F2DCE4] bg-white px-6 py-6 sm:px-9 sm:py-7 shadow-[0_14px_30px_-20px_rgba(179,8,68,0.28)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-[4px]"
              style={{
                background:
                  'repeating-linear-gradient(-45deg, #A8284E 0 12px, #fff 12px 22px, #3B1D2A 22px 34px, #fff 34px 44px)',
                opacity: 0.78,
              }}
            />

            <div className="space-y-1 min-w-0">
              <div className="font-hand text-[15px] text-[#8B1F3F] leading-none">
                postcard from support
              </div>
              <h3 className="font-display text-[24px] sm:text-[28px] font-medium tracking-[-0.03em] text-[#3B1D2A] leading-tight">
                Paid but no link?
              </h3>
              <p className="text-[14.5px] text-[#6B4D59] leading-snug max-w-[480px]">
                Don’t pay again — send us your UPI reference and we’ll deliver your link straight to you.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <a
                href="https://wa.me/919794380288"
                target="_blank"
                rel="noreferrer"
                className="omh-cta px-5 py-2.5 text-[14px] whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                WhatsApp +91 97943 80288
              </a>
              <a
                href="mailto:support@smoochpage.store"
                className="omh-ghost px-5 py-2.5 text-[14px] whitespace-nowrap"
              >
                <Mail className="h-4 w-4 text-[#A8284E] shrink-0" />
                support@smoochpage.store
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Single-Row Dark Footer */}
      <footer className="bg-[#2A131D] text-[#D8D8EC]">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-4 shrink-0">
            <Link to="/" className="shrink-0">
              <BrandMark inverted />
            </Link>
            <span className="hidden sm:inline text-white/20">|</span>
            <span className="text-[12.5px] text-[#9B7E89] whitespace-nowrap">
              © 2026 SmoochPage
            </span>
          </div>

          <nav
            aria-label="Footer links"
            className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]"
          >
            {FOOTER_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="text-[#D8D8EC]/90 hover:text-white transition-colors whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <a
            href="https://wa.me/919794380288"
            target="_blank"
            rel="noreferrer"
            className="text-[13px] font-medium text-[#FFB6D4] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            +91 97943 80288
          </a>
        </div>
      </footer>
    </div>
  );
};
