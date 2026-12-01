import React from 'react';
import { createRoot } from 'react-dom/client';
import '../shared/tokens.css';
import './store.css';
import StoreApp from './StoreApp';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <StoreApp />
  </React.StrictMode>
);
