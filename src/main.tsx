import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/showcase.css';
import './styles/home.css';
import './styles/color.css';
import './styles/library.css';
import './styles/camera.css';
import './styles/guide.css';
import './styles/sheets.css';
import './styles/editor.css';
import './styles/settings.css';
import './styles/redesign.css';
import './styles/v03.css';
import './styles/frame.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
