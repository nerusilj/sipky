import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './styles.css';
import './controls.css';
import './dialogs.css';
import './notices.css';
import './disclosures.css';
import './tables.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
