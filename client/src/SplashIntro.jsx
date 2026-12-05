import { useEffect, useState } from 'react';
import shipHero from './assets/ship-hero.jpg';

export default function SplashIntro({ onDone }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setHidden(true), 3400);
    const t2 = setTimeout(() => onDone(), 3800);
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
    };
  }, []);

  return (
    <div className={'splash ' + (hidden ? 'hide' : '')} aria-hidden="true">
      <div className="splash-bg-img" style={{backgroundImage:`url(${shipHero})`}}></div>
      <div className="splash-overlay"></div>
      <div className="splash-waves">
        <div className="wave w1"></div>
        <div className="wave w2"></div>
      </div>
      <div className="splash-text-big">OMMP · Registre des factures</div>
    </div>
  );
}
