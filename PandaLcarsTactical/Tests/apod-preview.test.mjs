import test from 'node:test';
import assert from 'node:assert/strict';
import {createApodPreview} from '../Assets/Web/apod-preview.mjs';

class Element {
  attributes = new Map();
  listeners = new Map();
  setAttribute(name, value) { this.attributes.set(name, value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  addEventListener(name, callback) { this.listeners.set(name, callback); }
  removeEventListener(name) { this.listeners.delete(name); }
  fire(name, event) { this.listeners.get(name)?.(event); }
  set src(value) { this.setAttribute('src', value); }
  get src() { return this.getAttribute('src'); }
  showModal() { this.open = true; }
  close() { this.open = false; this.fire('close'); }
  closest() { return null; }
  focus() { this.focused = true; }
}

function setup() {
  const box = new Element(), thumbnail = new Element(), opened = [];
  const controls = new Map(['img', '.sx-apod-preview-error', '.sx-apod-preview-caption', '[data-apod-source]', '[data-apod-close]']
    .map(name => [name, new Element()]));
  box.querySelector = name => controls.get(name);
  thumbnail.src = 'https://apod.nasa.gov/apod/image/galaxy.jpg';
  thumbnail.alt = 'Galaxie';
  let label = 'NASA APOD · Galaxie · Bildnachweis';
  let source = 'https://apod.nasa.gov/apod/ap123456.html';
  const preview = createApodPreview({
    document: { createElement: () => box, body: { append() {} } },
    getThumbnail: () => thumbnail,
    getCaption: () => label,
    getSource: () => source,
    openSource: value => opened.push(value)
  });
  return {box, thumbnail, controls, preview, opened, update(nextLabel, nextSource) {
    label = nextLabel; source = nextSource;
  }};
}

test('Mission Control thumbnail opens a modal with the displayed APOD and credits, and preserves focus on close', () => {
  const {box, thumbnail, controls, preview} = setup();
  thumbnail.fire('click');
  assert.equal(box.open, undefined);

  preview.setActive(true);
  assert.equal(thumbnail.getAttribute('role'), 'button');
  assert.equal(thumbnail.getAttribute('tabindex'), '0');
  assert.match(thumbnail.getAttribute('aria-label'), /Galaxie/);
  thumbnail.fire('click');
  assert.equal(box.open, true);
  assert.equal(controls.get('img').src, thumbnail.src);
  assert.equal(controls.get('img').alt, 'Galaxie');
  assert.match(controls.get('.sx-apod-preview-caption').textContent, /Bildnachweis/);
  controls.get('[data-apod-close]').fire('click');
  assert.equal(box.open, false);
  assert.equal(controls.get('img').src, null);
  assert.equal(thumbnail.focused, true);
});

test('keyboard opens the titled fallback; a later refresh does not change the opened image source', () => {
  const {box, thumbnail, controls, preview, opened, update} = setup();
  thumbnail.alt = 'NASA Archivbild: Crew-1, 2020';
  thumbnail.src = 'spacex-launch.jpg';
  update('NASA APOD nicht erreichbar · Ersatzbild: NASA/Joel Kowsky, Crew-1',
    'https://science.nasa.gov/astronomy-picture-of-the-day/');
  preview.setActive(true);
  let prevented = false;
  thumbnail.fire('keydown', { key: ' ', preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(box.open, true);
  assert.equal(controls.get('img').src, 'spacex-launch.jpg');
  assert.match(controls.get('.sx-apod-preview-caption').textContent, /Ersatzbild.*Joel Kowsky/);
  update('Neue Aufnahme', 'https://apod.nasa.gov/apod/ap123456.html');
  controls.get('[data-apod-source]').fire('click');
  assert.deepEqual(opened, ['https://science.nasa.gov/astronomy-picture-of-the-day/']);
  controls.get('img').fire('error');
  assert.equal(controls.get('img').hidden, true);
  assert.equal(controls.get('.sx-apod-preview-error').hidden, false);
  preview.setActive(false);
  assert.equal(box.open, false);
  assert.equal(thumbnail.getAttribute('role'), null);
  assert.equal(thumbnail.getAttribute('tabindex'), null);
});
