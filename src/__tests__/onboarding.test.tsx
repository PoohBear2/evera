import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';

import Building, { BUILD_MS } from '@/app/building';
import Paywall from '@/app/paywall';
import Quiz from '@/app/quiz';
import Referral from '@/app/referral';
import Welcome from '@/app/welcome';
import { buildSteps, company, contrastLine, GENERIC_LINE, ownLine, paywallHeadline, paywallLine, routine, sampleLines, setupLine, suggestedPriorities, summaryLines } from '@/logic/summary';
import { emptyAnswers } from '@/logic/quiz';
import { pickNarrator } from '@/logic/narrator';
import { FALLBACK_OFFER } from '@/logic/offer';
import { scheduleReminders } from '@/services/notifications';
import { __setStore } from '@/services/purchases';
import { createAudioPlayer } from 'expo-audio';
import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';
import { gate, useApp } from '@/store/app';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({}),
  Redirect: () => null,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: any) => children,
}));

const s = () => useApp.getState();
const tick = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const type = async (text: string) => {
  await act(async () => { fireEvent.changeText(screen.getByTestId('quiz-input'), text); });
  await press('quiz-input-send');
};
const reflection = async () => { await tick(1600); await tick(8000); await press('quiz-continue'); };

beforeEach(() => {
  jest.useFakeTimers();
  s().reset();
  (router.replace as jest.Mock).mockClear();
  (router.push as jest.Mock).mockClear();
  (Notifications.requestPermissionsAsync as jest.Mock).mockClear();
  (Speech.speak as jest.Mock).mockClear();
});
afterEach(() => jest.useRealTimers());

