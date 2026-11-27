import type { ProScreenAPI } from '../../preload/preload';

declare global {
  interface Window {
    proscreen: ProScreenAPI;
  }
}

export {};
