import { discount, FALLBACK_MONTHLY, FALLBACK_OFFER, FALLBACK_YEARLY, perWeek, planName, saving, offerFrom, priceLine, subscriptionLine, termsLine } from '@/logic/offer';
import { __setStore, currentOffer, currentPlans, ENTITLEMENT, loadOffers, explainPurchase, loadOffer, PLAN, reasonFor, restorePurchases, subscribe, syncEntitlement } from '@/services/purchases';
import { useApp } from '@/store/app';

const product = (identifier: string, priceString: string, price: number, subscriptionPeriod: string, currencyCode = 'EUR', introPrice: any = { price: 0, cycles: 1, periodUnit: 'WEEK', periodNumberOfUnits: 1 }) => ({ identifier, priceString, price, currencyCode, subscriptionPeriod, introPrice });
const subscribed = (id = PLAN.id) => ({ entitlements: { active: { [ENTITLEMENT]: {} } }, activeSubscriptions: [id] });
const nobody = { entitlements: { active: {} }, activeSubscriptions: [] };

function fakeStore(over: Record<string, any> = {}) {
  const store: any = {
    configure: jest.fn(),
    getOfferings: jest.fn(async () => ({ current: { availablePackages: [{ product: product(PLAN.id, '€6.99', 6.99, 'P1W') }] } })),
    purchasePackage: jest.fn(async (pkg: any) => ({ customerInfo: subscribed(pkg.product.identifier) })),
    restorePurchases: jest.fn(async () => subscribed()),
    getCustomerInfo: jest.fn(async () => subscribed()),
    showManageSubscriptions: jest.fn(async () => {}),
    ...over,
  };
  return store;
}

beforeEach(() => {
  useApp.getState().reset();
});
afterAll(() => __setStore(undefined));

