/* Controlli sui file del sito: errori che fermerebbero l'app o l'installazione offline. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const leggi = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = leggi('index.html');

test('gli script non hanno errori di sintassi', () => {
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(inline.length > 0);
  inline.forEach((m, i) => new vm.Script(m[1], { filename: `index.html#${i + 1}` }));
  for (const f of ['esplora.js', 'miniseed.js', 'rombo.js', 'distretti.js', 'rilevatore.js', 'sw.js', 'nestore/nestore-core.js']) new vm.Script(leggi(f), { filename: f });
});

test('i file locali richiamati dalla pagina esistono', () => {
  const file = [...html.matchAll(/(?:src|href)="\.\/([^"#?]+)"/g)].map(m => m[1]);
  assert.ok(file.includes('esplora.js') && file.includes('esplora.css'));
  for (const f of file) assert.ok(fs.existsSync(path.join(root, f)), 'manca ' + f);
});

test('i file da salvare per l\'uso offline esistono', () => {
  /* un solo file mancante e il service worker non si installa più */
  const file = [...leggi('sw.js').matchAll(/['"]\.\/([^'"?#]+)['"]/g)].map(m => m[1]);
  assert.ok(file.length > 5);
  for (const f of file) assert.ok(fs.existsSync(path.join(root, f)), 'manca ' + f);
});

test('ogni sezione del menu esiste', () => {
  const js = leggi('esplora.js');
  const menu = [...js.matchAll(/^\s+\[?\[?'(\w+)', '\w+', '#/gm)].map(m => m[1]);
  assert.ok(menu.length >= 12);
  for (const s of menu) {
    const id = `section${s[0].toUpperCase()}${s.slice(1)}`;
    assert.ok(html.includes(`id="${id}"`) || new RegExp(`^  ${s}: \\['`, 'm').test(js), 'manca la sezione ' + s);
  }
});
