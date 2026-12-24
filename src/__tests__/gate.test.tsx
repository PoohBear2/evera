import { act, renderRouter, screen } from 'expo-router/testing-library';
import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { AppState, Text } from 'react-native';

import RootLayout, { ENTITLEMENT_WAIT_MS } from '@/app/_layout';
import Index from '@/app/index';
import NotFound from '@/app/+not-found';
import TabsLayout from '@/app/(tabs)/_layout';
import { __setStore, ENTITLEMENT, PLAN } from '@/services/purchases';
import { useApp } from '@/store/app';

jest.mock('expo-font', () => ({ useFonts: () => [true], isLoaded: () => true, loadAsync: jest.fn() }));
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(() => Promise.resolve()), hideAsync: jest.fn(() => Promise.resolve()) }));

/**
 * The real root layout, index redirect and tab layout, with stand-in screens. What is under test is the
 * gate itself: which routes exist for whom, wherever the link that opened the app points.
 */
const page = (name: string) => function Page() { return <Text testID={`screen-${name}`}>{name}</Text>; };
const ROUTES = {
  _layout: RootLayout,
  index: Index,
  welcome: page('welcome'), referral: page('referral'), quiz: page('quiz'), ownvoice: page('ownvoice'), building: page('building'),
  paywall: page('paywall'),
  '(tabs)/_layout': TabsLayout,
  '(tabs)/index': page('home'), '(tabs)/library': page('library'), '(tabs)/daily': page('daily'), '(tabs)/profile': page('profile'),
  'story/[id]': page('story'), 'set/[id]': page('set'), 'playlist/[id]': page('playlist'),
  challenge: page('challenge'), desires: page('desires'), voices: page('voices'), settings: page('settings'),
  signin: page('signin'), 'legal/[doc]': page('legal'), '+not-found': NotFound,
};
const APP_LINKS = ['/(tabs)', '/library', '/daily', '/profile', '/story/foryou_love_0', '/set/set_1', '/playlist/favorites', '/challenge', '/desires', '/voices', '/settings'];
const ONBOARDING_LINKS = ['/welcome', '/referral', '/quiz', '/building'];

const s = () => useApp.getState();
const subscribed = { entitlements: { active: { [ENTITLEMENT]: {} } }, activeSubscriptions: [PLAN.id] };
const nobody = { entitlements: { active: {} }, activeSubscriptions: [] };
const storeSaying = (getCustomerInfo: () => Promise<any>): any => ({
  configure: jest.fn(), getOfferings: jest.fn(async () => ({ current: null })), purchasePackage: jest.fn(), restorePurchases: jest.fn(), getCustomerInfo: jest.fn(getCustomerInfo),
});
const finishOnboarding = () => { s().answer('name', 'Mickey'); s().completeOnboarding('2026-11-21'); };
let last: { unmount: () => unknown } | null = null;
/** A cold launch from this link. Any earlier launch in the same test is torn down first, as a relaunch would. */
const open = async (initialUrl: string) => {
  await last?.unmount();
  const app = await renderRouter(ROUTES, { initialUrl });
  last = app;
  await act(async () => {});
  return app;
};

beforeEach(() => { s().reset(); __setStore(null); last = null; });
afterEach(() => { jest.useRealTimers(); __setStore(undefined); });

describe('not onboarded', () => {
  it('starts at the welcome screen', async () => {
    const app = await open('/');
    expect(app.getPathname()).toBe('/welcome');
  });

  it.each([...APP_LINKS, '/paywall'])('a link to %s lands in onboarding instead', async (link) => {
    const app = await open(link);
    expect(app.getPathname()).toBe('/welcome');
    expect(screen.getByTestId('screen-welcome')).toBeTruthy();
  });

  it('a link to nowhere lands in onboarding too', async () => {
    expect((await open('/no/such/page')).getPathname()).toBe('/welcome');
  });

  it('comes back to the question it was on after a relaunch, and cannot reach the app from there', async () => {
    s().setStage('quiz');
    expect((await open('/')).getPathname()).toBe('/quiz');
    expect((await open('/story/foryou_love_0')).getPathname()).toBe('/quiz');
  });

  it('still does onboarding first when a subscription from another device is found', async () => {
    __setStore(storeSaying(async () => subscribed));
    const app = await open('/(tabs)');
    expect(s().entitled).toBe(true);
    expect(app.getPathname()).toBe('/welcome');
  });
});

