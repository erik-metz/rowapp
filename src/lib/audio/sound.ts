/** Gemeinsamer Audio-Kontext für Stimme und Metronom. Einmal per Klick gestartet,
 *  darf er danach jederzeit Ton ausgeben – auch wenn eine Ansage erst Sekunden später fertig ist.
 *  (Mit <audio> blockiert z. B. Brave Ansagen, die zu spät fertig werden.) */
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
