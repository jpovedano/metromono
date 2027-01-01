(function (root) {
  const TRANSLATIONS = {
    en: {
      badge: 'Metronome',
      syncReadout: 'Sync Readout',
      start: 'Start',
      stop: 'Stop',
      tapTempo: 'Tap Tempo',
      testSound: 'Test Sound',
      volume: 'Volume',
      mute: 'Mute',
      muted: 'Muted',
      animation: 'Animation',
      animCymbals: 'Cymbals',
      animSnare: 'Snare Drum',
      animNumbers: 'Numbers',
      animMetronome: 'Classical Metronome',
      clickSound: 'Click Sound',
      soundWoodblock: 'GM Woodblock (76/77)',
      soundMetronome: 'GM Metronome & Bell (33/34)',
      soundSidestick: 'GM Side Stick / Rim (37)',
      soundMechanical: 'Mechanical (Tick-Tock)',
      hitWhole: 'Whole Note',
      hitEvery: 'Quarter Note',
      hitHalf: 'Half Note',
      hitDownbeat: 'Downbeat (1)',
      hitBackbeat: 'Backbeat (2 & 4)',
      hitQuavers: 'Eighth Note',
      hitTriplets: 'Triplet',
      hitSemiquavers: 'Sixteenth Note',
      clickLabel: 'Click',
      cymbalLabel: 'Cymbal',
      snareLabel: 'Snare',
      on: 'ON',
      off: 'OFF',
      hintCymbals: 'Click the chimp or press <strong>C</strong> anytime to crash cymbals',
      hintSnare: 'Click the chimp or press <strong>C</strong> anytime to hit the snare',
      hintNumbers: 'Click the stage or press <strong>C</strong> anytime to trigger a hit',
      hintMetronome: 'Click the metronome or press <strong>C</strong> anytime to trigger a hit',
      audioIdle: 'Audio: idle',
      audioRunning: 'Audio: running',
      audioSuspended: 'Audio: suspended',
      madeBy: 'Made by',
    },
    es: {
      badge: 'Metrónomo',
      syncReadout: 'Sincronía',
      start: 'Iniciar',
      stop: 'Detener',
      tapTempo: 'Marcar Tempo',
      testSound: 'Probar Sonido',
      volume: 'Volumen',
      mute: 'Silenciar',
      muted: 'Silenciado',
      animation: 'Animación',
      animCymbals: 'Platillos',
      animSnare: 'Caja',
      animNumbers: 'Números',
      animMetronome: 'Metrónomo Clásico',
      clickSound: 'Sonido de Clic',
      soundWoodblock: 'GM Caja China (76/77)',
      soundMetronome: 'GM Metrónomo y Campana (33/34)',
      soundSidestick: 'GM Aro / Baqueta (37)',
      soundMechanical: 'Mecánico (Tic-Tac)',
      hitWhole: 'Redonda',
      hitEvery: 'Negra',
      hitHalf: 'Blanca',
      hitDownbeat: 'Tiempo Fuerte (1)',
      hitBackbeat: 'Contratiempo (2 y 4)',
      hitQuavers: 'Corchea',
      hitTriplets: 'Tresillo',
      hitSemiquavers: 'Semicorchea',
      clickLabel: 'Clic',
      cymbalLabel: 'Platillo',
      snareLabel: 'Caja',
      on: 'SÍ',
      off: 'NO',
      hintCymbals: 'Haz clic en el mono o pulsa <strong>C</strong> para chocar los platillos',
      hintSnare: 'Haz clic en el mono o pulsa <strong>C</strong> para golpear la caja',
      hintNumbers: 'Haz clic en el escenario o pulsa <strong>C</strong> para activar un golpe',
      hintMetronome: 'Haz clic en el metrónomo o pulsa <strong>C</strong> para activar un golpe',
      audioIdle: 'Audio: inactivo',
      audioRunning: 'Audio: activo',
      audioSuspended: 'Audio: suspendido',
      madeBy: 'Hecho por',
    },
  };

  function detectLanguage(languages) {
    const list = Array.isArray(languages) && languages.length
      ? languages
      : (typeof navigator !== 'undefined'
        ? (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'])
        : ['en']);

    for (const l of list) {
      if (typeof l === 'string' && l.toLowerCase().startsWith('es')) return 'es';
      if (typeof l === 'string' && l.toLowerCase().startsWith('en')) return 'en';
    }
    return 'en';
  }

  function translate(lang, key) {
    return (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || TRANSLATIONS.en[key] || key;
  }

  const api = { TRANSLATIONS, detectLanguage, translate };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.AppI18n = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
