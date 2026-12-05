// iOS browsers (Chrome especially) can draw their bottom toolbar over the
// page instead of shrinking the layout viewport, so `bottom: 0` and
// `window.innerHeight` both include a strip the user can't see. The Visual
// Viewport API reports what is actually visible, so use it where available.

function isPinchZoomed(vv) {
  return vv && vv.scale > 1.01;
}

// Height of the part of the page the user can currently see.
export function getVisibleHeight() {
  const vv = window.visualViewport;
  if (!vv || isPinchZoomed(vv)) return window.innerHeight;
  return vv.height;
}

// How far the visible area ends above the bottom of the layout viewport —
// i.e. the height of any toolbar (or on-screen keyboard) covering the bottom.
export function getBottomInset() {
  const vv = window.visualViewport;
  if (!vv || isPinchZoomed(vv)) return 0;
  const layoutHeight = document.documentElement.clientHeight;
  return Math.max(0, Math.round(layoutHeight - vv.height - vv.offsetTop));
}
