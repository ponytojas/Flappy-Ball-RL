import '@fontsource-variable/instrument-sans';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createWorkerClient } from './app/client';
import { Store } from './app/store';
import { Loop } from './app/useStore';
import { App } from './ui/App';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const store = new Store(createWorkerClient, window.location.hash);

createRoot(root).render(
  <StrictMode>
    <App loop={new Loop(store)} />
  </StrictMode>,
);
