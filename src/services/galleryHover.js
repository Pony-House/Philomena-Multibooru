export const maxHoverDelay = 5000;

export const isHoverEnabled = () => localStorage.getItem('app_galleryHover') !== 'false';

export const getHoverDelay = () => {
  const delay = Number(localStorage.getItem('app_galleryHoverDelay') || 1000);
  return Number.isInteger(delay) && delay >= 0 && delay <= maxHoverDelay ? delay : 1000;
};
