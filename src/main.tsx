import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

import { restoreMobileStorage } from './lib/mobile';
restoreMobileStorage().then(() => createRoot(document.getElementById('root')!).render(<App />)).catch(() => {
  document.getElementById('root')!.textContent = 'OrganizeMe could not load saved data. Please close and reopen the app.';
});

const updateViewport = () => {
  document.documentElement.style.setProperty('--viewport-height', `${window.visualViewport?.height || window.innerHeight}px`);
  document.documentElement.style.setProperty('--viewport-top', `${window.visualViewport?.offsetTop || 0}px`);
};
updateViewport();
window.visualViewport?.addEventListener('resize', updateViewport);
window.visualViewport?.addEventListener('scroll', updateViewport);
