export interface Task {
  id: string;
  title: string;
  createdAt?: string;
}

export interface CreateTaskPayload {
  title: string;
}

declare global {
  interface Window {
    __RUNTIME_CONFIG__?: {
      VITE_FUNCTIONS_BASE_URL?: string;
    };
  }
}