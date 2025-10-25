const runtimeBaseUrl = (globalThis as any)?.__RUNTIME_CONFIG__?.VITE_FUNCTIONS_BASE_URL as string | undefined;
const buildTimeBaseUrl = (import.meta.env.VITE_FUNCTIONS_BASE_URL ?? '') as string;
const selectedBaseUrl = (runtimeBaseUrl || buildTimeBaseUrl || '').replace(/\/$/, '');

if (!selectedBaseUrl) {
  // eslint-disable-next-line no-console
  console.warn('VITE_FUNCTIONS_BASE_URL is not set. API requests will likely fail.');
}

export const functionsBaseUrl = selectedBaseUrl || 'http://localhost:7071/api';

export const endpoints = {
  tasks: `${functionsBaseUrl}/tasks`
};
