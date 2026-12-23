/** What the App Store says the subscription costs. Every price and period on screen comes from here. */
export type Period = 'day' | 'week' | 'month' | 'year';
/** `amount` and `currency` are the same price as a number, used only to compare plans with each other. */
export type Offer = { price: string; period: Period; periodCount: number; amount?: number; currency?: string };

/** Shown only until the App Store answers for the first time (and in Expo Go, which has no store). */
export const FALLBACK_OFFER: Offer = { price: '$5.99', period: 'week', periodCount: 1, amount: 5.99, currency: 'USD' };
export const FALLBACK_MONTHLY: Offer = { price: '$17.99', period: 'month', periodCount: 1, amount: 17.99, currency: 'USD' };
export const FALLBACK_YEARLY: Offer = { price: '$49.99', period: 'year', periodCount: 1, amount: 49.99, currency: 'USD' };

const DAYS: Record<Period, number> = { day: 1, week: 7, month: 30, year: 365 };
const isPeriod = (u: unknown): u is Period => u === 'day' || u === 'week' || u === 'month' || u === 'year';
const count = (n: unknown) => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) && v > 0 ? v : 1;
};

/** StoreKit reports "1 week" as 7 days; say it the way a person would. */
function tidy(period: Period, n: number): { period: Period; periodCount: number } {
  if (period === 'day' && n % 7 === 0) return { period: 'week', periodCount: n / 7 };
  return { period, periodCount: n };
}

type StoreProduct = {
  displayPrice?: string | null;
  price?: number | string | null;
  currency?: string | null;
  subscriptionPeriodUnitIOS?: string | null;
  subscriptionPeriodNumberIOS?: string | number | null;
};

export function offerFrom(p: StoreProduct | null | undefined): Offer | null {
  if (!p?.displayPrice) return null;
  const unit = isPeriod(p.subscriptionPeriodUnitIOS) ? p.subscriptionPeriodUnitIOS : FALLBACK_OFFER.period;
  const { period, periodCount } = tidy(unit, count(p.subscriptionPeriodNumberIOS));
  const offer: Offer = { price: p.displayPrice, period, periodCount };
  const amount = Number(p.price);
  if (p.price != null && Number.isFinite(amount) && amount > 0) offer.amount = amount;
  if (typeof p.currency === 'string' && p.currency) offer.currency = p.currency;
  return offer;
}

export const isOffer = (o: any): o is Offer =>
  !!o && typeof o.price === 'string' && isPeriod(o.period) && Number.isFinite(o.periodCount);

/** "$5.99 per week", "€19.99 every 3 months" */
export const priceLine = (o: Offer) => (o.periodCount === 1 ? `${o.price} per ${o.period}` : `${o.price} every ${o.periodCount} ${o.period}s`);

export const termsLine = (o: Offer) => `${priceLine(o)}, renewing automatically until you cancel.`;

/** The subscription row in Settings. */
export const subscriptionLine = (startedAt: number | null, o: Offer = FALLBACK_OFFER): string =>
  startedAt === null ? 'No active subscription' : `Evera Unlimited · ${priceLine(o)}`;

/**
 * The saving a longer plan really gives against the dearest plan on sale. Returns null when there
 * is none, because the app never advertises a saving that does not exist.
 */
export function discount(o: Offer, plans: Offer[] = []): { badge: string; line: string } | null {
  const pct = saving(o, plans);
  if (pct <= 0) return null;
  const each = perWeek(o);
  const top = dearest(plans);
  const versus = each && top ? `That is ${each} a week instead of ${top.price}.` : `${pct}% less than paying ${top ? planName(top).toLowerCase() : 'weekly'}.`;
  return { badge: `${planName(o)} discount · save ${pct}%`, line: versus };
}

const spanDays = (o: Offer) => DAYS[o.period] * o.periodCount;

/** What a plan costs per week, so plans of different lengths can be compared. Null without a numeric price. */
export const weeklyCost = (o: Offer) => (o.amount && o.amount > 0 ? o.amount / (spanDays(o) / 7) : null);

/** "Weekly", "Monthly", "Yearly", or "Every 3 months". */
export function planName(o: Offer): string {
  if (o.periodCount !== 1) return `Every ${o.periodCount} ${o.period}s`;
  return { day: 'Daily', week: 'Weekly', month: 'Monthly', year: 'Yearly' }[o.period];
}

/** The plan that costs the most per week: the honest baseline every saving is measured against. */
function dearest(plans: Offer[]): Offer | null {
  let top: Offer | null = null;
  for (const p of plans) {
    const c = weeklyCost(p);
    if (c !== null && (top === null || c > (weeklyCost(top) ?? 0))) top = p;
  }
  return top;
}

/**
 * Whole percent this plan saves against the dearest plan on sale, from the App Store's own prices.
 * Rounded down so the app never overstates it. Zero when there is nothing to compare, or currencies differ.
 */
export function saving(o: Offer, plans: Offer[]): number {
  const mine = weeklyCost(o);
  const top = dearest(plans);
  const most = top ? weeklyCost(top) : null;
  if (mine === null || most === null || !top || top.currency !== o.currency || mine >= most) return 0;
  return Math.floor((1 - mine / most) * 100);
}

/** "$0.96": the weekly equivalent in the shopper's currency. Null when it cannot be worked out. */
export function perWeek(o: Offer): string | null {
  const c = weeklyCost(o);
  if (c === null || !o.currency) return null;
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: o.currency }).format(Math.ceil(c * 100) / 100);
  } catch {
    return null;
  }
}
