import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isIOSDevice, isStandalone, isEntryBlocked } from './platform.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP_MODE = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

test('detects iPhone in Safari and in Chrome for iOS', () => {
  assert.equal(isIOSDevice({ userAgent: IPHONE, platform: 'iPhone', maxTouchPoints: 5 }), true);
  assert.equal(isIOSDevice({ userAgent: IPHONE_CHROME, platform: 'iPhone', maxTouchPoints: 5 }), true);
});

test('detects an iPad that reports itself as a Mac, but not a real Mac', () => {
  assert.equal(isIOSDevice({ userAgent: IPAD_DESKTOP_MODE, platform: 'MacIntel', maxTouchPoints: 5 }), true);
  assert.equal(isIOSDevice({ userAgent: IPAD_DESKTOP_MODE, platform: 'MacIntel', maxTouchPoints: 0 }), false);
});

test('Android and missing values are not iOS', () => {
  assert.equal(isIOSDevice({ userAgent: ANDROID, platform: 'Linux armv8l', maxTouchPoints: 5 }), false);
  assert.equal(isIOSDevice(), false);
});

test('standalone from either signal', () => {
  assert.equal(isStandalone({ displayModeStandalone: true }), true);
  assert.equal(isStandalone({ navigatorStandalone: true }), true);
  assert.equal(isStandalone({ navigatorStandalone: undefined }), false);
  assert.equal(isStandalone(), false);
});

test('entry is blocked only on iOS outside the installed app', () => {
  assert.equal(isEntryBlocked({ ios: true, standalone: false }), true);
  assert.equal(isEntryBlocked({ ios: true, standalone: true }), false);
  assert.equal(isEntryBlocked({ ios: false, standalone: false }), false, 'Android / desktop tab');
  assert.equal(isEntryBlocked({ ios: true, standalone: false, override: true }), false, 'testing override');
});
