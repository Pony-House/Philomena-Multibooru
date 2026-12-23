/// <reference types="vite/client" />
import React from 'react';

declare global {
  type UseStateTemplate<T> = [T, React.Dispatch<React.SetStateAction<T>>];
  type Ref<T> = React.Ref<T>;
  type Dispatch<T> = React.Dispatch<T>;
  type SetStateAction<T> = React.SetStateAction<T>;
  interface Window {
    __TINY_PWA_MANIFEST__: Record<string, any>;
    swManager: typeof import('./sw/browser/sw.mjs').swManager;
    TinyMapCache?: typeof import('tiny-essentials/libs/storage/TinyMapCache').default;
  }
}
