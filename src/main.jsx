import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from './App';
import { AppRouter } from './AppRouter';
import { ToastProvider } from './components/ToastProvider';

import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ToastProvider>
      <App>
        <BrowserRouter>
          <AppRouter />
        </BrowserRouter>
      </App>
    </ToastProvider>
  </React.StrictMode>
);
