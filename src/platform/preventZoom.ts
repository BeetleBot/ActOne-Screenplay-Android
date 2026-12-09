/**
 * Prevents accidental multi-touch pinch-to-zoom and gesture zooming across mobile WebViews and browsers.
 */
export function initPreventZoom(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  // Intercept multi-touch touchstart / touchmove (pinch gestures)
  const handleTouch = (event: TouchEvent) => {
    if (event.cancelable && event.touches.length > 1) {
      event.preventDefault();
    }
  };

  // Intercept WebKit gesture events (pinch / rotation)
  const handleGesture = (event: Event) => {
    event.preventDefault();
  };

  // Intercept Ctrl + mousewheel / trackpad zoom
  const handleWheel = (event: WheelEvent) => {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
    }
  };

  document.addEventListener("touchstart", handleTouch, { passive: false });
  document.addEventListener("touchmove", handleTouch, { passive: false });
  document.addEventListener("gesturestart", handleGesture);
  document.addEventListener("gesturechange", handleGesture);
  document.addEventListener("gestureend", handleGesture);
  document.addEventListener("wheel", handleWheel, { passive: false });

  return () => {
    document.removeEventListener("touchstart", handleTouch);
    document.removeEventListener("touchmove", handleTouch);
    document.removeEventListener("gesturestart", handleGesture);
    document.removeEventListener("gesturechange", handleGesture);
    document.removeEventListener("gestureend", handleGesture);
    document.removeEventListener("wheel", handleWheel);
  };
}
