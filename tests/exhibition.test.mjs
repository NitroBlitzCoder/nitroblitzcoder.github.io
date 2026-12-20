import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const prints = [...html.matchAll(/<a class="print"[^>]*href="#([^"]+)"[^>]*data-index="(\d+)"[^>]*>([\s\S]*?)<\/a>/g)];
const cards = [...html.matchAll(/<article>([\s\S]*?)<\/article>/g)].map(m => m[1]);
const dialogs = new Map([...html.matchAll(/<dialog id="([^"]+)"[^>]*>([\s\S]*?)<\/dialog>/g)].map(m => [m[1],m[2]]));
const archivePhoto = markup => markup.match(/src="photography\/(?:images|thumbs)\/([^"]+)"/)?.[1];
const source = markup => markup.match(/href="(https:\/\/github.com\/NitroBlitzCoder\/[^"]+)"/)?.[1];

test('each print keeps its image and project in the work index, transition and study', () => {
  assert.deepEqual(prints.map(m => m[1]), ['photomosaic', 'motionstudio', 'collections']);
  assert.equal(cards.length, prints.length);
  assert.equal(dialogs.size, prints.length);
  for (const [i, [, slug, index, print]] of prints.entries()) {
    assert.equal(Number(index), i);
    const card = cards[i], dialog = dialogs.get(slug);
    const image = archivePhoto(print);
    assert.ok(image && dialog && source(card));
    assert.ok(card.includes('href="#' + slug + '"'));
    assert.equal(archivePhoto(card), image);
    assert.equal(archivePhoto(dialog), image);
    assert.equal(archivePhoto(dialog.split('class="portal"')[1]), image);
    assert.equal(source(card), source(dialog));
  }
});

test('both Next project links follow the order on the rail and wrap to the first print', () => {
  for (const [i, [,slug]] of prints.entries()) {
    const next = prints[(i + 1) % prints.length][1];
    const targets = [...dialogs.get(slug).matchAll(/href="#([^"]+)">Next project/g)].map(m => m[1]);
    assert.deepEqual(targets, [next, next]);
  }
});
