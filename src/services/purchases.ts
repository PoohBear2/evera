import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';

import { FALLBACK_MONTHLY, FALLBACK_OFFER, FALLBACK_YEARLY, isOffer, Offer, offerFrom } from '@/logic/offer';
import { useApp } from '@/store/app';

/** Only product ids live in code. Prices and periods are read from the App Store (see usePlans). */
export const PLANS = { yearly: 'evera_yearly', monthly: 'evera_monthly', weekly: 'evera_weekly' };
export const ALL_PLANS: string[] = [PLANS.yearly, PLANS.monthly, PLANS.weekly];
export const PLAN = { id: PLANS.weekly };

/** The RevenueCat entitlement every plan unlocks. */
export const ENTITLEMENT = 'unlimited';
/** RevenueCat's public iOS SDK key. It is meant to ship inside the app; it cannot read or change account data. */
const SDK_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '';

export type PurchaseReason = 'cancelled' | 'pending' | 'unavailable' | 'failed';
export type PurchaseResult = { ok: boolean; reason?: PurchaseReason };

type Product = {
  identifier: string;
  price: number;
  priceString: string;
  currencyCode: string;
  subscriptionPeriod: string | null;
};
type Package = { product: Product };
type Customer = { entitlements: { active: Record<string, unknown> }; activeSubscriptions: string[] };
/** The part of RevenueCat's SDK this app uses. */
export type Store = {
  configure: (c: { apiKey: string }) => void;
  getOfferings: () => Promise<{ current: { availablePackages: Package[] } | null }>;
  purchasePackage: (p: any) => Promise<{ customerInfo: Customer }>;
  restorePurchases: () => Promise<Customer>;
  getCustomerInfo: () => Promise<Customer>;
  showManageSubscriptions?: () => Promise<void>;
};

let cached: Store | null | undefined;

/**
 * RevenueCat needs its native module and a key. Both are missing in Expo Go, on web and in tests;
 * everything below degrades instead of crashing.
 */
function rc(): Store | null {
  if (cached !== undefined) return cached;
  cached = null;
  try {
    if (SDK_KEY && Constants.executionEnvironment !== 'storeClient') {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require('react-native-purchases').default as Store;
      if (typeof mod?.configure === 'function') {
        mod.configure({ apiKey: SDK_KEY });
        cached = mod;
      }
    }
  } catch {
    cached = null;
  }
  return cached;
}

/** Only a development build without a store (Expo Go) may pretend; a release build never does. */
const canSimulate = () => __DEV__ && rc() === null;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function grant(startedAt?: number) {
  const s = useApp.getState();
  s.setEntitled(true, startedAt ?? s.subscribedAt ?? Date.now());
  s.setStage('done');
}

/** Our plans in RevenueCat's current offering. */
async function packages(store: Store): Promise<Package[]> {
  const offerings = await store.getOfferings();
  return (offerings?.current?.availablePackages ?? []).filter((p) => ALL_PLANS.includes(p?.product?.identifier));
}

/** "P1W", "P3M", "P1Y" as StoreKit and RevenueCat report billing periods. */
function isoPeriod(iso: string | null): { unit?: string; n?: number } {
  const m = /^P(\d+)([DWMY])$/.exec(iso ?? '');
  if (!m) return {};
  return { unit: { D: 'day', W: 'week', M: 'month', Y: 'year' }[m[2]], n: Number(m[1]) };
}

function asStoreProduct(p: Product) {
  const { unit, n } = isoPeriod(p.subscriptionPeriod);
  return {
    displayPrice: p.priceString,
    price: p.price,
    currency: p.currencyCode,
    subscriptionPeriodUnitIOS: unit,
    subscriptionPeriodNumberIOS: n,
  };
}

/** Subscribed if RevenueCat reports the entitlement, or (should the dashboard be misconfigured) any of our plans as active. */
const activePlanOf = (c: Customer | null | undefined) => c?.activeSubscriptions?.find((id) => ALL_PLANS.includes(id));
const isActive = (c: Customer | null | undefined) => !!c?.entitlements?.active?.[ENTITLEMENT] || !!activePlanOf(c);

