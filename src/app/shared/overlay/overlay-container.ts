export interface IOverlayContainer {
  startClose(cleanupFn: () => void): void;
}
