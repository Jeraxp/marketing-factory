import React from 'react';
import ReactDOM from 'react-dom/client';
import { Auth0Provider } from '@auth0/auth0-react';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import {
  AUTH_MODE,
  AUTH0_AUDIENCE,
  AUTH0_CACHE_LOCATION,
  AUTH0_CLIENT_ID,
  AUTH0_DOMAIN,
  AUTH0_SCOPE,
  AUTH0_USE_REFRESH_TOKENS,
  hasAuth0Config
} from './config/auth';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);

const appTree = (
  <ErrorBoundary>
    <AuthProvider>
      <App />
    </AuthProvider>
  </ErrorBoundary>
);

if (AUTH_MODE === 'auth0' && hasAuth0Config()) {
  root.render(
    <React.StrictMode>
      <Auth0Provider
        domain={AUTH0_DOMAIN}
        clientId={AUTH0_CLIENT_ID}
        cacheLocation={AUTH0_CACHE_LOCATION as 'memory' | 'localstorage'}
        useRefreshTokens={AUTH0_USE_REFRESH_TOKENS}
        authorizationParams={{
          redirect_uri: window.location.origin,
          ...(AUTH0_AUDIENCE ? { audience: AUTH0_AUDIENCE } : {}),
          scope: AUTH0_SCOPE
        }}
      >
        {appTree}
      </Auth0Provider>
    </React.StrictMode>
  );
} else {
  if (AUTH_MODE === 'auth0' && !hasAuth0Config()) {
    console.warn('[Auth] AUTH0 mode requested but VITE_AUTH0_DOMAIN/VITE_AUTH0_CLIENT_ID are missing. Falling back to local auth mode.');
  }

  root.render(
    <React.StrictMode>
      {appTree}
    </React.StrictMode>
  );
}
