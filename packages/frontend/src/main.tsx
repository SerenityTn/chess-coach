import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './App.css';
import { initAnalytics, trackSessionStart, trackSessionEnd } from './analytics.ts';

initAnalytics();
trackSessionStart();
window.addEventListener('beforeunload', trackSessionEnd);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
