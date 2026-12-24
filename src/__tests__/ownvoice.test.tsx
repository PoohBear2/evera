import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { requestRecordingPermissionsAsync } from 'expo-audio';
import { router } from 'expo-router';
import React from 'react';
import { Alert, Linking } from 'react-native';

import OwnVoice from '@/app/ownvoice';
import Voices from '@/app/voices';
import { afterQuiz, clock, explain, MAX_SECONDS, MIN_SECONDS, newVoiceId, passage, verdict } from '@/logic/ownVoice';
import * as service from '@/services/ownVoice';
import { activeNarrator } from '@/services/voices';
import { useApp } from '@/store/app';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/services/ownVoice', () => ({
  ...jest.requireActual('@/services/ownVoice'),
  ownVoiceAvailable: jest.fn(() => true),
  uploadVoice: jest.fn(() => Promise.resolve({ ok: true })),
  deleteVoice: jest.fn(),
}));

const recorder = (globalThis as any).__recorder as { record: jest.Mock; stop: jest.Mock };
const s = () => useApp.getState();
const upload = service.uploadVoice as jest.Mock;
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const tick = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const text = (id: string) => screen.getByTestId(id).props.children;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  upload.mockResolvedValue({ ok: true });
  (requestRecordingPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
  s().reset();
  s().answer('name', 'Mickey');
  s().setStage('ownvoice');
  (service.deleteVoice as jest.Mock).mockClear();
  mockParams = {};
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('the rules', () => {
  it('writes a passage that greets the listener by name', () => {
    expect(passage('Mickey')).toMatch(/^Hi, it’s Mickey\./);
    expect(passage('  ')).toMatch(/^Hi, it’s me\./);
    expect(passage().split(' ').length).toBeGreaterThan(35);
  });

  it('needs a long enough sample', () => {
    expect(verdict(MIN_SECONDS - 1)).toBe('too_short');
    expect(verdict(MIN_SECONDS)).toBe('ok');
  });

  it('only offers the step when a voice studio is connected', () => {
    expect(afterQuiz(true)).toBe('ownvoice');
    expect(afterQuiz(false)).toBe('building');
  });

  it('names each sample privately, in a form the server accepts', () => {
    const a = newVoiceId();
    expect(a).toMatch(/^[a-z0-9]{20}$/);
    expect(newVoiceId()).not.toBe(a);
  });

  it('explains a refused sample kindly', () => {
    expect(explain('too_quiet')).toMatch(/closer/);
    expect(explain(undefined)).toMatch(/studio/);
    expect(clock(7)).toBe('0:07');
  });

  it('builds the upload and reads the reason a sample was refused', async () => {
    const req = service.buildVoiceUpload({ serverUrl: 'http://localhost:8787/', id: 'abc', audioBase64: 'QUJD', format: 'm4a' });
    expect(req.url).toBe('http://localhost:8787/voice');
    expect(JSON.parse(req.body)).toEqual({ id: 'abc', audio_base64: 'QUJD', format: 'm4a' });
    expect(await service.readUpload({ ok: true, status: 200, json: async () => ({}) })).toEqual({ ok: true });
    expect(await service.readUpload({ ok: false, status: 422, json: async () => ({ detail: 'too_quiet' }) })).toEqual({ ok: false, reason: 'too_quiet' });
    expect(await service.readUpload({ ok: false, status: 500, json: async () => ({}) })).toEqual({ ok: false });
  });
});

describe('the store', () => {
  it('reads in your own voice once it is saved, and goes back to a chosen narrator when it is deleted', () => {
    s().setOwnVoice('abcdefgh12345678');
    expect(s().voiceId).toBe('me');
    expect(activeNarrator(s()).id).toBe('me:abcdefgh12345678');
    expect(activeNarrator(s()).name).toBe('Your voice');
    s().completeOnboarding('2026-11-21');
    expect(s().voiceId).toBe('me');

    s().clearOwnVoice();
    expect(service.deleteVoice).toHaveBeenCalledWith('abcdefgh12345678');
    expect(s().ownVoice).toBeNull();
    expect(s().voiceId).toBe('aurora');
    expect(s().voiceAuto).toBe(true);
  });

  it('keeps the sample when another narrator is picked, replaces it on a new recording, and removes it with the account', () => {
    s().setOwnVoice('aaaaaaaa11111111');
    s().setVoice('isla');
    expect(s().ownVoice?.id).toBe('aaaaaaaa11111111');
    expect(activeNarrator(s()).id).toBe('isla');
    s().setOwnVoice('bbbbbbbb22222222');
    expect(service.deleteVoice).toHaveBeenCalledWith('aaaaaaaa11111111');
    s().reset();
    expect(service.deleteVoice).toHaveBeenCalledWith('bbbbbbbb22222222');
    expect(s().ownVoice).toBeNull();
  });
});

describe('recording during onboarding', () => {
  it('records, lets you keep it, and carries on to the next step in your own voice', async () => {
    await render(<OwnVoice />);
    expect(text('ownvoice-passage')).toMatch(/Mickey/);
    expect(screen.getByTestId('ownvoice-consent')).toBeTruthy();

    await press('ownvoice-record');
    expect(recorder.record).toHaveBeenCalled();
    expect(text('ownvoice-status')).toMatch(/keep reading/);

    // stopping too early does nothing
    await tick(3000);
    await press('ownvoice-record');
    expect(recorder.stop).not.toHaveBeenCalled();

    await tick((MIN_SECONDS - 3) * 1000);
    expect(text('ownvoice-status')).toMatch(/tap to finish/);
    await press('ownvoice-record');
    expect(recorder.stop).toHaveBeenCalled();

    await press('ownvoice-use');
    expect(upload).toHaveBeenCalledWith(expect.stringMatching(/^[a-z0-9]{20}$/), 'file://sample.m4a');
    expect(s().voiceId).toBe('me');
    expect(s().ownVoice?.id).toBe(upload.mock.calls[0][0]);
    expect(s().stage).toBe('building');
    expect(router.replace).toHaveBeenCalledWith('/building');
  });

  it('stops by itself at the longest length', async () => {
    await render(<OwnVoice />);
    await press('ownvoice-record');
    await tick(MAX_SECONDS * 1000);
    expect(recorder.stop).toHaveBeenCalled();
    expect(screen.getByTestId('ownvoice-use')).toBeTruthy();
  });

  it('can be skipped, leaving the voice chosen from the answers', async () => {
    await render(<OwnVoice />);
    await press('ownvoice-skip');
    expect(upload).not.toHaveBeenCalled();
    expect(s().ownVoice).toBeNull();
    expect(s().voiceAuto).toBe(true);
    expect(router.replace).toHaveBeenCalledWith('/building');
  });

  it('says so when the microphone is refused, and never records', async () => {
    (requestRecordingPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
    await render(<OwnVoice />);
    await press('ownvoice-record');
    expect(recorder.record).not.toHaveBeenCalled();
    expect(text('ownvoice-note')).toMatch(/microphone/);
    expect(screen.getByTestId('ownvoice-skip')).toBeTruthy();
    const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await press('ownvoice-settings');
    expect(settings).toHaveBeenCalled();
    (requestRecordingPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
    await press('ownvoice-record');
    expect(recorder.record).toHaveBeenCalled();
    expect(screen.queryByTestId('ownvoice-settings')).toBeNull();
  });

  it('asks for another take when the sample is too quiet, and keeps the take when the studio is unreachable', async () => {
    await render(<OwnVoice />);
    await press('ownvoice-record');
    await tick(MIN_SECONDS * 1000);
    await press('ownvoice-record');
    upload.mockResolvedValueOnce({ ok: false, reason: 'too_quiet' });
    await press('ownvoice-use');
    expect(text('ownvoice-note')).toMatch(/closer/);
    expect(s().ownVoice).toBeNull();
    expect(screen.getByTestId('ownvoice-record')).toBeTruthy();

    await press('ownvoice-record');
    await tick(MIN_SECONDS * 1000);
    await press('ownvoice-record');
    upload.mockResolvedValueOnce({ ok: false });
    await press('ownvoice-use');
    expect(text('ownvoice-note')).toMatch(/studio/);
    expect(screen.getByTestId('ownvoice-use')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('goes back to the questions', async () => {
    await render(<OwnVoice />);
    await press('back');
    expect(s().stage).toBe('quiz');
    expect(router.replace).toHaveBeenCalledWith('/quiz');
  });
});

describe('from voice settings', () => {
  it('offers recording, then shows your voice as the one in use', async () => {
    s().setStage('done');
    await render(<Voices />);
    await press('voice-record');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/ownvoice', params: { from: 'voices' } });
    await act(async () => { s().setOwnVoice('abcdefgh12345678'); });
    expect(screen.getByTestId('voice-me').props.accessibilityState.selected).toBe(true);
    expect(screen.queryByTestId('voice-record')).toBeNull();
  });

  it('returns to settings after saving instead of moving onboarding along', async () => {
    s().setStage('done');
    mockParams = { from: 'voices' };
    await render(<OwnVoice />);
    await press('ownvoice-record');
    await tick(MIN_SECONDS * 1000);
    await press('ownvoice-record');
    await press('ownvoice-use');
    expect(router.back).toHaveBeenCalled();
    expect(s().stage).toBe('done');
    expect(s().voiceId).toBe('me');
  });

  it('deletes your voice after asking, and falls back to a chosen narrator', async () => {
    s().setStage('done');
    s().setOwnVoice('abcdefgh12345678');
    await render(<Voices />);
    await press('voice-me-delete');
    expect(service.deleteVoice).not.toHaveBeenCalled();
    await press('voice-me-delete-yes');
    expect(service.deleteVoice).toHaveBeenCalledWith('abcdefgh12345678');
    expect(screen.queryByTestId('voice-me')).toBeNull();
    expect(s().voiceId).toBe('aurora');
  });
});
