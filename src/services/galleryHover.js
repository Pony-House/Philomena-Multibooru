import { storage } from '../storage.js';
export const maxHoverDelay = 5000;

export const isHoverEnabled = () => storage.getBool('app_galleryHover') !== false;

export const getHoverDelay = () => {
  const delay = storage.getNumber('app_galleryHoverDelay') ?? 1000;
  return Number.isInteger(delay) && delay >= 0 && delay <= maxHoverDelay ? delay : 1000;
};
