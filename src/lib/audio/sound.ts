/** Shared audio context for voice and metronome. Once started by a click, it may play sound at any time –
 *  even when an announcement is only ready seconds later. (With <audio>, Brave for example blocks announcements
 *  that finish too late.) */
type AudioCtxCtor = typeof AudioContext;

export const sound: { ctx: AudioContext | null; get(): AudioContext } = {
  ctx: null,
  get() {
    if (!this.ctx) {
      const w = window as unknown as { AudioContext?: AudioCtxCtor; webkitAudioContext?: AudioCtxCtor };
      this.ctx = new (w.AudioContext || w.webkitAudioContext)!();
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    return this.ctx;
  },
};
