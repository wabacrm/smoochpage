import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../../components/BrandLogo';

export const MohitFooter: React.FC = () => {
  return (
    <footer className="m-short-footer">
      <div className="m-sf-brand">
        <span className="m-brand-icon" style={{ width: 28, height: 28 }}>
          <BrandLogo alt="" />
        </span>
        <span>
          <strong>SmoochPage</strong> · smoochpage.store
        </span>
      </div>

      <nav className="m-sf-links" aria-label="Footer navigation">
        <Link to="/about">About</Link>
        <Link to="/pricing">Pricing</Link>
        <Link to="/privacy-policy">Privacy Policy</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/refund-policy">Refund Policy</Link>
        <Link to="/contact">Contact</Link>
        <Link to="/admin">Admin</Link>
      </nav>

      <p className="m-sf-copy">
        © {new Date().getFullYear()} SmoochPage Studio · Private Interactive Greeting Cards
      </p>
    </footer>
  );
};
