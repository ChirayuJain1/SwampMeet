import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { bootstrapNavigationSession } from './app/utils/navigationSession';
import App from './app/app';
import './styles/index.css';

bootstrapNavigationSession();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