describe('onboarded, not entitled', () => {
  beforeEach(finishOnboarding);

  it('lands on the paywall', async () => {
    const app = await open('/');
    expect(app.getPathname()).toBe('/paywall');
    expect(screen.getByTestId('screen-paywall')).toBeTruthy();
  });

  it.each([...APP_LINKS, ...ONBOARDING_LINKS, '/ownvoice', '/ownvoice?from=voices'])('a link to %s lands on the paywall instead', async (link) => {
    const app = await open(link);
    expect(app.getPathname()).toBe('/paywall');
    expect(screen.queryByTestId('screen-home')).toBeNull();
  });

  it('has nothing behind the paywall to go back to', async () => {
    const app = await open('/story/foryou_love_0');
    expect(app.getPathname()).toBe('/paywall');
    const { router } = jest.requireActual('expo-router');
    expect(router.canGoBack()).toBe(false);
    await act(async () => { router.navigate('/(tabs)'); });
    expect(app.getPathname()).toBe('/paywall');
    await act(async () => { router.replace('/settings'); });
    expect(app.getPathname()).toBe('/paywall');
  });

  it('keeps the legal pages and sign-in reachable, and signing in changes nothing', async () => {
    expect((await open('/legal/terms')).getPathname()).toBe('/legal/terms');
    expect((await open('/legal/privacy')).getPathname()).toBe('/legal/privacy');
    expect((await open('/signin')).getPathname()).toBe('/signin');
  });

  it('is where an existing install that never subscribed lands, whatever stage it had reached', async () => {
    s().setStage('done');
    expect((await open('/')).getPathname()).toBe('/paywall');
    expect((await open('/(tabs)')).getPathname()).toBe('/paywall');
  });

  it('opens the app the moment the App Store confirms a purchase', async () => {
    const app = await open('/');
    expect(app.getPathname()).toBe('/paywall');
    await act(async () => { s().setEntitled(true, 1); });
    expect(app.getPathname()).toBe('/');
    expect(screen.getByTestId('screen-home')).toBeTruthy();
  });
});

describe('entitled', () => {
  beforeEach(() => { finishOnboarding(); s().setEntitled(true, 1); });

  it('opens the app', async () => {
    const app = await open('/');
    expect(app.getPathname()).toBe('/');
    expect(screen.getByTestId('screen-home')).toBeTruthy();
  });

  it('follows a link into the app', async () => {
    expect((await open('/story/foryou_love_0')).getPathname()).toBe('/story/foryou_love_0');
    expect((await open('/settings')).getPathname()).toBe('/settings');
  });

  it.each(['/paywall', ...ONBOARDING_LINKS])('never sees %s again', async (link) => {
    const app = await open(link);
    expect(app.getPathname()).toBe('/');
    expect(screen.getByTestId('screen-home')).toBeTruthy();
  });
});

describe('lapsed', () => {
  beforeEach(() => { finishOnboarding(); s().setEntitled(true, 1); s().setStage('done'); });

  it('is sent to the paywall at launch when the App Store says the subscription ended', async () => {
    __setStore(storeSaying(async () => nobody));
    const app = await open('/story/foryou_love_0');
    expect(s().entitled).toBe(false);
    expect(app.getPathname()).toBe('/paywall');
    expect(screen.queryByTestId('screen-story')).toBeNull();
  });

  it('is sent to the paywall from inside the app when it lapses in the background', async () => {
    const listeners: ((state: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (state: string) => void) => { listeners.push(fn); return { remove: jest.fn() }; }) as any);
    const info = jest.fn(async () => subscribed as any);
    __setStore(storeSaying(info));
    const app = await open('/settings');
    expect(app.getPathname()).toBe('/settings');
    info.mockImplementation(async () => nobody);
    await act(async () => { listeners.forEach((fn) => fn('active')); });
    await act(async () => {});
    expect(s().entitled).toBe(false);
    expect(app.getPathname()).toBe('/paywall');
    expect(screen.queryByTestId('screen-settings')).toBeNull();
    jest.restoreAllMocks();
  });

  it('gets back in after resubscribing', async () => {
    __setStore(storeSaying(async () => nobody));
    const app = await open('/');
    expect(app.getPathname()).toBe('/paywall');
    await act(async () => { s().setEntitled(true); });
    expect(screen.getByTestId('screen-home')).toBeTruthy();
  });
});

