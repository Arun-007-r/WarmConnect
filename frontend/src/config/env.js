/**
 * Frontend environment configuration.
 * Never store AWS secret keys or credentials here.
 */
export const APP_MODE = import.meta.env.VITE_APP_MODE || 'local';
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export const COGNITO_CONFIG = {
  region: import.meta.env.VITE_COGNITO_REGION || '',
  userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID || '',
  clientId: import.meta.env.VITE_COGNITO_CLIENT_ID || '',
};

export function isCognitoConfigured() {
  return Boolean(
    COGNITO_CONFIG.region && COGNITO_CONFIG.userPoolId && COGNITO_CONFIG.clientId
  );
}

export function isLocalAuthMode() {
  return APP_MODE.toLowerCase() === 'local' || !isCognitoConfigured();
}