/** RevenueCat error codes arrive as numeric strings; the readable name is in the message for older SDKs. */
export function reasonFor(e: unknown): PurchaseReason {
  const err = (e && typeof e === 'object' ? e : { code: e }) as { code?: unknown; userCancelled?: unknown; message?: unknown };
  const c = String(err.code ?? '').toLowerCase();
  if (err.userCancelled === true || c === '1' || c.includes('cancel')) return 'cancelled';
  if (c === '20' || c.includes('pending') || c.includes('deferred')) return 'pending';
  if (['2', '5', '10', '23', '35'].includes(c) || c.includes('unavailable') || c.includes('network') || c.includes('offline')) return 'unavailable';
  return 'failed';
}

export function explainPurchase(reason?: PurchaseReason): { title: string; body: string } | null {
  if (reason === 'cancelled') return null;
  if (reason === 'pending') return { title: 'Waiting for approval', body: 'Your purchase needs approval. Evera unlocks as soon as it goes through.' };
  if (reason === 'unavailable') return { title: 'App Store unavailable', body: 'We could not reach the App Store. Check your connection and try again.' };
  return { title: 'Purchase did not go through', body: 'Nothing was charged. Please try again.' };
}

const OFFER_KEY = 'evera-offers';
const PLAN_KEY = 'evera-plan';
let offers: Record<string, Offer> | null = null;
let activePlan: string | null = null;
const watchers = new Set<() => void>();
const tell = () => watchers.forEach((w) => w());

const FALLBACKS: Record<string, Offer> = { [PLANS.yearly]: FALLBACK_YEARLY, [PLANS.monthly]: FALLBACK_MONTHLY, [PLANS.weekly]: FALLBACK_OFFER };

function setActivePlan(id: unknown) {
  if (typeof id !== 'string' || !ALL_PLANS.includes(id) || id === activePlan) return;
  activePlan = id;
  AsyncStorage.setItem(PLAN_KEY, id).catch(() => {});
  tell();
}

/**
 * Every plan's current terms from the App Store for this storefront, delivered through RevenueCat's
 * current offering: price and billing period. Change them in App Store Connect
 * and the app follows without an update. The last answer is kept on the device so the right
 * prices show instantly next time.
 */
export async function loadOffers(): Promise<Record<string, Offer> | null> {
  const store = rc();
  if (!store) return null;
  try {
    const fresh: Record<string, Offer> = {};
    for (const pkg of await packages(store)) {
      const o = offerFrom(asStoreProduct(pkg.product));
      if (o) fresh[pkg.product.identifier] = o;
    }
    if (!Object.keys(fresh).length) return null;
    offers = fresh;
    tell();
    AsyncStorage.setItem(OFFER_KEY, JSON.stringify(fresh)).catch(() => {});
    return fresh;
  } catch {
    return null;
  }
}

export const loadOffer = async (id: string = PLAN.id): Promise<Offer | null> => (await loadOffers())?.[id] ?? null;

async function recall() {
  try {
    const [raw, plan] = await Promise.all([AsyncStorage.getItem(OFFER_KEY), AsyncStorage.getItem(PLAN_KEY)]);
    const saved = raw ? JSON.parse(raw) : null;
    if (!offers && saved && typeof saved === 'object') {
      const ok = Object.fromEntries(Object.entries(saved).filter(([id, o]) => ALL_PLANS.includes(id) && isOffer(o))) as Record<string, Offer>;
      if (Object.keys(ok).length) offers = ok;
    }
    if (!activePlan && plan && ALL_PLANS.includes(plan)) activePlan = plan;
    tell();
  } catch {
    // nothing saved yet
  }
}

/** The terms of the plan this person is on (weekly until we know otherwise). */
export const currentOffer = (id: string = activePlan ?? PLAN.id): Offer => offers?.[id] ?? FALLBACKS[id] ?? FALLBACK_OFFER;

export type PlanOffer = { id: string; offer: Offer };

