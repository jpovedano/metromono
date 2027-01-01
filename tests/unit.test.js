(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const i18n = isNode ? require('../src/js/i18n.js') : root.AppI18n;
  const storage = isNode ? require('../src/js/storage.js') : root.AppStorage;
  const metronome = isNode ? require('../src/js/metronome.js') : root.AppMetronome;

  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, pass: true });
    } catch (err) {
      results.push({ name, pass: false, error: err.message });
    }
  }

  function assertEqual(actual, expected, msg) {
    if (actual !== expected) {
      throw new Error(`${msg || 'Assertion failed'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
  }

  // i18n tests
  test('detectLanguage detects Spanish variants', () => {
    assertEqual(i18n.detectLanguage(['es-ES', 'en-US']), 'es');
    assertEqual(i18n.detectLanguage(['es']), 'es');
  });

  test('detectLanguage defaults to English for unsupported locales', () => {
    assertEqual(i18n.detectLanguage(['fr-FR', 'de-DE']), 'en');
    assertEqual(i18n.detectLanguage(['en-GB']), 'en');
  });

  test('translate returns localized strings and falls back to English', () => {
    assertEqual(i18n.translate('es', 'start'), 'Iniciar');
    assertEqual(i18n.translate('en', 'start'), 'Start');
    assertEqual(i18n.translate('fr', 'start'), 'Start');
  });

  // storage tests
  test('clampBpm clamps values between 40 and 220', () => {
    assertEqual(storage.clampBpm(20), 40);
    assertEqual(storage.clampBpm(300), 220);
    assertEqual(storage.clampBpm(120.6), 121);
    assertEqual(storage.clampBpm('invalid'), 100);
  });

  test('saveState and loadState round-trip state', () => {
    const mockStore = {
      data: {},
      setItem(k, v) { this.data[k] = v; },
      getItem(k) { return this.data[k] || null; },
    };
    const sample = { bpm: 132, animMode: 'numbers', lang: 'es' };
    assertEqual(storage.saveState(mockStore, sample), true);
    const loaded = storage.loadState(mockStore);
    assertEqual(loaded.bpm, 132);
    assertEqual(loaded.animMode, 'numbers');
    assertEqual(loaded.lang, 'es');
  });

  // metronome tests
  test('shouldHitOnBeat handles every, downbeat, and backbeat', () => {
    assertEqual(metronome.shouldHitOnBeat('every', 2, 4), true);
    assertEqual(metronome.shouldHitOnBeat('whole', 0, 4), true);
    assertEqual(metronome.shouldHitOnBeat('whole', 1, 4), false);
    assertEqual(metronome.shouldHitOnBeat('whole', 2, 4), false);
    assertEqual(metronome.shouldHitOnBeat('whole', 3, 4), false);
    assertEqual(metronome.shouldHitOnBeat('half', 0, 4), true);
    assertEqual(metronome.shouldHitOnBeat('half', 1, 4), false);
    assertEqual(metronome.shouldHitOnBeat('half', 2, 4), true);
    assertEqual(metronome.shouldHitOnBeat('downbeat', 0, 4), true);
    assertEqual(metronome.shouldHitOnBeat('downbeat', 1, 4), false);
    assertEqual(metronome.shouldHitOnBeat('backbeat', 1, 4), true);
    assertEqual(metronome.shouldHitOnBeat('backbeat', 3, 4), true);
    assertEqual(metronome.shouldHitOnBeat('backbeat', 0, 4), false);
  });

  test('getSubdivisions returns 1, 2, or 4 based on hitMode', () => {
    assertEqual(metronome.getSubdivisions('every'), 1);
    assertEqual(metronome.getSubdivisions('downbeat'), 1);
    assertEqual(metronome.getSubdivisions('backbeat'), 1);
    assertEqual(metronome.getSubdivisions('quavers'), 2);
    assertEqual(metronome.getSubdivisions('triplets'), 3);
    assertEqual(metronome.getSubdivisions('semiquavers'), 4);
  });

  test('getBeatDurationSec and getBeatNumberDisplay compute expected values', () => {
    assertEqual(metronome.getBeatDurationSec(120), 0.5);
    assertEqual(metronome.getBeatNumberDisplay(0), 1);
    assertEqual(metronome.getBeatNumberDisplay(3), 4);
  });

  if (isNode) {
    const failed = results.filter((r) => !r.pass);
    results.forEach((r) => {
      console.log(`${r.pass ? 'PASS' : 'FAIL'}: ${r.name}${r.error ? ' -> ' + r.error : ''}`);
    });
    if (failed.length > 0) process.exit(1);
  } else {
    root.UnitTestResults = results;
  }
})(typeof window !== 'undefined' ? window : globalThis);
