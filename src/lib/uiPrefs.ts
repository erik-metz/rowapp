/** Display preferences and frame hook (not game state). */
export const uiPrefs = {
  /** pacer figure visible (key T) */
  pacerShow: true,
  onPacer: (_show: boolean) => {},
  togglePacer() { this.pacerShow = !this.pacerShow; this.onPacer(this.pacerShow); },
};

/** Called after every game tick while a workout is running (draws the display). */
export const frameHooks = { onFrame: () => {} };
