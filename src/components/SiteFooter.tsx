import React from 'react';
import { Link } from 'react-router-dom';

export const SiteFooter: React.FC = () => {
  return (
    <footer className="site-footer">
      <div className="footer-brand">
        <span
          style={{
            width: 24,
            height: 24,
            borderRadius: 7,
            background: 'linear-gradient(135deg, #F4527E, #C8385A)',
            color: '#fff',
            fontFamily: 'Poppins, sans-serif',
            fontWeight: 700,
            fontSize: 10.5,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          sp.
        </span>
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
