import { describe, expect, test } from 'bun:test';
import { defaultSave, exportSave, importSave, migrateSave } from '../../src/save/store';
import { validateManifest } from '../../src/core/assets';

describe('save', () => {
  test('roundtrip export/import', () => {
    const data = { ...defaultSave(), bestTime: 42.5 };
    expect(importSave(exportSave(data)).bestTime).toBe(42.5);
  });
  test('future version rejected', () => {
    expect(() => migrateSave({ version: 99 })).toThrow();
  });
  test('old save migrates to current version', () => {
    const migrated = migrateSave({ version: 0, bindings: [], deadzone: 0.3, preset: 'high', bestTime: 1 });
    expect(migrated.version).toBe(1);
    expect(migrated.deadzone).toBe(0.3);
  });
});

describe('asset manifest', () => {
  test('valid manifest passes', () => {
    expect(validateManifest({ version: 1, assets: [{ id: 'a', path: 'assets/a', kind: 'procedural' }] }).assets.length).toBe(1);
  });
  test('invalid manifest throws', () => {
    expect(() => validateManifest({ assets: [{ id: 1 }] })).toThrow();
  });
});