describe('quiz screen', () => {
  it('walks a partnered parent through every question to the building screen', async () => {
    s().setStage('quiz');
    await render(<Quiz />);
    expect(screen.getByText('What should I call you?')).toBeTruthy();
    await type('Mickey');
    expect(screen.getByText('Mickey, where do you live?')).toBeTruthy();
    await type('NYC');
    await type('28');
    await press('option-Yes');
    expect(screen.getByTestId('step-kids')).toBeTruthy();
    expect(screen.getByTestId('quiz-continue').props.accessibilityState.disabled).toBe(true);
    await press('add-child');
    await act(async () => { fireEvent.changeText(screen.getByTestId('child-name'), 'Kim'); });
    await act(async () => { fireEvent.changeText(screen.getByTestId('child-age'), '4'); });
    await press('child-add');
    expect(screen.getByText('4 years old')).toBeTruthy();
    await press('quiz-continue');
    await type('Financial freedom');
    await type('So I can stop worrying about rent');
    expect(screen.getByTestId('step-reflectWhy')).toBeTruthy();
    await reflection();
    await type('Doubt');
    await press('option-Married');
    await type('Lexi');
    expect(screen.getByText('What do you love about Lexi?')).toBeTruthy();
    await type('She is kind');
    expect(screen.getByText('Lexi')).toBeTruthy();
    await press('quiz-continue');
    await type('Designer');
    // "Financial freedom" already said wealth matters, so it is not asked for again.
    expect(screen.getByTestId('option-Wealth').props.accessibilityState.selected).toBe(true);
    await press('option-Love');
    await press('quiz-continue');
    await type('Lisbon');
    expect(screen.getByText('Your home in Lisbon?')).toBeTruthy();
    await press('option-Beachfront Villa');
    expect(screen.getByText('Mickey, what do you want to feel in your relationship?')).toBeTruthy();
    await type('Safe and adored');

    // Benefit beat: what every app says, next to a line only this person's memory could contain.
    expect(screen.getByTestId('step-beatYours')).toBeTruthy();
    expect(screen.getByText('Not written for everyone.')).toBeTruthy();
    expect(screen.getByTestId('beat-generic')).toBeTruthy();
    expect(JSON.stringify(screen.getByTestId('beat-mine').props.children)).toMatch(/Lisbon|Lexi|Kim|beachfront villa/);
    await press('quiz-continue');

    // Setup: the narrator, by ear. The one suggested from the answers starts selected and says why.
    expect(screen.getByTestId('step-voice')).toBeTruthy();
    const suggested = pickNarrator(s().answers);
    expect(screen.getByTestId(`voice-${suggested}`).props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('voice-reason')).toBeTruthy();
    await press('voice-sol');
    expect(Speech.speak).toHaveBeenLastCalledWith(expect.stringMatching(/I am Sol/), expect.anything());
    expect(screen.getByText('Use Sol')).toBeTruthy();
    await press('quiz-continue');
    expect(s().voiceId).toBe('sol');
    expect(s().voiceAuto).toBe(false);

    // Setup: the sound underneath, saved as the player's real setting.
    expect(screen.getByTestId('step-sound')).toBeTruthy();
    await press('sound-rain');
    expect(createAudioPlayer).toHaveBeenCalled();
    expect(s().soundscape).toBe('rain');
    await press('quiz-continue');

    // Setup: the time of day. Notifications are asked for here and nowhere earlier.
    expect(screen.getByTestId('step-time')).toBeTruthy();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    await press('time-7-30');
    expect(screen.getByText('Remind me at 7:30 am')).toBeTruthy();
    await press('quiz-continue');
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(s().reminder).toEqual({ hour: 7, minute: 30 });

    // Benefit beat: their routine, in their own numbers.
    expect(screen.getByTestId('step-beatRoutine')).toBeTruthy();
    expect(screen.getByTestId('beat-routine').props.children).toMatch(/^7:30 am\. \d+ minutes?\. Every day\.$/);
    expect(screen.getByText(/minutes a week inside “financial freedom”\./)).toBeTruthy();
    await press('quiz-continue');

    expect(s().stage).toBe('building');
    expect(router.replace).toHaveBeenCalledWith('/building');
    expect(s().answers).toMatchObject({
      name: 'Mickey', city: 'NYC', age: 28, hasKids: true, relationship: 'married', partnerName: 'Lexi',
      priorities: ['Wealth', 'Love'], dreamPlace: 'Lisbon', home: 'Beachfront Villa',
    });
    expect(s().answers.kids[0]).toMatchObject({ name: 'Kim', age: 4 });
  });

  it('skips kids and partner questions for a single person without kids', async () => {
    s().setStage('quiz');
    s().setStep('hasKids');
    await render(<Quiz />);
    await press('option-No');
    expect(screen.getByTestId('step-desire')).toBeTruthy();
    await act(async () => { s().setStep('relationship'); });
    await press('option-Single');
    expect(screen.getByTestId('step-people')).toBeTruthy();
  });

  it('lets the reminder be declined without ever showing the system prompt', async () => {
    s().setStage('quiz');
    s().setStep('time');
    await render(<Quiz />);
    await press('time-skip');
    expect(s().reminder).toBeNull();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(screen.getByTestId('step-beatRoutine')).toBeTruthy();
    expect(screen.getByTestId('beat-routine').props.children).toMatch(/a day, whenever you choose\.$/);
  });

  it('keeps the suggested narrator automatic when it is not changed', async () => {
    s().setStage('quiz');
    s().answer('obstacle', 'I am anxious and so tired all the time');
    s().setStep('voice');
    await render(<Quiz />);
    expect(screen.getByTestId('voice-isla').props.accessibilityState.selected).toBe(true);
    await press('quiz-continue');
    expect(s().voiceAuto).toBe(true);
    expect(screen.getByTestId('step-sound')).toBeTruthy();
  });

  it('will not accept an empty name or an impossible age', async () => {
    s().setStage('quiz');
    await render(<Quiz />);
    await type('   ');
    expect(screen.getByTestId('step-name')).toBeTruthy();
    await type('Mickey');
    await type('NYC');
    await type('5');
    expect(screen.getByTestId('step-age')).toBeTruthy();
    expect(screen.getByTestId('quiz-error')).toBeTruthy();
  });

  it('goes back one question and keeps the earlier answer', async () => {
    s().setStage('quiz');
    await render(<Quiz />);
    await type('Mickey');
    await press('quiz-back');
    expect(screen.getByTestId('quiz-input').props.value).toBe('Mickey');
    await press('quiz-back');
    expect(router.replace).toHaveBeenCalledWith('/referral');
  });
});

describe('referral screen', () => {
  it('pastes a code from the clipboard and applies it', async () => {
    await render(<Referral />);
    await press('referral-paste');
    await press('referral-apply');
    expect(s().referralCode).toBe('MOON-21');
    expect(router.replace).toHaveBeenCalledWith('/quiz');
  });
  it('lets people continue without a code', async () => {
    await render(<Referral />);
    await press('referral-none');
    expect(s().referralCode).toBeNull();
    expect(s().stage).toBe('quiz');
  });
});

const answerEverything = () => {
  s().answer('name', 'Mickey');
  s().answer('desire', 'Financial freedom');
  s().answer('why', 'So I can stop worrying about rent');
  s().answer('relationship', 'married');
  s().answer('partnerName', 'Lexi');
  s().answer('kids', [{ id: 'k', name: 'Kim', age: 4 }]);
  s().answer('priorities', ['Wealth', 'Love']);
  s().answer('dreamPlace', 'Lisbon');
  s().answer('home', 'Beachfront Villa');
  s().answer('loveFeeling', 'Safe and adored');
};

