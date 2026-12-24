jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('expo-speech', () => ({
  // Speaks at a believable pace. A voice that finishes instantly is one that said nothing (see deviceSpeaker).
  speak: jest.fn((text, o) => o && o.onDone && setTimeout(o.onDone, text.length * 10)),
  stop: jest.fn(() => Promise.resolve()),
  pause: jest.fn(() => Promise.resolve()),
  resume: jest.fn(() => Promise.resolve()),
  getAvailableVoicesAsync: jest.fn(() => Promise.resolve([])),
}));
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ play: jest.fn(), pause: jest.fn(), remove: jest.fn(), replace: jest.fn(), seekTo: jest.fn(() => Promise.resolve()), setPlaybackRate: jest.fn(), addListener: jest.fn(() => ({ remove: jest.fn() })), loop: false, volume: 1 })),
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
  requestRecordingPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, status: 'granted' })),
  useAudioRecorder: jest.fn(() => global.__recorder),
  RecordingPresets: { HIGH_QUALITY: {} },
}));
global.__recorder = { prepareToRecordAsync: jest.fn(() => Promise.resolve()), record: jest.fn(), stop: jest.fn(() => Promise.resolve()), uri: 'file://sample.m4a' };
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => {}), selectionAsync: jest.fn(async () => {}), notificationAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' }, NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('expo-notifications', () => ({
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted', granted: true })),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'undetermined', granted: false })),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
  cancelAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve()),
  setNotificationHandler: jest.fn(),
  SchedulableTriggerInputTypes: { DAILY: 'daily', TIME_INTERVAL: 'timeInterval' },
}));
jest.mock('expo-store-review', () => ({ isAvailableAsync: jest.fn(() => Promise.resolve(false)), requestReview: jest.fn() }));
jest.mock('expo-clipboard', () => ({ getStringAsync: jest.fn(() => Promise.resolve('MOON-21')) }));
jest.mock('expo-apple-authentication', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(false)), signInAsync: jest.fn(),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(() => Promise.resolve({ canceled: true, assets: [] })),
}));
jest.mock('expo-file-system', () => {
  const File = jest.fn(function (...parts) {
    const uri = parts.map((p) => (typeof p === 'string' ? p : p?.uri ?? '')).join('/').replace(/([^:/])\/+/g, '$1/');
    Object.assign(this, { uri: uri || 'file://clip', name: uri.split('/').pop(), exists: false, copy: jest.fn(), delete: jest.fn(), write: jest.fn(() => Promise.resolve()), text: jest.fn(() => Promise.resolve('{}')), base64: jest.fn(() => Promise.resolve('QUJD')) });
  });
  const Directory = jest.fn(function () { this.list = jest.fn(() => []); });
  return { File, Directory, Paths: { cache: { uri: 'file:///cache' }, document: { uri: 'file:///documents' } } };
});
// StoreKit is absent in tests, exactly as in Expo Go: the purchase service then uses its development stand-in.
jest.mock('react-native-purchases', () => {
  throw new Error('react-native-purchases native module is not available');
});
// The reading voice needs native code too; without it the phone's own voice stands in.
jest.mock('react-native-executorch', () => {
  throw new Error('react-native-executorch native module is not available');
});
