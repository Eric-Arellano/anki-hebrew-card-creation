// Fills the Hebrew note type's templates with the demo notes, roughly as Anki's reviewer does, and
// writes one page per card with its front and back side by side, for Playwright to capture. It
// approximates Anki, which is fine for pictures: the type-answer box, the comparison and the play
// button are imitations, and only the `{{…}}` forms the templates use are handled.
//
// Usage: node render-cards.mjs <dir> <out dir>
// <dir> holds the AnkiConnect replies `templates.json`, `styling.json` and `notes.json`. Images
// are read from `<out dir>/../media/`.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, out] = process.argv.slice(2);

function read(name) {
  return JSON.parse(readFileSync(join(dir, name), 'utf8')).result;
}

const templates = read('templates.json');
const css = read('styling.json').css;
const notes = Object.fromEntries(
  read('notes.json').map((note) => [
    note.fields.Word.value,
    Object.fromEntries(Object.entries(note.fields).map(([name, { value }]) => [name, value])),
  ]),
);

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, '').trim();
}

function isEmpty(value) {
  return stripHtml(value ?? '') === '' && !/<img/i.test(value ?? '');
}

const PLAY = `<a class="replay-button soundLink"><svg class="playImage" viewBox="0 0 64 64" width="40" height="40"><circle cx="32" cy="32" r="29" fill="lightgrey"/><path d="M56.502,32.301l-37.502,20.101l0.329,-40.804l37.173,20.703Z" fill="black"/></svg></a>`;

function fill(template, fields, { side, frontSide, typed }) {
  let html = template;
  // Innermost sections first, so a section nested in another of a different field resolves.
  const section = /\{\{([#^])([^}]+)\}\}((?:(?!\{\{[#^])[\s\S])*?)\{\{\/\2\}\}/;
  for (let match = section.exec(html); match; match = section.exec(html)) {
    const [whole, kind, name, body] = match;
    const shown = kind === '#' ? !isEmpty(fields[name]) : isEmpty(fields[name]);
    html = html.replace(whole, shown ? body : '');
  }
  html = html.replace(/\{\{FrontSide\}\}/g, frontSide ?? '');
  html = html.replace(/\{\{type:([^}]+)\}\}/g, (_, name) =>
    side === 'front'
      ? '<input type="text" id="typeans" dir="rtl">'
      : `<code id="typeans"><span class="typeGood">${typed ?? fields[name]}</span></code>`,
  );
  html = html.replace(/\{\{text:([^}]+)\}\}/g, (_, name) => stripHtml(fields[name] ?? ''));
  html = html.replace(/\{\{([^}#^/]+)\}\}/g, (_, name) => fields[name] ?? '');
  return html
    .replace(/\[sound:[^\]]+\]/g, PLAY)
    .replace(/src="([^"]+)"/g, (_, file) => `src="../media/${file}"`);
}

// What Anki's reviewer adds around a card: its margins, the type-answer box and the comparison.
const REVIEWER = `
  body { margin: 0; background: #e5e5e5; font-family: arial; }
  .pair { display: flex; gap: 16px; padding: 16px; align-items: stretch; }
  .side { width: 440px; display: flex; flex-direction: column; }
  .label { font: 600 13px system-ui, sans-serif; color: #555; margin: 0 0 6px 4px; text-transform: uppercase; letter-spacing: .05em; }
  .card { flex: 1; padding: 20px; border-radius: 10px; box-shadow: 0 1px 3px rgba(0,0,0,.15); }
  .card img { max-width: 100%; max-height: 180px; }
  #typeans { width: 100%; box-sizing: border-box; font-size: 1.2em; padding: 4px 8px; font-family: arial; }
  code#typeans { display: block; font-family: arial; }
  .typeGood { background: #afa; color: black; }
  .replay-button { display: inline-block; margin: 8px 4px; }
  hr#answer { border: none; border-top: 1px solid #ccc; margin: 16px 0; }
`;

function page(cardType, word, { typed } = {}) {
  const fields = notes[word];
  const { Front, Back } = templates[cardType];
  const front = fill(Front, fields, { side: 'front' });
  const back = fill(Back, fields, {
    side: 'back',
    frontSide: fill(Front, fields, { side: 'back', typed }),
    typed,
  });
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}\n${REVIEWER}</style></head>
<body><div class="pair">
<div class="side"><p class="label">Front</p><div class="card">${front}</div></div>
<div class="side"><p class="label">Back</p><div class="card">${back}</div></div>
</div></body></html>`;
}

mkdirSync(out, { recursive: true });
// Named for the images in `.github/about/` that each page becomes.
const cards = {
  'card-reading': ['Reading', 'כלב'],
  'card-production-noun': ['Production', 'כלב'],
  'card-production-verb': ['Production', 'ללכת'],
  'card-listening': ['Listening', 'גדול'],
  'card-variant': ['Variant 1', 'כלב'],
  'card-production-feminine': ['Production', 'עיר'],
  'card-reading-homograph': ['Reading', 'ספר'],
};
for (const [name, [cardType, word]] of Object.entries(cards)) {
  writeFileSync(join(out, `${name}.html`), page(cardType, word));
}
console.log(Object.keys(cards).join('\n'));
