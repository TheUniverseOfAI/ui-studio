import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@ui-studio/tokens/tokens.css';
import '@ui-studio/tokens/ui.css';
import './styles/app.css';
import { App } from './App';
import { hydrate } from './store/projects';

void hydrate();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
