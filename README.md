# LifeClaim

An independent life insurance claim concept for SBI Life IdeationX 3.0 using fictional records. The insurer prepares the card at sale. The family supplies a single signed demo death certificate. An officer reviews the evidence and signs every decision.

**Where to start**

Follow a fictional claim from the initial record to the review decision. Use only the supplied demo records. This independent concept does not process real insurance claims.

![LifeClaim homepage](preview.jpg)

## Public demo

[Open LifeClaim on GitHub Pages](https://priyanshubishtme.github.io/vouch/)

Choose **Watch walkthrough** to start a 42-second illustrated tour. It advances every seven seconds and closes automatically. Switching tabs suspends the timer. Close it early with Escape or the × button.

### Customer sign-in

Choose **Sign in → Sign up**. Choose a fictional username or generate a temporary email alias. Save the alias for later sign-in. It has no inbox. Enter a fictional full name, choose a goal and use a unique practice password of at least ten characters with a letter and a number. Select **Create account**. Return with the same username and password in the same browser. **Account → Sign out** closes this tab’s session. Each account has a separate set of fictional policy scenarios.

The browser stores a salted password verifier and keeps the active workspace key in session storage. This is a local simulation. There is no account recovery, identity verification or cross-device sync. Never enter real credentials or documents.

**Start a claim** includes an optional filing agreement. **Track claim** is available in the main navigation. **Help centre** contains the document guide and FAQs. The walkthrough appears before the homepage on first visit and refresh. Choose Next to advance immediately, Finish to enter the site or × to skip.

1. Choose **Start a claim**, submit the sample and note the VC reference.
2. Open **Officer desk** and enter the public practice ID `AR-01` and password `CardDesk!27`.
3. Review the file, enter a fictional reason, sign as Asha Rao and confirm the evidence check. Select the simulated decision.
4. Return to **Customer view** and select **Track claim** to see the result.

The public preview runs entirely in one browser. The officer password is checked in the browser and visible in the source. It provides no security for real records. Use the same browser profile for both roles. Site storage holds fictional cases and a browser-generated signing key. Clearing site data removes both. No real customer or officer credentials should be entered.

The local server below provides password-protected review and separate customer sessions across browsers. The two versions share the same eligibility checks, assistant and officer decision logic. Files signed in one environment are intentionally rejected in the other.

## Build the Pages version

After `npm ci`, run the following from the source checkout.

```sh
npm run build:pages
node tests/pages.js
```

The builder copies an explicit set of static assets into `dist/` and rewrites links to work under the repository path. GitHub Pages serves the root of the `gh-pages` branch. Publish only the generated assets to that branch. Changes to `main` alone do not update the live preview.

Run the same two browser scenarios against the deployed site with the command below. The test uses fresh browser contexts and fictional data.

```sh
node tests/pages.js https://priyanshubishtme.github.io/vouch/
node tests/tour.js https://priyanshubishtme.github.io/vouch/
```

## Run locally

Use Node.js 24 or later with npm. Run these commands from the repository root.

```sh
npm ci
npm start
```

Open [LifeClaim](http://127.0.0.1:4177). No API key, external database or build step is needed. The browser loads the fonts and artwork from the local server.

## Present the demo

1. Open **My Claim Card** to inspect the issued terms and consent. Use **Print card** for a paper copy.
2. Choose **Start a claim**. Submit the sample directly or download the signed JSON and upload it unchanged.
3. Look through **Track claim** for the filing time, deadline, checks, source references and activity.
4. Open **Ask AI** and ask “What happens next?” or “Who is the nominee?” Use the microphone in a compatible browser to dictate, edit and send. Speech recognition may use an external browser service. Keep all details fictional.
5. Open [Officer desk](http://127.0.0.1:4177/officer) in a second browser window. Sign in as `AR-01`. At first startup the server generates a random password in the ignored local file `.env.officer`. Use the value after the equals sign. Set `VOUCH_OFFICER_PASSWORD` in the server environment to override it.
6. Search the queue for the customer's VC reference. Check the evidence and record any required investigation findings. Enter a reason, type `Asha Rao`, confirm your review and choose a decision. Use **Closed** to revisit completed cases and **Sign out** when finished.
7. Leave **Track claim** open on the customer side to see changes within about seven seconds, or select **Refresh**. Approval creates a simulated UPI receipt addressed to the verified account. Reference lookup works within the original customer browser session.

Choose **Buy life insurance** to compare three fictional term plans. Essential covers ₹10 lakh for 10 years, Family covers ₹25 lakh for 20 years and Extended covers ₹75 lakh for 30 years. No money changes hands. Each plan can be issued once per account, with a start date six years in the past so claims can be tested immediately.

Enter a fictional insured name, select a nominee and matching account, choose hospital consent, accept the terms and sign with the same name. When filing, enter the name of the person submitting the claim. This does not change the verified beneficiary. Use **Account** to open the dashboard, select a policy or check claim status.

| Demo policy | What to look for |
| --- | --- |
| Standard | Clean review with a 15-day clock |
| Recent | Disclosure investigation within three years, 45 days and hospital access skipped |
| High value | Field investigation above the illustrative ₹50 lakh threshold |
| Essential, Family or Extended | Custom nominee, account and hospital permission |

Investigation requires signed findings before a separate decision. The deadline stays anchored to filing. **Reset claim** on a filed card clears only that policy's claim.

## How it works

- `server.js` serves an explicit asset list and a JSON API. SQLite stores cases per browser session and a local Ed25519 demo registry key pair.
- `issuance.js` compares identity and account fixtures and records the consent choice.
- `claims.js` signs and verifies sample certificates, controls state changes, estimates interest and issues simulated receipts.
- `records.js` checks fictional policy, KYC, underwriting and bank records. It skips the hospital lookup when consent is absent.
- `assistant.js` uses a local TF-IDF nearest-neighbour intent classifier. It selects answers populated from the active claim. Its supported topics are proof, timing, amount, investigation, privacy, bank, status and late interest. It can misclassify unfamiliar questions. It has no authority to change the file.
- `public/` contains the responsive UI, an animated Claim Card mascot, a mobile Ask AI panel and a six-step illustrated claim walkthrough. Reduced motion follows the browser preference.

The default database is `demo.sqlite`. Set `VOUCH_DB` to change the path or use `:memory:` for a temporary demo. `PORT` overrides 4177. Session cookies expire after seven days. Stored demo rows remain until the database is cleared.

## Verify

```sh
npm test
npx playwright install chromium
node tests/browser.js
node tests/layout.js
```

Unit and HTTP tests cover the signature, policy match, consent, nomination, payout, investigation, interest, assistant and session boundaries. The browser script runs desktop, mobile and tablet flows against a separate in-memory server.

The layout suite checks eight viewport sizes, the Claim Card mascot and chat, motion preferences, scrolling and the single-page print layout.

## Scope

Use fictional data only. Customers are identified by browser session. One password-protected demo officer can review all submitted cases on this server. Officer sessions expire after 30 minutes or a server restart. Typed names simulate sign-off. Production identity management, regulated electronic signatures, key storage, retention controls and external audit infrastructure are outside this demo.

The registry, e-insurance records, hospital, KYC, penny-drop and UPI providers are simulated. There is no connection to DigiLocker, a government registry, an insurer or a payment network. No actual transfers occur.

Timing, simplified Section 45 handling, coverage rules and interest assumptions illustrate the team's brief. The example uses a 5.5% sample bank rate plus two percentage points and simple interest from filing once overdue. These assumptions require legal and insurer review before real use.

## Code reuse

The [MIT license](LICENSE) applies to original source code contributed by Priyanshu Bisht and participating collaborators who authorized this license. This grant excludes third-party code, artwork, media, fonts, model weights, datasets, personal documents and branding. Existing notices and attribution requirements remain in effect.
