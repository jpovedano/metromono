# metromono

A funny and visual metronome for your musical practice.

## Project Structure

- `index.html` — Main application page
- `src/styles/main.css` — Stylesheet
- `src/js/i18n.js` — English & Spanish translations and browser language detection
- `src/js/storage.js` — `localStorage` state persistence and BPM clamping
- `src/js/metronome.js` — Beat/hit pattern and timing helpers
- `src/js/main.js` — Web Audio API scheduler, SVG animations, and UI wiring
- `tests/unit.test.js` — Unit tests for `i18n`, `storage`, and `metronome`
- `tests/test.html` — Browser-based unit test runner

## Running the App

Open `index.html` directly in your browser, or serve the project with any static file server:

```bash
npx serve .
```

## Running Unit Tests

### In the Browser
Open `tests/test.html` in your browser to view the test results.

### With Node.js
```bash
npm test
```
or directly:
```bash
node tests/unit.test.js
```
