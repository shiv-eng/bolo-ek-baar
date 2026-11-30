# Bolo Ek Baar (बोलो एक बार)

[![CI](https://github.com/shiv-eng/bolo-ek-baar/actions/workflows/ci.yml/badge.svg)](https://github.com/shiv-eng/bolo-ek-baar/actions/workflows/ci.yml)

**Live app: https://shiv-eng.github.io/bolo-ek-baar/** (open in Chrome on Android or desktop; allow the microphone)

A voice-first visit register for ASHA workers. After a home visit, an ASHA usually writes the same details twice: once in a paper register and again in a government app. The register uses formal language and the app expects typing. With Bolo Ek Baar she taps one button and says what happened, in Hindi or Hinglish. The app pulls out the fields, asks one short question for each thing that is missing, reads the whole entry back, and saves it only after she says yes. A fixed list of danger signs raises a red banner and a spoken alert. Saved entries appear as a paper-register-style page that can be printed or saved as a PDF.

Theme: healthcare access. This is a Round 2 prototype with one core flow: **record one home visit by voice, confirm it, save it, see it in the register.**

> All beneficiaries in this app are fictional demo data.

<p align="center"><img src="docs/demo.gif" alt="Typing one visit: the entry card fills, the read-back appears, the entry is saved; a high-BP case shows the red banner; the two Sunitas are told apart; each saved visit appears in the list on the main screen." width="300"></p>

| Listening | Read-back, tap or say yes | Saved |
| --- | --- | --- |
| <img src="docs/screenshots/00-listening.png" width="240" alt="Status says Listening, speak now, under the opening question, with a large pause button"> | <img src="docs/screenshots/02-readback.png" width="240" alt="The read-back sentence with large Yes and No buttons"> | <img src="docs/screenshots/03-saved.png" width="240" alt="Green Saved card with the entry summary above the big mic"> |

| Danger banner | Two people, same name | Today's work |
| --- | --- | --- |
| <img src="docs/screenshots/04-danger.png" width="240" alt="Red banner: BP is high, tell the ANM today"> | <img src="docs/screenshots/05-choice.png" width="240" alt="The app asks which Sunita, with one button for each"> | <img src="docs/screenshots/07-briefing.png" width="240" alt="Today's work list read aloud, with Previous, Repeat and Next buttons"> |

| Main screen: today's entries | Printed register (for the ANM) |
| --- | --- |
| <img src="docs/screenshots/06-entries.png" width="240" alt="Main screen: the big mic, then today's entries as cards with icons and a Listen button"> | <img src="docs/screenshots/08-print.png" width="480" alt="Print view: paper-style home visit register with a flagged high-BP row"> |

The screenshots and GIF were made by typing the example sentences into the app in headless Chrome, with English captions switched on (they are off by default in the app). They show the real app and its real output; no measurement numbers are shown in them.

## Run it

```
npm install
npm run dev
```

Open the printed `http://localhost:5173` address in **Chrome**, tap the microphone and allow microphone access.

**No keys, accounts, `.env` file or paid service are needed.** To build and test exactly as CI would:

```
npm ci && npm run build && npm test
```

The build is a static site (`dist/`) and can go on any static host over HTTPS. Microphone access needs HTTPS or `localhost`.

**Deployment.** Every push to `main` runs [the CI workflow](.github/workflows/ci.yml): it checks there is no `.env` file, runs `npm ci`, `npm run build` and `npm test` on a clean Ubuntu runner, and only then publishes the build to GitHub Pages. To build for a sub-path yourself, set `BASE_PATH`, for example `BASE_PATH=/bolo-ek-baar/ npm run build`.

## Try it

The app is built for ASHA workers, many of whom are not used to apps. So it has **one main screen** and only two tabs at the bottom: **बोलें** (speak) and **आज के घर** (whose house to visit today). On the main screen there is one big mic. Below it, every saved visit appears straight away as a card in **आज की एंट्री** (today's entries), with icons (🤰 👶 🩺 ⚖️ 💉 📅) and a **🔊 सुनें** button that reads the entry aloud, so she can check it without reading. Tap the mic and say one of these:

1. `रेखा आठवां महीना बीपी 130 बाई 85 वज़न 61 किलो` → read-back, say `हाँ`, saved.
2. `रानी नौवां महीना बीपी 150 बाई 100` → red danger banner and spoken alert before the read-back.
3. `सुनीता सातवां महीना बीपी 120 बाई 80` → "सुनीता देवी रामपुर वाली या सुनीता कुमारी शिवपुर वाली?" Answer `रामपुर वाली`.

While an entry is open, the screen shows one thing at a time: a status line (listening / speaking / type your answer / paused), the current question in large text, and, when the app is waiting for a yes or a choice, big buttons to tap (**हाँ, सही है** / **नहीं, बदलें**, or one button per person). Speaking and tapping do the same thing. The mic button pauses and continues; **रहने दो** cancels; **⌨ लिखें** switches to typing. Saying `रुको` stops and keeps a draft.

At the read-back you can correct a field by voice: `नहीं, वज़न छप्पन किलो` reads back only the weight.

**Type instead.** Tap **⌨ लिखें** under the mic and type the same sentences, in Devanagari or Roman Hinglish, for example `rekha aathvan mahina bp ek sau tees by pachasi wajan ikasath kilo`. Typed input runs through the same parser and dialogue, and it works offline.

**English captions.** They are off by default so the screen stays simple for an ASHA. Reviewers who do not read Hindi: tap the **EN** switch in the top bar once. It shows a small English line under every Hindi message, label and spoken reply, so reviewers who do not read Hindi can follow along. The captions are never spoken and are not printed on the register page.

Other things to try: `पिछली एंट्री हटाओ` (delete the last entry, after a yes), `रुको` (stop and keep a draft), `रहने दो` (cancel), `दोबारा बोलिए` (repeat). Every voice command also has a button. **आज का काम** reads today's due list aloud; say `आगे`, `पीछे` or `दोबारा बोलिए` between lines. At the bottom of the main screen, a folded **रिपोर्ट — ANM / सुपरवाइज़र के लिए** (report for the ANM / supervisor) section has **रजिस्टर छापें / PDF** (prints the paper-style register), JSON export, delete last entry, and, inside **डेमो**, **Load demo data** (resets this device to the fictional seed with no visits).

## What it depends on

- **Chrome's built-in speech recognition** (`SpeechRecognition`, `hi-IN`). In Chrome the audio is sent to the browser vendor's speech service, so voice input **needs a network connection**, and accuracy can differ between devices, accents and noise levels. Browsers without it fall back to typing.
- **A Hindi text-to-speech voice on the phone** for spoken replies (`speechSynthesis`). If none is installed, the app shows replies as text only and says so in a banner.
- **HTTPS or localhost**, which browsers require for microphone access.

Everything else runs on the device: parsing, the dialogue, validation, danger flags and storage (IndexedDB). There is no server.

## How it works

```
mic tap
  → speech recognition (browser)          src/speech/stt.ts
  → text
  → parser: normalise, numbers, fields,   src/nlp/
            name matching, commands
  → dialogue engine: ask for what is      src/engine/engine.ts   (pure function: turn(state, input) → actions)
    missing or doubtful, one at a time
  → danger check                          src/engine/validate.ts
  → spoken read-back (browser TTS)        src/speech/tts.ts
  → spoken "हाँ"
  → saved to IndexedDB on this phone      src/data/db.ts
  → entries list on the main screen       src/ui/VisitList.tsx
  → printed register / JSON export        src/ui/Register.tsx
```

The engine never touches browser APIs. A small driver (`src/engine/driver.ts`) runs its actions: speak, then listen. It is half-duplex: recognition stops before speaking, and listening starts 300 ms after speech ends, so the phone does not hear its own voice. All Hindi strings live in `src/i18n/hi.ts`.

## Safety

- **Nothing is saved as an entry without a spoken (or typed) yes** to the full read-back. Unconfirmed work is kept only as a draft, clearly marked, and never shown as a register row.
- A doubtful value (out of the plausible range, or half a BP reading) is never stored silently. The app asks about that one value.
- **Danger flags are a fixed list**: BP of 140 systolic or 90 diastolic or more, and the words for bleeding, swelling, fits, high fever, not feeding and unconsciousness. The alert only says to inform the ANM today.
- **No medical advice.** The app does not diagnose or recommend treatment.

## Limitations

- Hindi and Hinglish only.
- Recognition accuracy depends on Chrome's service, the accent, the microphone and background noise. Voice input does not work offline; typing does.
- **No sync to any government system** or any server. Data stays in this browser on this phone. Clearing browser data deletes it.
- The beneficiaries are a fixed, fictional seed. Adding new beneficiaries is out of scope.
- The plausible ranges (systolic 70 to 220, diastolic 40 to 140, weight 2 to 120 kg, pregnancy month 1 to 9) are sanity checks for a prototype, **not clinical rules**.
- The parser is rule-based. It understands the phrasings in the tests and close variants, not free conversation.
- The spoken strings have not yet been reviewed by a native Hindi speaker (open item for the team).
- No accuracy, time-saved or adoption numbers are claimed. The register footer shows the average time per entry measured on the device itself, once there are at least 3 entries.

## Decisions

Choices made where the PRD left room, picking the simplest option that needs no keys:

1. **Typed text runs the full dialogue.** When the mic is denied, unsupported or offline, the same engine runs and "listening" means waiting for the next typed message. Typing when no entry is open starts a new entry.
2. **Pregnancy month is not copied from the seed.** The seed month is stale by the time of a visit, so it is only recorded when she says it (rule: never save a guess).
3. **"बच्चा" about a newborn's household keeps the visit type as newborn.** Only an explicit word changes the type, and "child" is treated as compatible with a newborn record.
4. **Out-of-range values she confirms with "हाँ" are kept as said.** The range check exists to catch mishearing; once she confirms, her word stands.
5. **Danger words followed by a negation are not flagged** ("खून नहीं आया", "सूजन नहीं है"). "दूध नहीं पी रहा" is itself a sign and is flagged.
6. **Inline corrections:** `<number> [unit] नहीं [नहीं] <number>` drops the first number. Across turns, the latest value for a field wins.
7. **Names:** the last name-like word in an utterance is used ("रेखा नहीं रानी" picks Rani). Common words and field words are skipped so "महीना" is not heard as "मीना".
8. **A command counts only as the whole utterance or its first words.** A leading "बस" followed by a long sentence is not a stop. "आगे" / "पीछे" are only commands in the briefing.
9. **BP without "by":** "बीपी 120 80" is read as 120/80, since recognisers sometimes drop the word in between. "पर" is accepted as a separator only right after "बीपी".
10. **Decimals and halves:** `2.8 किलो`, `ढाई किलो` (2.5), `डेढ़` (1.5) and `साढ़े तीन` (3.5) are understood, because newborn weights need them.
11. **Noise:** an empty transcript, or a non-zero confidence below 0.5, counts as noise. Chrome reports 0 when it has no score, so 0 is treated as unknown, not low. Sound with no words counts as noise; no sound counts as silence.
12. **Drafts** are saved on the noise and silence ladders, on "रुको", after a speech-service error, after too many unknown names, and when the page is hidden mid-entry. They are listed on the home screen with resume and delete, and are not printed. "रहने दो" deletes the draft of the current entry.
13. **"Load demo data"** resets the beneficiaries to the seed (due dates relative to today) and deletes all visits on this device, after a confirmation dialog.
14. **Due items:** an item counts as done once a saved visit for that person is dated on or after its due date. Overdue items are listed after today's.
15. **Speaking values back:** "बीपी 280 बाई 80 बोला? सही है?" uses "बाई" between numbers instead of "/".
16. **Visit IDs** are derived from the clock at save time (the engine receives the clock as an input so it stays a pure function).
17. **English captions are off by default.** The screen is for an ASHA, and two languages on every line made it harder to read. A reviewer turns them on with the **EN** switch, and the choice is remembered on the device. Captions are hidden when printing so the register page stays in Hindi.
18. **During an entry the mic button shrinks to 96 px** (the PRD minimum) so the question and the entry card stay on screen.
19. **Tap answers.** Questions that need a yes/no or a choice between people also show large buttons. A tap sends the same words through the same engine as speech ("हाँ", "नहीं", or the person's name and village), so the confirmation rule is unchanged: nothing is saved without a yes to the full read-back.
20. **Two tabs, pause instead of stop.** Navigation is a fixed bottom bar with two tabs, **बोलें** and **आज के घर**. Leaving the entry tab mid-entry pauses the conversation and keeps a draft; a dot on the entry tab shows that an entry is still open. The mic button during an entry pauses and continues; it never ends the entry.
21. **Stats footer** shows the average time per saved entry and the total number of spoken corrections, computed from real `duration_ms` values on the device, and only when there are 3 or more saved entries.
22. **No separate register screen.** Saved visits are listed on the main screen, under the mic, as large cards with icons and a 🔊 button that reads the entry aloud. This matches how an ASHA thinks ("I spoke it, now it is in my list") and needs no reading. The paper-style register table is kept only as the print / PDF output for the ANM or supervisor, and its buttons sit in a folded report section with the demo tools, so they cannot be mistaken for everyday buttons.
23. **The app updates itself and clears old copies.** The service worker checks for a new version on every open and activates it without waiting (`skipWaiting`, `clientsClaim`). Once it is active, `public/sw-reload.js` reloads every open page that still shows an older copy, which also moves phones that opened an older build. On a first visit there is no older copy, so nothing is reloaded. Old caches are deleted. An unfinished entry is kept as a draft when the page reloads.
24. **Show only what was said.** The entry being filled is drawn like a saved entry card: the name, then one chip per value heard so far (amber with a "?" when the app is unsure). Empty fields are not shown. **आज के घर** is one list of house cards with one **सुनाइए** button; while it reads, the current house is highlighted and only back / stop / next are shown. The "saved on phone" chip in the top bar was removed.

## Roadmap

- On-device speech recognition, so voice works fully offline.
- An Android app.
- More Indian languages.
- A real sync path, only with approval from the owners of those systems.
- Review of all spoken strings by native speakers, and extra fixtures from real recorded utterances.

## Tests

```
npm test
```

Vitest runs with a fixed clock (`today = 2026-11-28`):

- `tests/fixtures.test.ts`: the 18 extraction fixtures from the PRD, plus name-matching checks.
- `tests/engine.test.ts`: the 10 dialogue scenarios with a fake `SpeechPort` (happy path, missing field, correction, disambiguation, out of range, danger, noise ladder, silence, never-save-unconfirmed, delete last) and more.
- `tests/nlp.test.ts`: normalisation, the number table, dates, danger words, yes/no.
- `tests/briefing.test.ts`: due list, briefing lines, drafts on page hide and resume.

Manual checks on a real Android phone in Chrome are listed in [docs/demo-script.md](docs/demo-script.md).

## Licence

MIT. See [LICENSE](LICENSE).
