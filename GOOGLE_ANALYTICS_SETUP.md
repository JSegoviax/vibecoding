# Google Analytics

The site counts visits with Google Analytics, but only for visitors who say yes to the cookie question.

- `src/utils/analytics.ts` has the measurement ID, loads Google's script after a yes, and turns it off and deletes its cookies after a no. The answer lasts six months.
- `src/components/CookieChoice.tsx` asks the question. "Cookie choice" at the bottom of every page brings it back.
- `src/pages/PrivacyPage.tsx` tells visitors what is collected. Keep it true: if you collect something new, or add another outside service, change that page first.

Don't put Google's script back in `index.html`. It would run before anyone has answered.

## Counting something in a game

```typescript
import { trackEvent } from './utils/analytics'

trackEvent('dice_rolled', 'gameplay', 'sum_7', 7)
```

It does nothing for visitors who said no or haven't answered. Never send a name that a player typed: Google's terms don't allow it, and the privacy page says we don't.

## Checking that it works

Open the site in a private window. No request to Google should show in the browser's network panel until you say yes. After that, the visit shows in Google Analytics under Realtime.
