export function createSurvivalAudio() {
  let audio = null;
  let enabled = false;
  const notes = { gather: [180, 110, .055], craft: [392, 587, .15], eat: [520, 680, .09], swing: [150, 70, .065], hit: [96, 45, .12], hurt: [110, 55, .2] };
  return {
    toggle() {
      enabled = !enabled;
      if (enabled && !audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (enabled) audio.resume();
      return enabled;
    },
    play(name) {
      if (!enabled || !audio) return;
      const [start, finish, duration] = notes[name] || notes.gather;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = name === 'craft' || name === 'eat' ? 'sine' : 'triangle';
      oscillator.frequency.setValueAtTime(start, audio.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(finish, audio.currentTime + duration);
      gain.gain.setValueAtTime(.045, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + duration);
    },
  };
}
