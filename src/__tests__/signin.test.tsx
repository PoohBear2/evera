import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';

import SignIn from '@/app/signin';
import { cleanCode, codeComplete, mask, methodLabel, normalizeEmail, normalizePhone, resendIn, toContact } from '@/logic/contact';
import { buildSendRequest, buildVerifyRequest, DEV_CODE, explainOtp, otpMode } from '@/services/otp';
import { useApp } from '@/store/app';

jest.mock('expo-router', () => ({ router: { replace: jest.fn(), push: jest.fn(), back: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const s = () => useApp.getState();
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const type = async (id: string, text: string) => { await act(async () => { fireEvent.changeText(screen.getByTestId(id), text); }); };

beforeEach(() => { jest.clearAllMocks(); s().reset(); });

describe('contacts and codes', () => {
  it('reads phone numbers the way people type them', () => {
    expect(normalizePhone('(415) 555-0123')).toBe('+14155550123');
    expect(normalizePhone('1 415 555 0123')).toBe('+14155550123');
    expect(normalizePhone('+44 7911 123456')).toBe('+447911123456');
    expect(normalizePhone('0044 7911 123456')).toBe('+447911123456');
    expect(normalizePhone('555-0123')).toBeNull();
    expect(normalizePhone('hello')).toBeNull();
  });

  it('reads emails and refuses things that are not', () => {
    expect(normalizeEmail('  Mickey@Example.com ')).toBe('mickey@example.com');
    expect(normalizeEmail('mickey@')).toBeNull();
    expect(toContact('email', 'nope')).toBeNull();
    expect(toContact('phone', '4155550123')).toEqual({ kind: 'phone', value: '+14155550123' });
  });

  it('keeps codes to six digits and hides most of where they were sent', () => {
    expect(cleanCode('12 34-56 78')).toBe('123456');
    expect(codeComplete('12345')).toBe(false);
    expect(mask({ kind: 'phone', value: '+14155550123' })).toBe('••• 0123');
    expect(mask({ kind: 'email', value: 'mickey@example.com' })).toBe('m•••@example.com');
    expect(resendIn(0, 10_000)).toBe(20);
    expect(resendIn(0, 60_000)).toBe(0);
    expect(methodLabel('phone', '••• 0123')).toBe('Signed in with phone ••• 0123');
    expect(methodLabel('apple')).toBe('Signed in with Apple');
  });

  it('asks the backend for a text or an email code, and checks it', () => {
    const o = { url: 'https://x.supabase.co/', key: 'anon' };
    const sms = buildSendRequest({ ...o, contact: { kind: 'phone', value: '+14155550123' } });
    expect(sms.url).toBe('https://x.supabase.co/auth/v1/otp');
    expect(JSON.parse(sms.body)).toEqual({ phone: '+14155550123', channel: 'sms', create_user: true });
    expect(sms.headers.apikey).toBe('anon');
    expect(JSON.parse(buildSendRequest({ ...o, contact: { kind: 'email', value: 'a@b.co' } }).body)).toEqual({ email: 'a@b.co', create_user: true });
    const v = buildVerifyRequest({ ...o, contact: { kind: 'email', value: 'a@b.co' }, code: '123456' });
    expect(v.url).toBe('https://x.supabase.co/auth/v1/verify');
    expect(JSON.parse(v.body)).toEqual({ type: 'email', email: 'a@b.co', token: '123456' });
    expect(explainOtp('wrong_code')).toMatch(/did not match/);
  });
});

describe('the sign-in screen', () => {
  it('offers Apple, phone and email', async () => {
    expect(otpMode()).toBe('dev');
    await render(<SignIn />);
    expect(screen.getByTestId('signin-apple')).toBeTruthy();
    expect(screen.getByTestId('signin-phone')).toBeTruthy();
    expect(screen.getByTestId('signin-email')).toBeTruthy();
  });

  it('signs in with a phone number and a code', async () => {
    await render(<SignIn />);
    await press('signin-phone');
    await type('signin-contact', '415 555');
    await press('signin-send');
    expect(screen.getByTestId('signin-note').props.children).toMatch(/full phone number/);

    await type('signin-contact', '(415) 555-0123');
    await press('signin-send');
    expect(screen.getByTestId('signin-code')).toBeTruthy();

    await type('signin-code', '111111');
    expect(screen.getByTestId('signin-note').props.children).toMatch(/did not match/);
    expect(s().signedIn).toBe(false);

    await type('signin-code', DEV_CODE);
    expect(s().signedIn).toBe(true);
    expect(s().signInMethod).toBe('phone');
    expect(s().accountLabel).toBe('••• 0123');
    expect(s().signInPromptSeen).toBe(true);
    expect(router.back).toHaveBeenCalled();
  });

  it('signs in with email, and signing in alone never unlocks the app', async () => {
    s().setEntitled(true, 1_700_000_000_000);
    s().setEntitled(false);
    s().setStage('done');
    await render(<SignIn />);
    await press('signin-email');
    await type('signin-contact', 'Mickey@Example.com');
    await press('signin-send');
    await type('signin-code', DEV_CODE);
    expect(s().signInMethod).toBe('email');
    expect(s().accountLabel).toBe('m•••@example.com');
    expect(s().entitled).toBe(false);
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.back).toHaveBeenCalled();
  });

  it('steps back through the flow, and signing out clears the account', async () => {
    await render(<SignIn />);
    await press('signin-email');
    await press('back');
    expect(screen.getByTestId('signin-phone')).toBeTruthy();
    await press('back');
    expect(router.back).toHaveBeenCalled();
    s().setSignedIn('u1', 'email', 'm•••@example.com');
    s().setSignedIn(null);
    expect(s().signInMethod).toBeNull();
    expect(s().accountLabel).toBeNull();
  });
});
