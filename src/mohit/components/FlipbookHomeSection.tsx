import React from 'react';
import { ArrowRight, BookOpen, Camera, Heart, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { templatePath } from '../../routes';

const ALBUM_PATH = templatePath('3d-photo-album');

export const FlipbookHomeSection: React.FC = () => (
  <section className="m-flipbook-section" aria-labelledby="flipbook-title">
    <div className="m-flipbook-copy">
      <span className="m-flipbook-kicker"><BookOpen size={15} /> YOUR STORY, PAGE BY PAGE</span>
      <h2 id="flipbook-title">Turn your memories into a storybook.</h2>
      <p>Make a beautiful flipbook from the moments only the two of you understand. Add photos, chapter notes and a final letter, then send one private link.</p>
      <div className="m-flipbook-points" aria-label="Flipbook features">
        <span><Camera size={15} /> Your photos</span>
        <span><Heart size={15} /> Your chapters</span>
        <span><Sparkles size={15} /> A personal finale</span>
      </div>
      <Link className="m-flipbook-cta" to={ALBUM_PATH}>Create your storybook <ArrowRight size={17} /></Link>
    </div>
    <div className="m-flipbook-art" aria-hidden="true">
      <div className="m-flipbook-shadow" />
      <div className="m-flipbook-book">
        <div className="m-flipbook-page m-flipbook-page-left"><small>OUR STORY</small><strong>Little moments,<br />big feelings.</strong><i>Chapter 01</i></div>
        <div className="m-flipbook-page m-flipbook-page-right"><span className="m-flipbook-photo"><Camera size={22} /></span><strong>Made to be<br />remembered.</strong><i>Turn the page →</i></div>
        <div className="m-flipbook-spine" />
      </div>
      <span className="m-flipbook-sparkle sparkle-one">✦</span><span className="m-flipbook-sparkle sparkle-two">✧</span>
    </div>
  </section>
);
