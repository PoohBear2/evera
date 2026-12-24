# Evera: App Store listing

Everything here is also in `store.config.json`, which `eas metadata:push` sends to App Store Connect.

| Field | Text | Length |
|---|---|---|
| Name | Evera - Manifest Your Future | 28/30 |
| Subtitle | Daily affirmations & stories | 28/30 |
| Keywords | `manifestation,law of attraction,visualize,gratitude,journal,self love,meditation,vision board,calm` | 98/100 |
| Promotional text | Say what you are dreaming of, and hear it as a memory. A new one written for you every morning, read aloud with rain, ocean or night sounds. | 140/170 |
| Primary category | Health & Fitness | |
| Secondary category | Lifestyle | |

## Why these words

- The name carries "manifest" and "future", the two highest-intent terms; the subtitle adds "affirmations" and "stories". Apple indexes name, subtitle and keywords together, so no word is repeated across them.
- Keywords cover the neighbouring searches people make before they find an app like this: manifestation, law of attraction, visualize, gratitude journal, self love, meditation, vision board, calm.
- No competitor names. Apple rejects listings that use another app's trademark as a keyword.
- The promotional text leads with the outcome. It can be changed without a new review.

## Subscription

Subscription group `Evera Unlimited`, no introductory offers and no free trial.

| Product ID | Length | US price |
|---|---|---|
| `evera_yearly` | 1 year | $49.99 |
| `evera_monthly` | 1 month | $17.99 |
| `evera_weekly` | 1 week | $5.99 |

Display name `Evera Unlimited`; description `Unlimited memories, voices and affirmations`.

## Screenshots

`store/screenshots/iphone-6.9/` (1320 x 2868) and `store/screenshots/ipad-13/` (2064 x 2752), numbered in upload order. The first three are the ones shown in search results, so they carry the whole pitch on their own.

## Before submitting

- The three public pages come from `site/`. Run `python3 store/make_site.py` after changing `src/content/legal.json`, then upload `site/` so the website and the app say the same thing.
- The description does not promise narration in your own voice, or syncing across devices, because a shipped app has no server for either yet. Add those lines once it does.

## Description

Say what you are dreaming of. Evera turns it into a memory you can listen to.

A bakery with your name on the door. A love that stays. A calm morning by the sea. Tell Evera in your own words, typed or spoken, and it writes four short memories as if your wish has already come true, with your city and the people you love in them. Then it reads them to you.

A few quiet minutes in the morning, or just before sleep.

INSIDE EVERA

• A new memory every day, written from your answers
• Speak or type a wish and get four memories about it
• Six voices to choose from, with rain, ocean, fire or night sounds underneath
• Daily affirmations to keep and share
• A gratitude journal that answers back
• A vision wall for what is on its way, and what came true
• Playlists and favorites
• 21 days of you: a gentle challenge to build the habit

YOURS ALONE

Your answers, memories and journal stay on your phone. You can delete everything at any time.

EVERA UNLIMITED

Evera requires a subscription. Choose yearly ($49.99), monthly ($17.99) or weekly ($5.99). Prices are for the United States and may vary by region. There is no free trial. Payment is charged to your Apple Account when you confirm. Your plan renews automatically unless you cancel at least 24 hours before the end of the current period. Manage or cancel anytime in your App Store account settings.

Evera is for reflection and inspiration. It does not promise any outcome, and it is not medical or psychological treatment.

Terms of Use: https://poohbear2.github.io/evera-site/terms.html
Privacy Policy: https://poohbear2.github.io/evera-site/privacy.html
