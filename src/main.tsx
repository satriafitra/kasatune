import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './styles/tokens.css';
import './styles/app.css';
import { DEMO } from './demo/demoMode';
import { seedDemoStorage } from './demo/seedDemo';
import { loadLibrary } from './data/library';
import { StateMessage } from './components/Feedback';
import { App } from './App';

// Showcase mode: same complete library on every load, no login
if (DEMO) seedDemoStorage();

const root = ReactDOM.createRoot(document.getElementById('root')!);

async function start() {
  try {
    // index.html preloads the catalogue, so it downloads next to the app code
    if (!DEMO) await loadLibrary();
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  } catch (err) {
    console.error('Kasatune could not start', err);
    document.documentElement.classList.add('kt');
    root.render(
      <div className="h-[100dvh] flex items-center justify-center px-6 bg-canvas text-ink">
        <StateMessage
          error
          title="Couldn’t load Kasatune"
          message="Check your connection, then try again."
          action={{ label: 'Try again', onClick: () => window.location.reload() }}
        />
      </div>
    );
  }
}
void start();
