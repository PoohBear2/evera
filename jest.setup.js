jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('expo-speech', () => ({
  speak: jest.fn((_t, o) => o && o.onDone && setTimeout(o.onDone, 0)),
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
  impactAsync: jest.fn(), selectionAsync: jest.fn(), notificationAsync: jest.fn(),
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
jest.mock('expo-file-system', () => ({ File: jest.fn(() => ({ exists: false, uri: 'file://clip', write: jest.fn(() => Promise.resolve()), text: jest.fn(() => Promise.resolve('{}')), base64: jest.fn(() => Promise.resolve('QUJD')) })), Paths: { cache: {} } }));
// StoreKit is absent in tests, exactly as in Expo Go: the purchase service then uses its development stand-in.
jest.mock('react-native-purchases', () => {
  throw new Error('react-native-purchases native module is not available');
});
