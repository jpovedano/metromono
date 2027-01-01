(function (root) {
  function shouldHitOnBeat(hitMode, beatInBar, beatsPerBar) {
    if (hitMode === 'every') return true;
    if (hitMode === 'whole') return beatInBar % 4 === 0;
    if (hitMode === 'half') return beatInBar % 2 === 0;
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

  function getSubdivisions(hitMode) {
    if (hitMode === 'quavers') return 2;
    if (hitMode === 'triplets') return 3;
    if (hitMode === 'semiquavers') return 4;
    return 1;
  }

  function getBeatDurationSec(bpm) {
    return 60 / bpm;
  }

  function getBeatNumberDisplay(beatInBar) {
    return (typeof beatInBar === 'number' && beatInBar >= 0 ? beatInBar : 0) + 1;
  }

  const api = { shouldHitOnBeat, getSubdivisions, getBeatDurationSec, getBeatNumberDisplay };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.AppMetronome = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
