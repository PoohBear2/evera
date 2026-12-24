import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { setAudioModeAsync } from 'expo-audio';
import React, { useState } from 'react';

import { __setDictation, canDictate } from '@/services/dictation';
import { Field } from '@/ui/kit';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

/** Stands in for the phone's recogniser: the test decides what it hears. */
const makePhone = (over: Record<string, unknown> = {}) => {
  const heard = new Map<string, Set<(e: any) => void>>();
  const say = (name: string, e: any = {}) => act(async () => { [...(heard.get(name) ?? [])].forEach((cb) => cb(e)); });
  const module = {
    requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
    supportsOnDeviceRecognition: jest.fn(() => true),
    start: jest.fn(), stop: jest.fn(), abort: jest.fn(),
    addListener: jest.fn((name: string, cb: (e: any) => void) => {
      if (!heard.has(name)) heard.set(name, new Set());
      heard.get(name)!.add(cb);
      return { remove: () => heard.get(name)!.delete(cb) };
    }),
    ...over,
  };
  __setDictation({ ExpoSpeechRecognitionModule: module } as any);
  return { module, say, listeners: () => [...heard.values()].reduce((n, s) => n + s.size, 0) };
};
const words = (transcript: string, isFinal = false) => ({ results: [{ transcript }], isFinal });
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };

const sent = jest.fn();
function Wish() {
  const [text, setText] = useState('');
  return <Field testID="wish" voice value={text} onChangeText={setText} onSubmit={sent} canSubmit={!!text} maxLength={60} />;
}

beforeEach(() => { sent.mockClear(); (setAudioModeAsync as jest.Mock).mockClear(); });
afterEach(() => __setDictation(undefined));

describe('talking to Evera', () => {
  it('writes down what is said, then sends it like anything typed', async () => {
    const phone = makePhone();
    await render(<Wish />);
    await press('wish-mic');
    expect(phone.module.start).toHaveBeenCalledWith(expect.objectContaining({ interimResults: true, requiresOnDeviceRecognition: true }));
    expect(screen.getByTestId('listen-words').props.children).toBe('I’m listening');
    await phone.say('result', words('a house'));
    await phone.say('result', words('a house by the sea', true));
    expect(screen.getByTestId('listen-words').props.children).toBe('a house by the sea');
    await press('listen-done');
    expect(phone.module.stop).toHaveBeenCalled();
    await phone.say('end');
    expect(screen.getByTestId('wish').props.value).toBe('a house by the sea');
    // The microphone took over the phone's sound; playback has to be handed back or memories go quiet.
    expect(setAudioModeAsync).toHaveBeenLastCalledWith(expect.objectContaining({ playsInSilentMode: true, allowsRecording: false }));
    expect(phone.listeners()).toBe(0);
    await press('wish-send');
    expect(sent).toHaveBeenCalledWith('a house by the sea');
  });

  it('keeps every phrase when the phone splits speech into pieces', async () => {
    const phone = makePhone();
    await render(<Wish />);
    await press('wish-mic');
    await phone.say('result', words('I live in Paris', true));
    await phone.say('result', words('with my dog', true));
    expect(screen.getByTestId('listen-words').props.children).toBe('I live in Paris with my dog');
  });

  it('is kind when it hears nothing, and listens again', async () => {
    const phone = makePhone();
    await render(<Wish />);
    await press('wish-mic');
    await phone.say('error', { error: 'no-speech' });
    await phone.say('end');
    expect(screen.getByTestId('listen-words').props.children).toMatch(/Take your time/);
    await press('listen-again');
    expect(phone.module.start).toHaveBeenCalledTimes(2);
  });

  it('points to Settings when the microphone is switched off', async () => {
    makePhone({ requestPermissionsAsync: jest.fn(async () => ({ granted: false })) });
    await render(<Wish />);
    await press('wish-mic');
    expect(screen.getByTestId('listen-words').props.children).toMatch(/Settings/);
    expect(screen.getByTestId('listen-settings')).toBeTruthy();
  });

  it('falls back to the phone’s online recogniser when the offline one is missing', async () => {
    const phone = makePhone();
    await render(<Wish />);
    await press('wish-mic');
    await phone.say('error', { error: 'language-not-supported' });
    await phone.say('end');
    expect(phone.module.start).toHaveBeenLastCalledWith(expect.objectContaining({ requiresOnDeviceRecognition: false }));
    await phone.say('result', words('a calm morning', true));
    await phone.say('end');
    expect(screen.getByTestId('wish').props.value).toBe('a calm morning');
  });

  it('stops listening the moment it is closed', async () => {
    const phone = makePhone();
    await render(<Wish />);
    await press('wish-mic');
    await press('listen-close');
    expect(phone.module.abort).toHaveBeenCalled();
    expect(phone.listeners()).toBe(0);
  });

  it('shows no microphone on a phone that cannot listen', async () => {
    __setDictation(null);
    await render(<Wish />);
    expect(canDictate()).toBe(false);
    expect(screen.queryByTestId('wish-mic')).toBeNull();
    expect(screen.getByTestId('wish-send')).toBeTruthy();
  });
});
