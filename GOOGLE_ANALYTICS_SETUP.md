# Google Analytics

The site counts visits with Google Analytics. Visitors in the EEA, the UK and Switzerland are asked first and counted only after a yes. Everyone else is counted unless they turn it off with "Cookie choice" at the bottom of any page.

- `src/utils/analytics.ts` has the measurement ID, loads Google's script when it may, and turns it off and deletes its cookies after a no.
- `vercel.json` decides who is asked: the country list is in the first `/cookie-rule` rewrite. With no country, or anything unexpected, the visitor is asked. This only works on Vercel, so a local copy always asks.
- `src/components/CookieChoice.tsx` asks the question. "Cookie choice" at the bottom of every page brings it back.
- `src/pages/PrivacyPage.tsx` tells visitors what is collected. Keep it true: if you collect something new, or add another outside service, change that page first.

Don't put Google's script back in `index.html`. It would run before anyone in Europe has answered.

## Counting something in a game

```typescript
import { trackEvent } from './utils/analytics'

trackEvent('dice_rolled', 'gameplay', 'sum_7', 7)
```

It does nothing while Analytics is off. Never send a name that a player typed: Google's terms don't allow it, and the privacy page says we don't.

## Checking that it works

Open the site in a private window. In the US, a request to Google shows in the browser's network panel, and stops coming after you say no. In Europe there is none until you say yes. A counted visit shows in Google Analytics under Realtime.