describe('what onboarding says back', () => {
  it('builds every line from the answers and says nothing it was not told', () => {
    answerEverything();
    const a = s().answers;
    expect(company(a)).toEqual(['Lexi', 'Kim']);
    expect(suggestedPriorities({ ...emptyAnswers(), desire: 'Financial freedom' })).toEqual(['Wealth']);
    expect(suggestedPriorities(emptyAnswers())).toEqual([]);
    expect(buildSteps(a)).toEqual(['Writing “financial freedom” into your future', 'Setting it in Lisbon', 'Adding Lexi and Kim', 'Choosing your voice']);
    const setup = { voice: 'Wren', sound: 'Rain on the window', at: { hour: 7, minute: 30 } };
    expect(summaryLines(a, setup)).toEqual([
      { label: 'About', value: 'Financial freedom' },
      { label: 'Set in', value: 'Beachfront Villa in Lisbon' },
      { label: 'With', value: 'Lexi and Kim' },
      { label: 'Read by', value: 'Wren' },
      { label: 'Over', value: 'Rain on the window' },
      { label: 'Every day at', value: '7:30 am' },
    ]);
    expect(setupLine(setup)).toBe('Read by Wren · Rain on the window · daily at 7:30 am');
    expect(setupLine({ voice: 'Your voice', sound: null, at: null })).toBe('Read by Your voice');
    expect(contrastLine(a)).toBe('Not affirmations written for everyone. Your own future, in Lisbon, with Lexi and Kim.');
    expect(contrastLine(emptyAnswers())).toBe('Not affirmations written for everyone. Written from your answers.');
    // The contrast beat quotes a real line of their own memory, never an invented one.
    const story = { lines: ['I breathe in.', 'The evening is warm in Lisbon.', 'Lexi laughs.', 'Four.'] };
    expect(ownLine(a, story)).toBe('The evening is warm in Lisbon.');
    expect(ownLine(emptyAnswers(), story)).toBe('I breathe in.');
    expect(story.lines).not.toContain(GENERIC_LINE);
    expect(sampleLines(story)).toEqual(story.lines.slice(0, 3));
    // The routine is arithmetic on their own numbers and nothing else: no statistics, no promised outcome.
    expect(routine(a, 3, { hour: 21, minute: 0 })).toEqual({
      title: '9:00 pm. 3 minutes. Every day.',
      lines: ['That is 21 minutes a week inside “financial freedom”.', 'A new memory every morning, written from your answers.'],
    });
    expect(routine(emptyAnswers(), 1, null).title).toBe('1 minute a day, whenever you choose.');
    expect(paywallHeadline(a)).toBe('“Financial freedom” starts today, Mickey.');
    expect(paywallLine(a, 7, 'The Morning in Lisbon')).toBe('7 memories are written for you, set in Lisbon. First: “The Morning in Lisbon”.');
    // Nothing answered, or keyboard mashing: plain lines, never a blank or the mashed text.
    expect(summaryLines(emptyAnswers(), { voice: 'Aurora', sound: null, at: null })).toEqual([{ label: 'Read by', value: 'Aurora' }]);
    expect(paywallHeadline({ ...emptyAnswers(), desire: 'hdksjdbbfisks' })).toBe('Your future starts today.');
    expect(buildSteps(emptyAnswers())[0]).toBe('Writing your first memories');
  });
});

describe('welcome', () => {
  it('goes straight to the first question screen, with no text-only screens in between', async () => {
    await render(<Welcome />);
    await press('welcome-continue');
    expect(s().stage).toBe('referral');
    expect(router.replace).toHaveBeenCalledWith('/referral');
  });
});