/** Plans on sale, longest first. Only what the App Store returned; the built-in list shows just until it answers. */
export const currentPlans = (): PlanOffer[] => ALL_PLANS.filter((id) => (offers ?? FALLBACKS)[id]).map((id) => ({ id, offer: (offers ?? FALLBACKS)[id] }));

function useStoreTerms() {
  const [, bump] = useState(0);
  useEffect(() => {
    const w = () => bump((n) => n + 1);
    watchers.add(w);
    (async () => {
      if (!offers) await recall();
      await loadOffers();
    })();
    return () => {
      watchers.delete(w);
    };
  }, []);
}

/** Live terms of the subscriber's own plan, for any screen that shows them. */
export function useOffer(): Offer {
  useStoreTerms();
  return currentOffer();
}

/**
 * True once the prices on hand are the App Store's own: fresh, or saved from its last answer. A release
 * build never sells against the built-in list; only a development build without a store may show it.
 */
export const termsKnown = () => offers !== null || canSimulate();

/** Live list of plans for the paywall, and whether their prices may be shown yet. */
export function usePlans(): { plans: PlanOffer[]; known: boolean } {
  useStoreTerms();
  return { plans: currentPlans(), known: termsKnown() };
}

export async function subscribe(planId: string = PLAN.id): Promise<PurchaseResult> {
  const store = rc();
  if (!store) {
    if (!canSimulate()) return { ok: false, reason: 'unavailable' };
    await wait(700);
    setActivePlan(planId);
    grant(Date.now());
    return { ok: true };
  }
  let pkg: Package | undefined;
  try {
    pkg = (await packages(store)).find((p) => p.product.identifier === planId);
  } catch {
    pkg = undefined;
  }
  if (!pkg) return { ok: false, reason: 'unavailable' };
  try {
    const { customerInfo } = await store.purchasePackage(pkg);
    // The App Store has taken the order but a parent or the bank still has to approve it.
    if (!isActive(customerInfo)) return { ok: false, reason: 'pending' };
    setActivePlan(activePlanOf(customerInfo) ?? planId);
    grant(Date.now());
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: reasonFor(e) };
  }
}

export async function restorePurchases(): Promise<PurchaseResult> {
  const store = rc();
  if (!store) {
    if (!canSimulate()) return { ok: false, reason: 'unavailable' };
    await wait(700);
    const had = useApp.getState().subscribedAt !== null;
    if (had) grant();
    return { ok: had };
  }
  try {
    const info = await store.restorePurchases();
    const active = isActive(info);
    if (active) {
      setActivePlan(activePlanOf(info));
      grant();
    }
    return { ok: active };
  } catch (e) {
    return { ok: false, reason: reasonFor(e) };
  }
}

/**
 * Asks RevenueCat whether the subscription is still active and updates access to match.
 * Runs at launch, so an expired or refunded subscription stops unlocking the app, and a
 * purchase made on another device unlocks this one. Leaves access alone when the store
 * cannot be reached.
 */
export async function syncEntitlement(): Promise<'active' | 'inactive' | 'unknown'> {
  const store = rc();
  if (!store) return 'unknown';
  try {
    const info = await store.getCustomerInfo();
    const active = isActive(info);
    if (active) setActivePlan(activePlanOf(info));
    const s = useApp.getState();
    if (active && !s.entitled) s.setEntitled(true, s.subscribedAt ?? Date.now());
    if (!active && s.entitled) s.setEntitled(false);
    return active ? 'active' : 'inactive';
  } catch {
    return 'unknown';
  }
}

export async function manageSubscription() {
  const store = rc();
  try {
    if (store?.showManageSubscriptions) return await store.showManageSubscriptions();
  } catch {
    // fall through to the web link
  }
  await Linking.openURL('https://apps.apple.com/account/subscriptions').catch(() => {});
}

/** Development only: clears access but remembers a purchase existed, so Restore can find it. */
export function cancelSubscription() {
  useApp.getState().setEntitled(false);
}

/** Test seam. */
export function __setStore(store: Store | null | undefined) {
  cached = store;
  offers = null;
  activePlan = null;
}
