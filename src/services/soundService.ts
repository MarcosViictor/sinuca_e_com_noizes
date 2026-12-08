/**
 * Sintetiza uma buzina clássica de zueira ("fom-fom-fooom!") usando Web Audio API,
 * sem precisar de arquivos MP3 externos — funciona 100% offline no PWA.
 */
export function playCapoteHorn(): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playBlast = (start: number, duration: number, freq: number) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, start);
      osc2.frequency.setValueAtTime(freq * 1.008, start);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(920, start);
      filter.Q.setValueAtTime(1.8, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.22, start + 0.03);
      gain.gain.setValueAtTime(0.2, start + duration - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + duration);
      osc2.stop(start + duration);
    };

    playBlast(now, 0.16, 392);
    playBlast(now + 0.2, 0.16, 392);
    playBlast(now + 0.4, 0.48, 349.23);

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Silencia caso o navegador bloqueie áudio
  }
}
