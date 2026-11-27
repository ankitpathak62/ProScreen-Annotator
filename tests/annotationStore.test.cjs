const test = require('node:test');
const assert = require('node:assert/strict');
const { AnnotationStore } = require('../dist-electron/main/annotationStore.js');

const baseColor = {
  activeMode: 'solid',
  solidColor: '#FF1744',
  opacity: 1,
  gradient: {
    id: 'g1',
    name: 'Test',
    type: 'linear',
    angle: 45,
    stops: [
      { id: 's1', offset: 0, color: '#FF1744' },
      { id: 's2', offset: 1, color: '#00F5FF' },
    ],
  },
};

const baseNeon = {
  glowIntensity: 85,
  glowRadius: 16,
  coreBrightness: 78,
  outerGlowOpacity: 0.75,
  innerGlowIntensity: 0.85,
};

test('AnnotationStore commit, undo, redo, duplicate, reorder, delete, clear', () => {
  let changes = 0;
  const store = new AnnotationStore(() => {
    changes++;
  });

  store.commit({
    id: 'p1',
    kind: 'pencil',
    zIndex: 0,
    createdAt: Date.now(),
    points: [
      { x: 10, y: 10, pressure: 1 },
      { x: 50, y: 50, pressure: 1 },
    ],
    size: 4,
    brushMode: 'neon',
    color: baseColor,
    neon: baseNeon,
  });

  store.commit({
    id: 's1',
    kind: 'shape',
    shapeType: 'rectangle',
    zIndex: 0,
    createdAt: Date.now(),
    x: 100,
    y: 100,
    width: 120,
    height: 80,
    brushMode: 'neon-gradient',
    borderThickness: 4,
    borderColor: baseColor,
    fillEnabled: false,
    fillColor: baseColor,
    neon: baseNeon,
  });

  assert.equal(store.count(), 2);
  assert.equal(store.canUndo(), true);
  assert.equal(store.canRedo(), false);

  const dup = store.duplicate('s1');
  assert.ok(dup);
  assert.equal(store.count(), 3);
  assert.equal(dup.x, 124);

  store.reorder('p1', 'forward');
  const afterReorder = store.getAll().sort((a, b) => a.zIndex - b.zIndex);
  assert.equal(afterReorder[1].id, 'p1');

  assert.equal(store.undo(), true); // undo reorder
  assert.equal(store.undo(), true); // undo duplicate
  assert.equal(store.count(), 2);
  assert.equal(store.canRedo(), true);

  assert.equal(store.redo(), true);
  assert.equal(store.count(), 3);

  store.delete('p1');
  assert.equal(store.count(), 2);

  store.clearAll();
  assert.equal(store.count(), 0);
  assert.ok(changes > 0);
  store.dispose();
});

test('AnnotationStore expires temporary annotations automatically', async () => {
  const store = new AnnotationStore(() => {});
  store.commit({
    id: 'temp1',
    kind: 'pencil',
    zIndex: 1,
    createdAt: Date.now(),
    points: [
      { x: 0, y: 0 },
      { x: 20, y: 20 },
    ],
    size: 4,
    brushMode: 'neon',
    color: baseColor,
    neon: baseNeon,
    temporary: {
      durationMs: 80,
      expiresAt: 0,
    },
  });

  assert.equal(store.count(), 1);
  assert.ok(store.getAll()[0].temporary.expiresAt > Date.now());

  await new Promise((r) => setTimeout(r, 180));
  assert.equal(store.count(), 0);
  store.dispose();
});
