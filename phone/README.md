# Please Hold on a real phone number

You call a number, Half Landing Lifts picks up, and you are on hold until you give up or an hour has passed. It plays the same clips and scenes as the page.

**Parked since 2026-12-26:** no money for this for now. Nothing is bought and no account exists, so it costs nothing. The page is the free version.

**When you pick it up again:** check that your address papers fit (step 1), and check the prices again.

## Steps for you

Prices were checked on 2026-12-26 and are without VAT. Twilio adds Hungarian VAT for private customers.

1. **Find two papers.**
   - Your ID card or passport.
   - Proof of address from the last 3 months: a utility bill, tax notice, rent receipt or title deed. The address must be in the area the phone number belongs to, so a Budapest number needs a Budapest address. No PO box. [Twilio's rules for Hungary](https://www.twilio.com/en-us/guidelines/hu/regulatory)
2. **Publish the page and the sound.** Twilio fetches the sound from `https://kisfiu.github.io/please-hold/`, including the folder `phone/music/`. This must show `200` and `audio/mpeg`:
   ```bash
   curl -sI https://kisfiu.github.io/please-hold/phone/music/elise.0.0.mp3
   ```
3. **Make a Twilio account and upgrade it**, with a starting balance of about $20. On that same screen, **switch auto-recharge off**. That is your spending limit, see [below](#what-it-costs). You can skip the free trial: it cannot have its own number, and it cuts a call after 10 minutes or 10 steps.
4. **Send in your papers.** Phone Numbers > Regulatory Compliance > Bundles > Create a Regulatory Bundle. Choose Hungary, Local, Individual. Twilio usually answers within 3 business days, sometimes after weeks.
5. **Buy the number** once the papers are approved: Hungary, Local, $4.00 a month.
6. **Put the code there.** Builder tools > Functions & Assets > Services > Create service.
   1. Add > Add Function, name it `/call`, and leave it on **Protected**.
   2. Replace everything in it with the contents of [`twilio-function.cjs`](twilio-function.cjs).
   3. Settings > Environment Variables: tick **Add my Twilio Credentials (ACCOUNT_SID) and (AUTH_TOKEN) to ENV**. Never type the token anywhere yourself.
   4. Save, then Deploy All, then Copy URL. It ends in `/call`.
7. **Connect the number.** Phone numbers & senders > your number > Configuration details > Voice > Edit > Webhook. Paste the URL and choose HTTP POST.
8. **Set the warning emails.** Billing and Usage > Usage and Spend > Usage Triggers > Create Usage Trigger: total price, monthly, for example $10, by email.
9. **Call it.** Press 2, wait for one scene, press 0 during the music, hang up. If something is wrong, see [the table](#when-it-does-not-work).

Twilio renames its menus now and then, so a label may differ a little.

## What it costs

| What | Price |
|---|---|
| Hungarian local number | $4.00 a month, also when nobody calls |
| Somebody on hold | $0.0107 a minute, about $0.66 for a full hour-long call |
| The code | free up to 10,000 requests a month, about 150 hours on hold; then $0.0001 each |
| Rejected call (line full) | free |
| The caller | pays their own provider for a normal call |

Four things keep the bill small:

- **Length:** a call ends after 60 minutes. It stops at the next pause, so up to about 4 minutes later. Change it with the environment variable `MAX_MINUTES`; Twilio itself stops at 4 hours.
- **Calls at once:** 2, everybody else gets a busy tone. Change it with `MAX_CALLS`. Twilio also has its own limit for new private accounts: 2, or 3 once you have an approved Individual Customer Profile.
- **Balance:** Twilio has no monthly limit that stops calls; a usage trigger only sends an email. What does stop them is an empty balance with auto-recharge off. So **add once a month what you are willing to lose**. After the number's $4.00, $20 is about 25 hours of holding.
- **What can still go over:** calls that are going on may finish, and the $4.00 a month keeps counting on an empty account. To stop for good, release the number.

Worst case without the balance limit: two people on hold day and night cost about $31 a day.

## Where it runs

| | Twilio Functions (recommended) | Home server |
|---|---|---|
| Open to the internet | nothing new at home | a new address, or a tunnel that must stay up |
| When it breaks | rarely, and Twilio's problem | power, internet and updates are yours |
| Price | free at this size | free |
| Changing a joke | paste one file again | automatic, if you set that up |

The state of a call (when it started, language, queue number, which scenes were played) travels in the web address that Twilio asks for next. Twilio signs that address, so nobody can change it. No database is needed, and nothing is left after the call.

## When you change the script

```bash
node phone/build.js
```

Publish the site again, and paste `twilio-function.cjs` into the Function again. Do it when nobody is calling: a call that is going on may break off.

`build.js` also cuts the hold music into pieces of 20 to 90 seconds, because Twilio can only play a file to its end. It needs `ffmpeg`.

```bash
node --test phone/phone.test.js
```

## Privacy

- The code stores and prints no caller numbers and no typed keys.
- **Twilio does keep the caller's number** in its own call log, for up to 13 months. You can delete calls there. It also keeps the requests, with the keys that were pressed, for about 30 days, unless you switch off Request Inspector in the Voice settings.

## When it does not work

Look in the Console under Monitor > Logs first.

| You hear | Probably |
|---|---|
| "An application error has occurred" | The credentials box in step 6.3 is not ticked, or the URL in step 7 is not exactly the copied one. The log says 403 |
| Busy tone straight away | Two calls are already going on, or the code could not count them. The Function's log says which |
| No voices, or the call drops after pickup | The sound is not published. Do step 2 again |

## Not tested without an account

- How the 16 kHz sound and the change from music to voice sound on a real line.
- Whether Twilio Functions hands over every field exactly as it was signed. If not, every call is refused with 403, and step 9 shows it at once.
- How long the gap is between two requests. Expect a short silence.
