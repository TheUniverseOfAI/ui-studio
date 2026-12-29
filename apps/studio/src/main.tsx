import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@ui-studio/tokens/tokens.css';
import '@ui-studio/tokens/ui.css';
import './styles/app.css';
import { App } from './App';
import { AppNotices } from './components/AppNotices';
import { registerOffline } from './lib/offline';
import { hydrate } from './store/projects';

void hydrate();
registerOffline();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <AppNotices />
  </StrictMode>,
);