describe('while the App Store is answering at launch', () => {
  beforeEach(() => { finishOnboarding(); s().setStage('done'); });

  it('shows nothing, not the paywall, to a subscriber whose saved state is out of date', async () => {
    let answer: (info: any) => void = () => {};
    __setStore(storeSaying(() => new Promise((resolve) => { answer = resolve; })));
    const app = await open('/');
    expect(screen.queryByTestId('screen-paywall')).toBeNull();
    expect(screen.queryByTestId('screen-home')).toBeNull();
    await act(async () => { answer(subscribed); });
    expect(screen.queryByTestId('screen-paywall')).toBeNull();
    expect(screen.getByTestId('screen-home')).toBeTruthy();
    expect(app.getPathname()).toBe('/');
  });

  it('shows nothing, not the app, to someone whose subscription has lapsed', async () => {
    s().setEntitled(true, 1);
    let answer: (info: any) => void = () => {};
    __setStore(storeSaying(() => new Promise((resolve) => { answer = resolve; })));
    const app = await open('/');
    expect(screen.queryByTestId('screen-home')).toBeNull();
    await act(async () => { answer(nobody); });
    expect(screen.queryByTestId('screen-home')).toBeNull();
    expect(app.getPathname()).toBe('/paywall');
  });

  it('lets a subscriber in on the saved entitlement when the store cannot be reached', async () => {
    s().setEntitled(true, 1);
    __setStore(storeSaying(async () => { throw new Error('offline'); }));
    const app = await open('/');
    expect(s().entitled).toBe(true);
    expect(app.getPathname()).toBe('/');
    expect(screen.getByTestId('screen-home')).toBeTruthy();
  });

  it('keeps a non-subscriber at the paywall when the store cannot be reached', async () => {
    __setStore(storeSaying(async () => { throw new Error('offline'); }));
    expect((await open('/(tabs)')).getPathname()).toBe('/paywall');
  });

  it('stops waiting for a store that never answers and uses the saved entitlement', async () => {
    jest.useFakeTimers();
    s().setEntitled(true, 1);
    __setStore(storeSaying(() => new Promise(() => {})));
    await renderRouter(ROUTES, { initialUrl: '/' });
    expect(screen.queryByTestId('screen-home')).toBeNull();
    await act(async () => { jest.advanceTimersByTime(ENTITLEMENT_WAIT_MS + 10); });
    expect(screen.getByTestId('screen-home')).toBeTruthy();
  });

  it('does not make someone in onboarding wait for the store', async () => {
    s().reset();
    __setStore(storeSaying(() => new Promise(() => {})));
    await renderRouter(ROUTES, { initialUrl: '/' });
    expect(screen.getByTestId('screen-welcome')).toBeTruthy();
  });
});

describe('the route table', () => {
  it('names every screen file in the root layout, so a new screen cannot ship outside the gate by accident', () => {
    const dir = path.join(__dirname, '..', 'app');
    const files = fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      if (e.name.startsWith('_')) return [];
      if (!e.isDirectory()) return [e.name.replace(/\.tsx$/, '')];
      if (e.name.startsWith('(')) return [e.name];
      return fs.readdirSync(path.join(dir, e.name)).map((f) => `${e.name}/${f.replace(/\.tsx$/, '')}`);
    });
    const layout = fs.readFileSync(path.join(dir, '_layout.tsx'), 'utf8');
    const named = [...layout.matchAll(/<Stack\.Screen name="([^"]+)"/g)].map((m) => m[1]);
    expect(named.sort()).toEqual(files.sort());
    expect(Object.keys(ROUTES).filter((r) => !r.startsWith('(tabs)/') && r !== '_layout').concat('(tabs)').sort()).toEqual(files.sort());
  });
});
