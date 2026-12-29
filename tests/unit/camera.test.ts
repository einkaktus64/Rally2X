import { describe, expect, test } from 'bun:test';
import { nextCameraMode, CAMERA_MODES } from '../../src/render/camera';

describe('camera modes', () => {
  test('cycles chase -> hood -> cockpit -> chase', () => {
    expect(nextCameraMode('chase')).toBe('hood');
    expect(nextCameraMode('hood')).toBe('cockpit');
    expect(nextCameraMode('cockpit')).toBe('chase');
    expect(CAMERA_MODES.length).toBe(3);
  });
});
