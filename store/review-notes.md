# Reply to App Review (Guideline 2.1)

Paste everything between the lines into **App Review Information > Notes**, and send it as the reply in App Store Connect.
Replace the two `[brackets]` first. Attach the video to the same page.

---

1. SCREEN RECORDING
Attached. Recorded on [iPhone model, iOS version]. It starts at launch and shows onboarding, speaking a wish with the microphone, Sign in with Apple, a subscription purchase, listening to a memory, the Daily tab, signing out, signing back in, and deleting the account.
There is no user-generated content to report or block: nothing a person writes is visible to anyone else.

2. WHAT EVERA IS
Evera is a daily reflection and journaling app for adults and teens 13 and over who want a calmer, more hopeful routine. A person says what they are hoping for. Evera writes it as a short first-person story, as if it had already happened, and reads it aloud over rain, ocean, fire or night sounds. It also has daily affirmations, a private gratitude journal and a vision wall.
Many people find it hard to picture a good future or keep a reflective habit. Evera makes it a one-minute daily ritual, using their own words, city and people.
It promises no outcome and is not medical or psychological treatment. If someone writes about harming themselves, it offers a helpline instead of a story.

3. HOW TO REVIEW IT
No demo account is needed.
- Tap Begin, then "I found it myself", and answer the questions. Any answers work.
- On "Make yourself at home", use Sign in with Apple or tap "Not now". An account is optional.
- Choose a plan and tap Continue. All features need a subscription, so please use a sandbox purchase. Restore is on the same screen.
- Home: type a wish, or tap the microphone and speak. Four stories are written. Tap Listen.
- Delete the account: You > settings icon > Delete account. It is also on the plan screen for anyone signed in.
Permissions are asked for only when used: notifications when choosing a reminder time, microphone and speech recognition when tapping the microphone. Photos are chosen with the system picker.

4. EXTERNAL SERVICES
- Apple In-App Purchase: all payments.
- RevenueCat: subscription status only, under an anonymous ID.
- Sign in with Apple: the only sign-in. We do not request name or email.
- Apple speech recognition: turns speech into text, on the device where supported, otherwise through Apple. We do not store audio.
No outside AI service is used. Stories are assembled on the device from our own written lines and the person's answers. They are read aloud by Kokoro, an open-source voice model (Apache 2.0) that ships inside the app and runs on the device. If it cannot run, Apple's built-in voice reads instead. Answers, stories, journal and photos stay on the device. There are no ads, analytics or tracking.

5. REGIONS
Evera works the same in every region. It is in English. Only the App Store price and currency vary.

6. REGULATED INDUSTRY OR PROTECTED MATERIAL
Evera is not in a regulated industry and gives no medical, financial or legal advice. The text is our own. The photographs are from Unsplash, under the Unsplash License, which allows commercial use. The reading voice, Kokoro, is under the Apache 2.0 License. Fonts (Newsreader, Figtree) are under the SIL Open Font License. [Background sounds: say where the four recordings came from and their license.]

SUBSCRIPTIONS
Evera Unlimited: evera_yearly, evera_monthly, evera_weekly. Auto-renewing, no free trial. All three are submitted with this version.

---

## The video

Record on a real iPhone (iOS 17 or later, ideally the latest), with the new build from TestFlight. Two to three minutes is enough.

Before you start: delete Evera so it starts fresh, turn on Do Not Disturb, turn the volume up, then use Screen Recording in Control Center.

1. Open Evera from the Home Screen and answer the questions. Speak one answer with the microphone, so the permission prompts are seen.
2. Sign in with Apple.
3. Choose a plan and buy it. TestFlight purchases are free.
4. On Home, speak a wish, then listen to a memory for a few seconds.
5. Open Library, Daily and You.
6. You > settings: sign out, sign in again, then Delete account, through to the welcome screen.

## Before you resubmit

- [ ] New build made and tried on a real iPhone: microphone, voice with the ring switch on silent, voice with the screen locked, purchase, restore, delete.
- [ ] All three subscriptions attached to this version, with `store/review/paywall.png` as their review screenshot.
- [ ] New screenshots uploaded from `store/screenshots/`, replacing the old ones.
- [ ] Evera downloads at about 400 MB, because its voices live inside the app.
- [x] Website is live and its Terms match the app: no free trial.
- [ ] Paid Apps agreement, tax and banking are active in App Store Connect.
- [ ] App Privacy answers match the privacy policy.
