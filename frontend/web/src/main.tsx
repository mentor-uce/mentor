import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProviders } from '@/app/AppProviders';
import './styles/globals.css';
import App from './App';

/**
 * Application entry point wrapping the root `App` inside `AppProviders`
 * (TanStack Query, React Router, and global Zustand notifications).
 */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </StrictMode>,
);
