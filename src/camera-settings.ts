export type CameraMode = "stage" | "follow";

/**
 * All camera tuning lives here so the game design can adjust it without
 * touching scene logic.  The stage mode deliberately keeps the authored
 * views that were already in the level; follow is a Dark Souls-like orbit
 * camera for players who prefer controlling their own view.
 */
export const cameraSettings = {
  stage: {
    baseHeight: 5.55,
    baseDistance: 8.4,
    focusAhead: 4.1,
    focusHeight: 0.42,
    followSpeed: 8,
    cargoHeight: 11.25,
    mazeHeight: 15.75,
    entranceHeight: 9,
    entranceDistance: 5.7,
    arenaHeight: 9.8,
    arenaDistance: 8.75,
    arenaSide: 2.5,
  },
  follow: {
    distance: 7.8,
    targetHeight: 0.7,
    pitch: 0.32,
    minPitch: 0.08,
    maxPitch: 0.82,
    followSpeed: 14,
    mouseSensitivity: 0.006,
    touchSensitivity: 0.008,
    gamepadSpeed: 2.5,
    // Angular speed in rad/s: peak at a 90° difference and slow at 180°.
    autoAlignPeakSpeed: 2.35,
    autoAlignOppositeSpeed: 0.35,
    autoAlignInputDelay: 0.55,
  },
} as const;

/**
 * Camera auto-align easing. `t` is the normalized angular difference [0, 1].
 * speed(t) = oppositeSpeed * t + (peakSpeed - oppositeSpeed / 2) * sin(πt)
 * Consequently: speed(0°) = 0, speed(90°) = peakSpeed, speed(180°) = oppositeSpeed.
 */
export function cameraAutoAlignSpeed(angle: number) {
  const t = Math.min(1, Math.abs(angle) / Math.PI);
  const { autoAlignPeakSpeed, autoAlignOppositeSpeed } = cameraSettings.follow;
  return autoAlignOppositeSpeed * t
    + (autoAlignPeakSpeed - autoAlignOppositeSpeed / 2) * Math.sin(Math.PI * t);
}

const storageKey = "rubezh-camera-mode";

export function loadCameraMode(): CameraMode {
  try {
    return localStorage.getItem(storageKey) === "follow" ? "follow" : "stage";
  } catch {
    return "stage";
  }
}

export function saveCameraMode(mode: CameraMode) {
  try {
    localStorage.setItem(storageKey, mode);
  } catch {
    // Private browsing or strict storage policies should not prevent playing.
  }
}
