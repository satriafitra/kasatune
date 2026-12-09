import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';
import { DEMO } from './demo/demoMode';
import { seedDemoStorage } from './demo/seedDemo';

// Showcase mode: same complete library on every load, no login
if (DEMO) seedDemoStorage();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
