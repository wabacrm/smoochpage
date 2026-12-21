import { Link } from 'react-router-dom';
import { ArrowRight, Play } from 'lucide-react';
import { createPath, demoPath, templatePath } from '../../routes';

const imageRoot = '/screenshots/midnight-birthday-bash/';

export function MidnightHomeHero() {
  return (
    <section className="m-midnight-hero" aria-labelledby="m-midnight-title">
      <div className="m-midnight-copy">
        <span className="m-midnight-eyebrow">A BIRTHDAY THEY GET TO PLAY</span>
        <h1 id="m-midnight-title">Midnight<br /><em>Birthday Bash</em></h1>
        <p>A little adventure made just for them. Pull the bow, make a wish, find the memories and open your letter.</p>
        <div className="m-midnight-actions">
          <Link className="m-midnight-primary" to={demoPath('midnight-birthday-bash')}><Play size={17} fill="currentColor" /> Play the preview</Link>
          <Link className="m-midnight-secondary" to={templatePath('midnight-birthday-bash')}>See inside <ArrowRight size={17} /></Link>
        </div>
        <Link className="m-midnight-create" to={createPath('midnight-birthday-bash')}>Make their own surprise <ArrowRight size={16} /></Link>
      </div>
      <div className="m-midnight-collage" aria-label="Scenes from Midnight Birthday Bash">
        <div className="m-midnight-ribbon" aria-hidden="true" />
        <div className="m-midnight-scene m-midnight-scene-left">
          <img src={imageRoot + '01-bow.png'} alt="Interactive birthday bow scene" />
          <span>01 · Pull the bow</span>
        </div>
        <div className="m-midnight-scene m-midnight-scene-back">
          <img src={imageRoot + '03-letter.png'} alt="Personal letter scene" />
          <span>03 · Their letter</span>
        </div>
        <div className="m-midnight-scene m-midnight-scene-center">
          <img src={imageRoot + 'scene-2.webp'} alt="Personalized birthday celebration scene" />
          <span>02 · Make a wish</span>
        </div>
      </div>
    </section>
  );
}
