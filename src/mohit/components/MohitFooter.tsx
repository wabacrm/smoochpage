import React from 'react';
import { Link } from 'react-router-dom';

export const MohitFooter: React.FC = () => {
  return (
    <footer className="m-universal-footer">
      <div className="m-uf-grid">
        <div className="m-uf-brand">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span className="m-brand-icon">sp.</span>
            <span className="m-brand-word">smoochpage</span>
          </div>
          <p>
            Handcrafted digital gift pages &amp; couple keepsakes. Built for moments worth remembering.
          </p>
          <span className="m-uf-domain">smoochpage.store · support@smoochpage.store</span>
        </div>

        <div className="m-uf-col">
          <h4>Explore</h4>
          <Link to="/mohit/templates">All Templates</Link>
          <Link to="/mohit/templates?category=birthday">Birthdays</Link>
          <Link to="/mohit/templates?category=romance">Love &amp; Proposals</Link>
          <Link to="/">Classic Studio</Link>
        </div>

        <div className="m-uf-col">
          <h4>Company</h4>
          <Link to="/about">About Us</Link>
          <Link to="/pricing">Pricing &amp; Plans</Link>
          <Link to="/contact">Contact Us</Link>
          <Link to="/mohit/account">My Account</Link>
        </div>

        <div className="m-uf-col">
          <h4>Legal &amp; Policies</h4>
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/terms">Terms &amp; Conditions</Link>
          <Link to="/refund-policy">Refund &amp; Cancellation</Link>
          <Link to="/admin">Admin Portal</Link>
        </div>
      </div>

      <div className="m-uf-bottom">
        <span>© {new Date().getFullYear()} SmoochPage Studio. All rights reserved.</span>
        <span>Secured by Razorpay · Made in India</span>
      </div>
    </footer>
  );
};
