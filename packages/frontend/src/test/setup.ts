import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Provide a full in-memory localStorage implementation.
// jsdom in this environment has a hobbled localStorage when the
// --localstorage-file flag is passed without a path.
function makeStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() { return Object.keys(store).length; },
    key(index: number) { return Object.keys(store)[index] ?? null; },
    getItem(key: string) { return store[key] ?? null; },
    setItem(key: string, value: string) { store[key] = String(value); },
    removeItem(key: string) { delete store[key]; },
    clear() { store = {}; },
  };
}

vi.stubGlobal('localStorage', makeStorage());
vi.stubGlobal('sessionStorage', makeStorage());
