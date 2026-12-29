(function (root) {
  function shouldHitOnBeat(hitMode, beatInBar, beatsPerBar) {
    if (hitMode === 'every') return true;
    if (hitMode === 'downbeat') return beatInBar === 0;
    if (hitMode === 'backbeat') {
      if (beatsPerBar === 4) return beatInBar === 1 || beatInBar === 3;
      if (beatsPerBar === 2) return beatInBar === 1;
      if (beatsPerBar === 3) return beatInBar === 1 || beatInBar === 2;
      if (beatsPerBar === 6) return beatInBar === 3;
      return beatInBar % 2 === 1;
    }
    return true;
  }

  function getBeatDurationSec(bpm) {
    return 60 / bpm;
  }

  function getBeatNumberDisplay(beatInBar) {
    return (typeof beatInBar === 'number' && beatInBar >= 0 ? beatInBar : 0) + 1;
  }

  const api = { shouldHitOnBeat, getBeatDurationSec, getBeatNumberDisplay };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.AppMetronome = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