describe('App Store purchases through RevenueCat', () => {
  it('unlocks the app only after RevenueCat confirms the purchase', async () => {
    const store = fakeStore();
    __setStore(store);
    const res = await subscribe();
    expect(res).toEqual({ ok: true });
    expect(store.purchasePackage.mock.calls[0][0].product.identifier).toBe('evera_weekly');
    expect(useApp.getState().entitled).toBe(true);
    expect(useApp.getState().stage).toBe('done');
  });

  it('stays locked and silent when the buyer cancels the sheet', async () => {
    __setStore(fakeStore({ purchasePackage: jest.fn(async () => { throw { code: '1', userCancelled: true }; }) }));
    const res = await subscribe();
    expect(res).toEqual({ ok: false, reason: 'cancelled' });
    expect(useApp.getState().entitled).toBe(false);
    expect(explainPurchase(res.reason)).toBeNull();
  });

  it('reports a failed purchase without unlocking', async () => {
    __setStore(fakeStore({ purchasePackage: jest.fn(async () => { throw { code: '3', message: 'The purchase was invalid' }; }) }));
    const res = await subscribe();
    expect(res).toEqual({ ok: false, reason: 'failed' });
    expect(useApp.getState().entitled).toBe(false);
    expect(explainPurchase(res.reason)?.title).toBe('Purchase did not go through');
  });

  it('does not unlock while a purchase is waiting for approval', async () => {
    __setStore(fakeStore({ purchasePackage: jest.fn(async () => { throw { code: '20' }; }) }));
    expect(await subscribe()).toEqual({ ok: false, reason: 'pending' });
    __setStore(fakeStore({ purchasePackage: jest.fn(async () => ({ customerInfo: nobody })) }));
    expect(await subscribe()).toEqual({ ok: false, reason: 'pending' });
    expect(useApp.getState().entitled).toBe(false);
  });

  it('says the store is unavailable when the product cannot be loaded', async () => {
    __setStore(fakeStore({ getOfferings: jest.fn(async () => ({ current: null })) }));
    expect(await subscribe()).toEqual({ ok: false, reason: 'unavailable' });
    __setStore(fakeStore({ getOfferings: jest.fn(async () => { throw new Error('no store'); }) }));
    expect(await subscribe()).toEqual({ ok: false, reason: 'unavailable' });
  });

  it('restores only when RevenueCat reports an active subscription', async () => {
    __setStore(fakeStore());
    expect(await restorePurchases()).toEqual({ ok: true });
    expect(useApp.getState().entitled).toBe(true);
    useApp.getState().reset();
    __setStore(fakeStore({ restorePurchases: jest.fn(async () => nobody) }));
    expect(await restorePurchases()).toEqual({ ok: false });
    expect(useApp.getState().entitled).toBe(false);
  });

  it('locks the app at launch when the subscription has lapsed, and unlocks one bought elsewhere', async () => {
    useApp.getState().setEntitled(true, 1);
    __setStore(fakeStore({ getCustomerInfo: jest.fn(async () => nobody) }));
    expect(await syncEntitlement()).toBe('inactive');
    expect(useApp.getState().entitled).toBe(false);
    __setStore(fakeStore());
    expect(await syncEntitlement()).toBe('active');
    expect(useApp.getState().entitled).toBe(true);
  });

  it('still unlocks a paid plan if the entitlement was not attached in the dashboard', async () => {
    __setStore(fakeStore({ getCustomerInfo: jest.fn(async () => ({ entitlements: { active: {} }, activeSubscriptions: ['evera_yearly'] })) }));
    expect(await syncEntitlement()).toBe('active');
    __setStore(fakeStore({ getCustomerInfo: jest.fn(async () => ({ entitlements: { active: {} }, activeSubscriptions: ['someone_elses_product'] })) }));
    expect(await syncEntitlement()).toBe('inactive');
  });

  it('leaves access alone when RevenueCat cannot be reached', async () => {
    useApp.getState().setEntitled(true, 1);
    __setStore(fakeStore({ getCustomerInfo: jest.fn(async () => { throw new Error('offline'); }) }));
    expect(await syncEntitlement()).toBe('unknown');
    expect(useApp.getState().entitled).toBe(true);
  });

  it('reads price and period from the store, never a trial, and falls back only when it cannot', async () => {
    __setStore(fakeStore());
    expect(currentOffer()).toEqual(FALLBACK_OFFER);
    expect(await loadOffer()).toEqual({ price: '€6.99', period: 'week', periodCount: 1, amount: 6.99, currency: 'EUR' });
    expect(currentOffer().price).toBe('€6.99');
    __setStore(null);
    expect(await loadOffer()).toBeNull();
    expect(currentOffer()).toEqual(FALLBACK_OFFER);
  });

  it('follows whatever is configured in App Store Connect', () => {
    const monthly = offerFrom({ displayPrice: '$12.99', subscriptionPeriodUnitIOS: 'month', subscriptionPeriodNumberIOS: '1' })!;
    expect(monthly).toEqual({ price: '$12.99', period: 'month', periodCount: 1 });
    expect(termsLine(monthly)).toBe('$12.99 per month, renewing automatically until you cancel.');

    const sevenDays = offerFrom({ displayPrice: '$4.99', subscriptionPeriodUnitIOS: 'day', subscriptionPeriodNumberIOS: 7 })!;
    expect(sevenDays).toEqual({ price: '$4.99', period: 'week', periodCount: 1 });
    expect(termsLine(sevenDays)).toBe('$4.99 per week, renewing automatically until you cancel.');

    const quarterly = offerFrom({ displayPrice: '€19.99', subscriptionPeriodUnitIOS: 'month', subscriptionPeriodNumberIOS: '3' })!;
    expect(priceLine(quarterly)).toBe('€19.99 every 3 months');
    expect(subscriptionLine(0, quarterly)).toBe('Evera Unlimited · €19.99 every 3 months');
    expect(offerFrom({ displayPrice: null })).toBeNull();
    expect(offerFrom(undefined)).toBeNull();
  });

  it('advertises no discount for a plan on its own', () => {
    expect(discount({ price: '€6.99', period: 'week', periodCount: 1 })).toBeNull();
    expect(discount({ price: '$12.99', period: 'month', periodCount: 1 })).toBeNull();
  });

  it('offers yearly, monthly and weekly with every price read from the store', async () => {
    expect(currentPlans().map((p) => p.id)).toEqual(['evera_yearly', 'evera_monthly', 'evera_weekly']);
    const pk = (id: string, s: string, n: number, per: string) => ({ product: product(id, s, n, per, 'GBP') });
    __setStore(fakeStore({ getOfferings: jest.fn(async () => ({ current: { availablePackages: [pk('evera_weekly', '£4.99', 4.99, 'P1W'), pk('evera_yearly', '£44.99', 44.99, 'P1Y'), pk('evera_monthly', '£14.99', 14.99, 'P1M'), pk('other', '£1', 1, 'P1W')] } })) }));
    await loadOffers();
    const plans = currentPlans();
    expect(plans.map((p) => `${planName(p.offer)} ${priceLine(p.offer)}`)).toEqual(['Yearly £44.99 per year', 'Monthly £14.99 per month', 'Weekly £4.99 per week']);
    const all = plans.map((p) => p.offer);
    expect(plans.map((p) => saving(p.offer, all))).toEqual([82, 29, 0]);
    expect(plans.every((p) => !('trialDays' in p.offer))).toBe(true);
    expect(perWeek(plans[0].offer)).toMatch(/0\.87/);
  });

  it('shows only the plans the store actually sells', async () => {
    __setStore(fakeStore({ getOfferings: jest.fn(async () => ({ current: { availablePackages: [{ product: product(PLAN.id, '$5.99', 5.99, 'P1W', 'USD', null) }] } })) }));
    await loadOffers();
    expect(currentPlans().map((p) => p.id)).toEqual(['evera_weekly']);
    expect(termsLine(currentOffer())).toBe('$5.99 per week, renewing automatically until you cancel.');
  });

  it('buys the plan that was picked and remembers it for Settings', async () => {
    const store = fakeStore({ getOfferings: jest.fn(async () => ({ current: { availablePackages: [{ product: product('evera_yearly', '$49.99', 49.99, 'P1Y', 'USD') }, { product: product('evera_weekly', '$5.99', 5.99, 'P1W', 'USD') }] } })) });
    __setStore(store);
    await loadOffers();
    expect(await subscribe('evera_yearly')).toEqual({ ok: true });
    expect(store.purchasePackage.mock.calls[0][0].product.identifier).toBe('evera_yearly');
    expect(priceLine(currentOffer())).toBe('$49.99 per year');
  });

  it('states a saving only from real store prices, rounded down, and never across currencies', () => {
    const all = [FALLBACK_YEARLY, FALLBACK_MONTHLY, FALLBACK_OFFER];
    expect(saving(FALLBACK_YEARLY, all)).toBe(83);
    expect(saving(FALLBACK_MONTHLY, all)).toBe(29);
    expect(saving(FALLBACK_OFFER, all)).toBe(0);
    expect(discount(FALLBACK_YEARLY, all)).toEqual({ badge: 'Yearly discount · save 83%', line: 'That is $0.96 a week instead of $5.99.' });
    expect(discount(FALLBACK_OFFER, all)).toBeNull();
    expect(saving({ ...FALLBACK_YEARLY, currency: 'EUR' }, all)).toBe(0);
    expect(saving({ price: '$49.99', period: 'year', periodCount: 1 }, all)).toBe(0);
    expect(discount({ price: '$5.99', period: 'week', periodCount: 1, amount: 5.99, currency: 'USD' }, all)).toBeNull();
  });

  it('maps RevenueCat errors to reasons', () => {
    expect(reasonFor({ code: '1' })).toBe('cancelled');
    expect(reasonFor({ userCancelled: true })).toBe('cancelled');
    expect(reasonFor({ code: '20' })).toBe('pending');
    expect(reasonFor({ code: '10' })).toBe('unavailable');
    expect(reasonFor({ code: '2' })).toBe('unavailable');
    expect(reasonFor({ code: '3' })).toBe('failed');
    expect(reasonFor(undefined)).toBe('failed');
  });
});
