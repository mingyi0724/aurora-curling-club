// All three rink sounds come from a single buffer of white noise and short resonances.
export function rinkAudio() {
  let ctx, master, noise, rumble, slide, disabled = false;
  function noiseVoice(type, frequency, volume) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = noise;
    source.loop = true;
    filter.type = type;
    filter.frequency.value = frequency;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return { source, gain: gain.gain, filter };
  }
  function unlock() {
    if (disabled || !window.AudioContext) return;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        master = ctx.createGain();
        master.gain.value = 0.55;
        master.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
        rumble = noiseVoice('lowpass', 340, 0);
        slide = noiseVoice('highpass', 5400, 0);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch { disabled = true; }
  }
  function glide(speed, intensity) {
    if (!slide || disabled) return;
    const t = ctx.currentTime;
    const strength = Math.min(1, speed / 450);
    rumble.filter.frequency.setTargetAtTime(190 + speed, t, 0.06);
    rumble.gain.setTargetAtTime(0.21 * strength, t, 0.06);
    slide.gain.setTargetAtTime(strength * (0.01 + intensity * (0.05 + 0.027 * Math.sin(t * 35))), t, 0.03);
  }
  function clack(speed) {
    if (!slide || disabled) return;
    const t = ctx.currentTime, volume = Math.min(1, speed / 250);
    const click = noiseVoice('bandpass', 2600, volume);
    click.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    click.source.stop(t + 0.08);
    for (const freq of [410, 937, 1470]) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.value = 0.25 * volume;
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      osc.connect(gain).connect(master);
      osc.start(); osc.stop(t + 0.16);
    }
  }
  function cheer() {
    if (!slide || disabled) return;
    const t = ctx.currentTime;
    for (const hz of [560, 880, 1700]) {
      const crowd = noiseVoice('bandpass', hz, 0);
      crowd.filter.Q.value = 2.8;
      crowd.filter.frequency.linearRampToValueAtTime(hz * 1.25, t + 0.38);
      crowd.gain.linearRampToValueAtTime(0.19, t + 0.22);
      crowd.gain.exponentialRampToValueAtTime(0.001, t + 1.9);
      crowd.source.stop(t + 2);
    }
  }
  return { unlock, glide, clack, cheer,
    mute(on) { if (master) master.gain.value = on ? 0 : 0.55; }
  };
}
