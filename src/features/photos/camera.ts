/** True when the browser can show the camera inside the app. */
export const canUseInAppCamera = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
