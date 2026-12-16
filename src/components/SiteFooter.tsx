import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';

export const SiteFooter: React.FC = () => {
  return (
    <footer className="site-footer">
      <div className="footer-brand">
        <BrandLogo size={26} alt="" />
        <span>
          <strong>SmoochPage</strong> · smoochpage.store
        </span>
      </div>
      <nav className="footer-links" aria-label="Footer navigation">
        <Link to="/about">About</Link>
        <Link to="/pricing">Pricing</Link>
        <Link to="/privacy-policy">Privacy Policy</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/refund-policy">Refund Policy</Link>
        <Link to="/contact">Contact</Link>
        <Link to="/admin">Admin</Link>
      </nav>
      <p className="footer-copy">
        © {new Date().getFullYear()} SmoochPage Studio · Private Interactive Greeting Cards
      </p>
    </footer>
  );
};
