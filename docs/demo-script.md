# Demo script and manual checklist

All beneficiaries are fictional demo data. Before recording, open the Register page and tap **Load demo data**.

## Demo video (up to 3 minutes)

Record on a real phone, screen plus voice. Rehearse until it works three times in a row, and keep a backup recording.

| Time | Beat | What to do |
| --- | --- | --- |
| 0:00 to 0:20 | The problem | Two sentences: one ASHA, a paper register and an app, the same visit written twice. |
| 0:20 to 1:10 | Core flow | Tap the mic. Say `रेखा आठवां महीना बीपी 130 बाई 85 वज़न 61 किलो`. The card fills, the read-back plays. Say `हाँ`. "सेव हो गया।" |
| 1:10 to 1:40 | Danger case | Say `रानी नौवां महीना बीपी 150 बाई 100`. Red banner and spoken alert, then the read-back. Say `हाँ`. |
| 1:40 to 2:10 | A failure handled | Say `सुनीता सातवां महीना बीपी 120 बाई 80`. The app asks which Sunita. Say `रामपुर वाली`. (Or show a correction: `नहीं, वज़न छप्पन किलो`.) |
| 2:10 to 2:35 | Entries and register | Show the entries listed under the mic and tap 🔊 सुनें on one. Open रिपोर्ट → रजिस्टर छापें / PDF, then reload the page to show nothing was lost. |
| 2:35 to 3:00 | Honesty | What it depends on (Chrome speech service, a Hindi voice, HTTPS) and what is next. |

## Manual checklist (real Android phone, Chrome)

- [ ] Mic permission prompt appears on first tap.
- [ ] Spoken Hindi is recognised.
- [ ] The Hindi voice speaks the replies (or the "no Hindi voice" banner shows).
- [ ] No echo loop: the app does not hear its own read-back.
- [ ] Airplane mode: the offline badge shows, tapping the mic gives the offline message and opens the type box, and typed entries still save.
- [ ] Reload keeps entries.
- [ ] Print / Save as PDF shows Devanagari correctly.
- [ ] The PWA installs ("Add to Home screen") and opens offline.
