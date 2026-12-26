import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './styles/base.css';
import './styles/meals.css';
import './styles/weight-auth.css';
import './styles/home.css';
import './styles/layout.css';
import './styles/meal-tools.css';
import './styles/profile.css';
import './styles/workout.css';
import './styles/wellbeing.css';
import './styles/overlays.css';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import { initErrorReporting } from './services/errorReporting.ts';
import { listenNativeTaps } from './services/nativePush.ts';
import { registerServiceWorker } from './services/serviceWorker.ts';

initErrorReporting();
registerServiceWorker();
listenNativeTaps();

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <ErrorBoundary>
            <App />
        </ErrorBoundary>
    </StrictMode>
);