describe('building and paywall', () => {
  it('shows the answers being written, then the session they built to hear, then hands over to the paywall', async () => {
    answerEverything();
    s().setVoice('sol');
    s().setSoundscape('rain');
    s().setReminder({ hour: 7, minute: 30 });
    s().setStage('building');
    await render(<Building />);
    expect(screen.getByText('Thank you, Mickey.')).toBeTruthy();
    expect(screen.getByTestId('building-step').props.children).toBe('Writing “financial freedom” into your future');
    await tick(BUILD_MS / 4 + 10);
    expect(screen.getByTestId('building-step').props.children).toBe('Setting it in Lisbon');
    await tick(BUILD_MS);
    // The app is seeded from the answers, but onboarding is not over until the summary is acknowledged.
    expect(s().feed.length).toBeGreaterThan(0);
    expect(s().stage).toBe('building');
    expect(router.replace).not.toHaveBeenCalled();
    expect(screen.getByText('Mickey, your session is ready.')).toBeTruthy();
    expect(screen.getByTestId('summary-contrast').props.children).toBe('Not affirmations written for everyone. Your own future, in Lisbon, with Lexi and Kim.');
    ['Financial freedom', 'Beachfront Villa in Lisbon', 'Lexi and Kim', 'Sol', 'Rain on the window', '7:30 am'].forEach((t) => expect(screen.getByText(t)).toBeTruthy());
    // The sample is the opening of their real first memory, in the voice and over the sound they chose.
    const first = s().stories[s().daily!.storyId];
    (createAudioPlayer as jest.Mock).mockClear();
    await press('summary-hear');
    expect(Speech.speak).toHaveBeenLastCalledWith(first.lines.slice(0, 3).join(' '), expect.objectContaining({ pitch: expect.any(Number), rate: expect.any(Number) }));
    expect(createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Stop')).toBeTruthy();
    await press('summary-hear');
    expect(Speech.stop).toHaveBeenCalled();
    expect(s().recent).toEqual([]);
    await press('summary-continue');
    expect(s().stage).toBe('paywall');
    expect(router.replace).toHaveBeenCalledWith('/paywall');
    expect(gate(s())).toBe('/paywall');
  });

  it('offers sign-in first, then subscribes with no free trial and opens the app', async () => {
    answerEverything();
    s().completeOnboarding('2026-11-21');
    await render(<Paywall />);
    expect(screen.getByText('Keep Your Memories')).toBeTruthy();
    await press('signin-later');
    expect(s().signInPromptSeen).toBe(true);
    expect(screen.getByTestId('paywall-headline').props.children).toBe('“Financial freedom” starts today, Mickey.');
    expect(screen.getByTestId('paywall-line').props.children).toMatch(/^7 memories are written for you, set in Lisbon\. First: “.+”\.$/);
    expect(screen.getByTestId('paywall-contrast').props.children).toBe('Not affirmations written for everyone. Your own future, in Lisbon, with Lexi and Kim.');
    expect(screen.getByTestId('paywall-setup').props.children).toBe('Read by Aurora · daily at 8:30 am');
    expect(screen.getByText(/^\$49.99 per year, renewing/)).toBeTruthy();
    expect(screen.getByText('Yearly discount · save 83%')).toBeTruthy();
    await press('plan-evera_monthly');
    expect(screen.getByText(/^\$17.99 per month, renewing/)).toBeTruthy();
    expect(screen.getByText('Monthly discount · save 29%')).toBeTruthy();
    await press('plan-evera_weekly');
    expect(screen.getByText(/^\$5.99 per week, renewing/)).toBeTruthy();
    expect(screen.queryByTestId('paywall-discount')).toBeNull();
    expect(screen.queryByText(/free trial|free days|days free/i)).toBeNull();
    expect(screen.getByText('Continue')).toBeTruthy();
    await press('paywall-start');
    await tick(800);
    expect(s().entitled).toBe(true);
    expect(gate(s())).toBe('/(tabs)');
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });

  it('is a hard paywall: the only ways off it are buying, restoring and the legal pages', async () => {
    s().completeOnboarding('2026-11-21');
    s().markSignInPromptSeen();
    await render(<Paywall />);
    expect(screen.queryByText(/not now|later|skip|close|continue without|free version/i)).toBeNull();
    expect(screen.queryByLabelText(/close|back|skip/i)).toBeNull();
    expect(screen.getByText('Restore Purchases')).toBeTruthy();
    await press('paywall-terms-link');
    expect(router.push).toHaveBeenCalledWith('/legal/terms');
    await press('paywall-privacy');
    expect(router.push).toHaveBeenCalledWith('/legal/privacy');
    // Nothing on the screen navigates anywhere else, and nothing unlocks without a purchase.
    expect(router.replace).not.toHaveBeenCalled();
    expect(s().entitled).toBe(false);
    expect(gate(s())).toBe('/paywall');
  });

  describe('with the App Store connected', () => {
    const product = (identifier: string, priceString: string, price: number, subscriptionPeriod: string, introPrice: any) => ({ identifier, priceString, price, currencyCode: 'EUR', subscriptionPeriod, introPrice });
    const storeWith = (getOfferings: () => Promise<any>): any => ({
      configure: jest.fn(), getOfferings: jest.fn(getOfferings), purchasePackage: jest.fn(), restorePurchases: jest.fn(),
      getCustomerInfo: jest.fn(async () => ({ entitlements: { active: {} }, activeSubscriptions: [] })),
    });
    afterEach(() => __setStore(undefined));

    it('shows no price at all until the store has answered, and never a built-in one', async () => {
      __setStore(storeWith(async () => { throw new Error('offline'); }));
      s().completeOnboarding('2026-11-21');
      s().markSignInPromptSeen();
      await render(<Paywall />);
      await tick(10);
      expect(screen.getByTestId('paywall-loading')).toBeTruthy();
      expect(screen.queryByTestId('paywall-start')).toBeNull();
      expect(screen.queryByText(/\$\d/)).toBeNull();
      expect(screen.getByText('Restore Purchases')).toBeTruthy();
      expect(screen.getByTestId('paywall-terms-link')).toBeTruthy();
      expect(screen.getByTestId('paywall-privacy')).toBeTruthy();
    });

    it('states the store’s own price and period, and never a free trial even if the store product carries one', async () => {
      const trial = { price: 0, cycles: 1, periodUnit: 'DAY', periodNumberOfUnits: 3 };
      __setStore(storeWith(async () => ({ current: { availablePackages: [{ product: product('evera_yearly', '€39.99', 39.99, 'P1Y', trial) }, { product: product('evera_weekly', '€6.99', 6.99, 'P1W', null) }] } })));
      s().completeOnboarding('2026-11-21');
      s().markSignInPromptSeen();
      await render(<Paywall />);
      await tick(10);
      expect(screen.queryByTestId('paywall-loading')).toBeNull();
      expect(screen.getByTestId('paywall-terms').props.children).toBe('€39.99 per year, renewing automatically until you cancel.');
      expect(screen.getByText('Continue')).toBeTruthy();
      expect(screen.queryByText(/free trial|free days|days free/i)).toBeNull();
      await press('plan-evera_weekly');
      expect(screen.getByTestId('paywall-terms').props.children).toBe('€6.99 per week, renewing automatically until you cancel.');
      expect(screen.queryByText(/free trial/i)).toBeNull();
    });
  });

  it('restore only works when a purchase exists', async () => {
    s().completeOnboarding('2026-11-21');
    s().markSignInPromptSeen();
    await render(<Paywall />);
    await press('paywall-restore');
    await tick(800);
    expect(s().entitled).toBe(false);
    await act(async () => { s().setEntitled(true, 5); s().setEntitled(false); });
    await press('paywall-restore');
    await tick(800);
    expect(s().entitled).toBe(true);
  });
});

describe('the daily reminder', () => {
  it('goes out at the time that was picked, and not at all for someone who declined it', async () => {
    const schedule = Notifications.scheduleNotificationAsync as jest.Mock;
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
    schedule.mockClear();
    await scheduleReminders('Mickey', { hour: 21, minute: 0 });
    expect(schedule).toHaveBeenCalledTimes(1);
    expect(schedule).toHaveBeenCalledWith(expect.objectContaining({ trigger: expect.objectContaining({ hour: 21, minute: 0 }) }));
    schedule.mockClear();
    await scheduleReminders('Mickey', null);
    expect(schedule).not.toHaveBeenCalled();
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
  });
});

describe('referral typing', () => {
  it('keeps what was typed and cleans the code only when applying', async () => {
    await render(<Referral />);
    await press('referral-manual');
    await act(async () => { fireEvent.changeText(screen.getByTestId('referral-input'), 'moon 21'); });
    expect(screen.getByTestId('referral-input').props.value).toBe('moon 21');
    await press('referral-apply');
    expect(s().referralCode).toBe('MOON21');
  });
});

describe('keyboard return key', () => {
  it('submits the text the keyboard reports even before state has caught up', async () => {
    s().setStage('quiz');
    await render(<Quiz />);
    await act(async () => { fireEvent(screen.getByTestId('quiz-input'), 'submitEditing', { nativeEvent: { text: 'Mickey' } }); });
    expect(s().answers.name).toBe('Mickey');
    expect(screen.getByTestId('step-city')).toBeTruthy();
  });
  it('does not advance on an empty return', async () => {
    s().setStage('quiz');
    await render(<Quiz />);
    await act(async () => { fireEvent(screen.getByTestId('quiz-input'), 'submitEditing', { nativeEvent: { text: '' } }); });
    expect(screen.getByTestId('step-name')).toBeTruthy();
  });
});
