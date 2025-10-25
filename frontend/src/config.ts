const normalizedBaseUrl = (import.meta.env.VITE_FUNCTIONS_BASE_URL ?? '').replace(/\/$/, '');

if (!normalizedBaseUrl) {
  // eslint-disable-next-line no-console
  console.warn('VITE_FUNCTIONS_BASE_URL is not set. API requests will likely fail.');
}

export const functionsBaseUrl = normalizedBaseUrl || 'http://localhost:7071/api';

export const endpoints = {
  tasks: `${functionsBaseUrl}/tasks`
};
