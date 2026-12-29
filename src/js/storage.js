(function (root) {
  const STORAGE_KEY = 'jolly_chimp_metronome_state_v1';

  function clampBpm(newBpm) {
    return Math.max(40, Math.min(220, Math.round(Number(newBpm) || 100)));
  }

  function saveState(storage, state) {
    if (!storage) return false;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadState(storage) {
    if (!storage) return null;
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      return saved && typeof saved === 'object' ? saved : null;
    } catch (_) {
      return null;
    }
  }

  const api = { STORAGE_KEY, clampBpm, saveState, loadState };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.AppStorage = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
