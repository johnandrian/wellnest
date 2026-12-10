<p align="center">
  <img src="assets/wellnest-logo.png" alt="Wellnest" width="220">
</p>

<p align="center"><b>Your health, in your own words.</b><br>A voice-first AI health companion and tracker for the web, iPhone, Android, and Telegram.</p>

<p align="center">
  <a href="https://talktothebeak.health"><img src="docs/button-try.svg" alt="Try it at talktothebeak.health" height="52"></a>
  &nbsp;
  <a href="https://helpful-rat-671.convex.site/demo"><img src="docs/button-demo.svg" alt="See an example dashboard" height="52"></a>
  <br>
  <sub>The example dashboard needs no account.</sub>
  <br><br>
  <a href="https://github.com/johnandrian/wellnest/actions/workflows/ci.yml"><img src="https://github.com/johnandrian/wellnest/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
</p>

<p align="center">
  <img src="docs/wellnest-demo.gif" alt="The Wellnest welcome page: an example story finds that joint pain flares on days the air pressure drops, then the example dashboard shows next dose, check-in, and four weeks of trends." width="800">
</p>

## What I built
- **At Cal Hacks 2026 (October 23 to 25, team of two):** a voice-first AI health chat for the web and Telegram on a Convex backend. My teammate [akarik3873](https://github.com/akarik3873) built the message pipeline (Snowflake Cortex with tools, Jina memory) and the Telegram bot. I added streaming voice with Cartesia (spoken questions and replies in the app, voice notes on Telegram), the CREAO symptom analysis, the health supply shopper, and the chat's look. See [the code as submitted](https://github.com/johnandrian/wellnest/tree/432a72a).
- **After the hackathon (November 2026, on my own, 76 commits):** I turned the chat into a full health tracker: a dashboard, medications with reminders and pill-bottle scanning, condition trackers, Apple Health and Health Connect, pattern finding that links worse days to sleep, weather, air pressure, and medication changes, an evening flare forecast, a Care Circle for family, an Action Inbox where the agent's suggestions run only after approval, doctor-ready reports, four languages, and the public welcome page and example dashboard.
- **How it's built:** one TypeScript codebase (Expo and Convex) for web, iOS, and Android. AI and outside services are called only from the server, never with keys in the app. About 29,000 lines, with 41 test files run in CI on every push.

## What it is
Wellnest is a health companion you can talk to. Tell it how you feel, ask a question, or send a photo of a pill bottle, and it answers in plain language, remembers what matters, and keeps your health story organized so the next doctor's visit is easier. It is not a doctor: anything urgent gets a clear "get care now," the nearest ER, and the emergency number.

What it does:
- **Talk or type**, in English, Spanish, Greek or Simplified Chinese, in the app or on Telegram. Replies to spoken questions are spoken back.
- **Remembers you:** past chats, saved facts like allergies, your medications and your appointments.
- **Keeps a journal for you:** symptoms, a daily mood / energy / sleep check-in, pain and CRPS, asthma (peak flow, inhaler use), seizure, and blood glucose trackers, blood pressure, weight, and temperature, and your exercise routine, logged just by mentioning them in chat.
- **Finds your patterns:** what goes with your worse days (sleep, activity, your cycle, a quick weight gain, glucose, a fever, local weather, air pressure, air quality, pollen), how things and lab results changed after a new medication or dose, charts right in the chat with medication changes marked, a summary of your week every Sunday, an evening **flare forecast** when tomorrow's weather has gone with your worse days, and an **air quality alert** when tomorrow's air is forecast to be unhealthy.
- **Reads your wearables:** Apple Health on iPhone and Health Connect on Android (Samsung, Fitbit, Garmin, Oura, Flo...), with gentle check-ins when your numbers change.
- **A tracker first:** the app opens on a dashboard with today's doses by time of day, today's check-in, a movement streak, your next appointment with its top 3 questions, and four weeks of trends, with every tool in a menu on the left, what's waiting under a bell, the chat a tap away at the bottom right, and a short tour the first time.
- **Medications:** reminders with Taken / Skip, doses as a number and a unit, how to take it, history, side effects, refill warnings and your eScript. Scan the pill bottle to add one (in setup too), print a medication list, see possible interactions from the FDA labels, and get a kind nudge when doses are being missed.
- **Health records:** add a lab report or clinic letter as a photo or PDF; it's explained in plain words in your language and each test is followed over time.
- **Appointments and care team:** reminders, suggested questions to ask based on what changed since your last visit (put in your own order; the top 3 show on the dashboard), an appointment prep checklist, notes afterwards, one-tap calling.
- **Free tools without an account:** a printable medication list and the appointment prep checklist.
- **Care Circle:** invite family or carers with a one-time link; they see how you're doing (read only) and get the alerts you pick for them.
- **Gets you care:** doctor-ready visit summaries, PDF reports, read-only share links for carers and doctors, an emergency plan, the nearest urgent care / ER / pharmacy, and telehealth video visits booked only when you confirm.
- **Yours to control:** see everything Wellnest knows, export it, or delete it. Light or dark appearance and four text sizes.

## Privacy and security
- **Where health data lives:** everything a person saves (chats, logs, medications, health records, photos, and files) is stored in Wellnest's [Convex](https://www.convex.dev/security) deployment, which runs on AWS and encrypts all data at rest. API keys live only in the deployment's environment settings, never in the app or this repository, and the app reaches outside services only through the server.
- **Who processes it:** to answer, the server sends the relevant text, photos, or audio to Snowflake Cortex (the AI model), Jina (search vectors and web search), and Cartesia (speech), and, when those features are used, Jev, CREAO, and Telegram. Weather uses only the city's coordinates (Open-Meteo). The full list is on the in-app privacy page (`/privacy`). Wellnest doesn't sell data or use it for ads.
- **Who else can see it:** only Care Circle members the person invites and read-only share links they make. Either can be removed or turned off at any time, and share links can expire.
- **Export and deletion:** Settings → What Wellnest knows about me exports everything as a JSON file and deletes any category or the whole account. Deleting removes the database rows and the stored photos and files, in the background in batches; deleting everything also removes the sign-in sessions and the account. Clear chat only hides messages. See [What Wellnest knows about me](#what-wellnest-knows-about-me).
- **Safeguards:** the agent's proposed actions run only after the person approves them, telehealth visits are booked only after they confirm, the Telegram webhook rejects any request without its secret, and each person can send up to 100 messages a day.
- **Not covered by HIPAA:** Wellnest is a personal project, not a covered entity or business associate under HIPAA, and it has no business associate agreements with the services above. Don't use it to handle patient data for a clinic or health plan. It's not a medical device or a doctor; in an emergency, call 911 or your local emergency number.

## Architecture
The app (Expo / React Native for web, iOS and Android) and the Telegram bot talk to one [Convex](https://convex.dev) backend: database, server functions, scheduler, file storage and HTTP routes. AI and outside services are called from Convex actions, never from the app with secret keys.

```mermaid
flowchart LR
  subgraph Phone["Your phone or browser"]
    App["Wellnest app<br/>(Expo: web, iOS, Android)"]
    HK["Apple Health /<br/>Health Connect"]
  end
  TG["Telegram bot"]
  subgraph Convex["Convex backend"]
    API["Queries and mutations<br/>(chat, journal, meds, visits...)"]
    PIPE["Message pipeline<br/>(action)"]
    SCHED["Scheduler and crons<br/>(reminders, check-ins, visits,<br/>weather, weekly summary)"]
    HTTP["HTTP routes<br/>/telegram /tts /share /creao"]
    DB[("Database and<br/>file storage")]
  end
  subgraph Services["Outside services"]
    CORTEX["Snowflake Cortex<br/>(AI model, vision)"]
    JINA["Jina<br/>(memory, search)"]
    CART["Cartesia<br/>(speech)"]
    JEV["Jev<br/>(routing)"]
    MAPS["OpenStreetMap<br/>(care nearby)"]
    METEO["Open-Meteo<br/>(weather, air, pollen)"]
    PUSH["Expo push"]
    TELE["Telehealth provider"]
    CREAO["CREAO analyzer"]
  end
  HK -- "daily summaries" --> App
  App <--> API
  App -- "voice tokens" --> CART
  TG <--> HTTP
  HTTP --> PIPE
  API --> PIPE
  PIPE --> CORTEX & JINA & JEV
  PIPE --> MAPS & TELE & CREAO
  API & PIPE & SCHED --- DB
  SCHED --> PUSH & METEO
  HTTP -- "read-only report" --> Carer["Carer or doctor<br/>(share link)"]
```

### How a message is answered

```mermaid
sequenceDiagram
  participant U as You (app or Telegram)
  participant C as Convex
  participant J as Jev
  participant M as Jina (memory)
  participant AI as Cortex (AI model)
  U->>C: message (text, voice transcript or photo)
  C->>C: save it, check the daily limit, schedule the pipeline
  C->>J: urgent? shopping? wants an analysis?
  C->>M: embed and find related past messages
  C->>AI: system prompt (facts, meds, appointments, language, emergency plan if urgent) + history + tools
  loop up to 5 tool rounds
    AI-->>C: tool call (log_symptom, find_patterns, show_chart, add_appointment, find_care, ...)
    C-->>AI: tool result
  end
  AI-->>C: reply
  C-->>U: reply (with any charts) appears live (app), on Telegram, spoken if you asked by voice
```

### Data, grouped by feature

```mermaid
flowchart TB
  users(("users"))
  users --- chat["messages · photoUploads · memoryFacts"]
  users --- health["healthDays · weatherDays · checkins"]
  users --- journal["symptomEntries · dailyLogs · trackerEntries · exercises · exerciseLogs"]
  users --- meds["medications · doseLogs · medicationEvents · sideEffects"]
  users --- records["records · labResults"]
  meds -.- drugInfo["drugInfo (shared)"]
  users --- care["visits · careTeam · appointments (telehealth) · emergencyPlans"]
  users --- out["visitSummaries · shareLinks · creaoRuns · agentActions"]
  users --- circle["circleMembers · circleInvites"]
  users --- devices["pushTokens · authSessions"]
```

### Things that happen on a schedule

```mermaid
flowchart LR
  R["Medication reminder due"] --> RM["chat message + push<br/>(Taken / Skip)"] --> RN["schedule next dose"]
  H["Every hour"] --> CI["9 AM local: compare health data<br/>with your usual → maybe a check-in"]
  V["2 h before an appointment"] --> VP["push reminder +<br/>suggested questions if none yet"]
  W["Every day"] --> WD["fetch weather, air quality and pollen<br/>for everyone with a saved location"]
  S["Every hour"] --> SW["Sunday 6 PM local: the week's summary<br/>in the chat + push"]
  A["Every hour"] --> FA["9 AM local: the agent's morning check<br/>→ maybe actions for your OK (push)"]
  F["Every hour"] --> FF["7 PM local: tomorrow's weather vs your patterns<br/>→ maybe a flare forecast (you + Care Circle)"]
  T["15 min before a video visit"] --> TP["push with the join link"]
  D["Delete my data"] --> DB["delete in batches of 200,<br/>rescheduling itself"]
```

## Layout
- `App.tsx`, `src/` — the Expo app.
  - `Welcome.tsx` — the welcome page before sign-in (`soft.tsx` — its cards and buttons, `landing.ts` — what it shows); `SignIn.tsx`; `Privacy.tsx` — the privacy page (`/privacy`); `route.ts` — that address.
  - `Chat.tsx` — the chat and header; `SettingsPanel.tsx` — Settings; `HubPanel.tsx` — the **Health tools** screen, with the floating Chat button; `NotificationsButton.tsx` — the bell; `JournalNotes.tsx` — notes in the Journal (dashboard home in `HomePanel.tsx`, then one screen per tool); `ToolRail.tsx` — the tool menu on the left (slides in on phones); `ChatDrawer.tsx` — the chat as a right-hand drawer on wide screens; `ChatHistory.tsx` — the chat history drawer; `Icon.tsx` + `iconMap.ts` — one icon per idea (`tests/icons.test.ts` checks none repeats); `SegmentTabs.tsx` — the icon tabs inside a tool.
  - `JournalPanel.tsx`, `DailyCard.tsx`, `TrackersSection.tsx` — symptom journal (Log, Trends, and Trackers tabs), daily check-in, pain / asthma / seizure / glucose trackers and blood pressure, weight, and temperature; `TapBars.tsx` — day bars you can tap for a value.
  - `InsightsCard.tsx` — patterns and medication before/after; `ChartCard.tsx` — charts under chat replies.
  - `MedicationsPanel.tsx` — medications, reminders, pill bottle scan (`labelScan.ts`), the dose picker (`DoseInput.tsx`), the printable list (`medList.ts`) and the safety card; `VisitPrep.tsx` — the appointment prep checklist (Visits → Prep); `Tour.tsx` — the first-time tour; `PublicPages.tsx` — the free tools; `ExercisePanel.tsx` — exercise routine; `RecordsPanel.tsx` — health records.
  - `ScheduleEditor.tsx` (+ `medSchedule.ts`) — how often a medication is taken, for the add form and Change schedule.
  - `TodayDoses.tsx` — today's doses on the Medications tab; `DoseBlocks.tsx` — the same doses as Morning, Midday, and Evening on the dashboard; `QuestionList.tsx` — an appointment's questions in the user's order; `DoseCalendar.tsx` — a month of one medication's doses.
  - `theme.ts` — light and dark palettes, text size and `themed()` style sheets; `Motion.tsx` — the shared animations.
  - `feedback.tsx` — the readable line of a server error, yes / no questions, and the toast at the bottom ("Copied", "Saved", and Undo after a delete); `safeArea.ts` — room for the notch and home indicator; `format.ts` — dates, times, and distances in the app's language and units; `useNow.ts` — the current time, refreshed every minute; `saveFile.ts` / `.web.ts` — save a text file the app made (share sheet on phones, download on the web); `DateTimeField.tsx` / `.web.tsx` and `TimesField.tsx` — date and time pickers.
  - `VisitsPanel.tsx` — appointments and care team; `SharePanel.tsx` and `ShareParts.tsx` — Share with my doctor: visit summaries, PDF reports, and share links.
  - `CarePanel.tsx`, `EmergencyCard.tsx`, `TelehealthCard.tsx` — care nearby, emergency plan, video visits.
  - `CirclePanel.tsx`, `JoinPrompt.tsx`, `invite.ts` — the Care Circle, joining from an invite link.
  - `AgentPanel.tsx` — the Action Inbox.
  - `DemoPage.tsx` + `demo/` — the example dashboard (`/demo`): the real Health tools on made-up data, run in the browser (see Welcome page and privacy below).
  - `health.ios.ts` / `health.android.ts` / `health.ts` + `useHealthSync.ts` + `HealthSettings.tsx` — Apple Health / Health Connect sync.
  - `AboutPanel.tsx` — "What Wellnest knows about me". `push.ts` — notifications. `photo.ts` — photos. `i18n.ts` — English, Spanish, Greek, Simplified Chinese.
  - `useVoice.ts`, `speaker.web.ts` / `speaker.ts` — the mic and spoken replies (see Voice below).
- `convex/` — the backend. `schema.ts` has every table.
  - `pipeline.ts` — the message pipeline and the model's tools; `lib/tools.ts` — tool definitions.
  - `chat.ts`, `telegram.ts`, `http.ts`, `voice.ts` — app API, Telegram, HTTP routes, voice.
  - `journal.ts`, `daily.ts`, `trackers.ts`, `exercises.ts` (+ `lib/journal.ts`, `lib/trackers.ts`) — the journal and trackers.
  - `reminders.ts`, `medications.ts` (+ `lib/reminders.ts`, `lib/meds.ts`) — medications; `drugs.ts`, `medScan.ts` (+ `lib/drugs.ts`) — interactions and label scans.
  - `records.ts`, `recordsPdf.ts` (+ `lib/records.ts`) — health records.
  - `visits.ts`, `telehealth.ts`, `care.ts`, `emergency.ts` — appointments, video visits, care nearby, emergency plans.
  - `visit.ts`, `reports.ts`, `share.ts` (+ `lib/report.ts`) — visit summaries, PDF reports, share links.
  - `health.ts`, `checkins.ts` — wearable data and check-ins. `push.ts` — notifications. `me.ts` — facts, export, deletion.
  - `insights.ts`, `weather.ts`, `weekly.ts`, `forecast.ts`, `questions.ts` (+ `lib/insights.ts`, `lib/insightsText.ts`, `lib/weather.ts`) — patterns, charts, medication before/after, weather triggers, the weekly summary, the flare forecast, questions for appointments.
  - `circle.ts` (+ `lib/circle.ts`, `lib/links.ts`) — the Care Circle; links on the app's domain.
  - `agent.ts`, `agentScan.ts` (+ `lib/agent.ts`, `lib/agentRules.ts`) — the agent's Action Inbox: the morning check that proposes actions, approval, and what runs after.
  - `creao.ts`, `shop.ts`, `lib/` — CREAO analysis, the supply shopper, and clients for Cortex, Jina, Cartesia, Telegram, Jev, OpenStreetMap.
- `tests/` — Vitest + convex-test; every outside API is faked.
- `creao/` — the CREAO agent bundle.

## Live
- **Web app:** https://helpful-rat-671.convex.site (also https://talktothebeak.health). Expo web build served by Convex static hosting.
- **Telegram:** [@calhacks2026_bot](https://t.me/calhacks2026_bot) (still pointed at the original hackathon deployment).

## Run
```bash
npm install
npx convex dev          # backend (writes EXPO_PUBLIC_CONVEX_URL to .env.local)
# optional, once the apps are live: EXPO_PUBLIC_APP_STORE_URL (apps.apple.com) and EXPO_PUBLIC_PLAY_STORE_URL
# (play.google.com) add App Store and Google Play buttons to the welcome page's footer on the web (src/landing.ts)
npx expo start --web    # or press i / a for iOS / Android
```
Voice recording, Apple Health / Health Connect, push and PDF sharing need a development build on native (`npx eas-cli build --profile development`), not Expo Go.

```bash
npx vitest run               # tests (outside APIs faked)
npx tsc --noEmit -p .        # app typecheck
npx tsc --noEmit -p convex   # backend typecheck
```

## Convex env vars (`npx convex env set NAME value`)
| Var | What |
|---|---|
| `SNOWFLAKE_ACCOUNT_URL` | `https://<account-identifier>.snowflakecomputing.com` |
| `SNOWFLAKE_PAT` | Snowflake programmatic access token |
| `CORTEX_SHOPPER_MODEL` / `CORTEX_CORE_MODEL` | optional, default `claude-haiku-4-5` / `openai-gpt-5.4` (core must be a Claude/OpenAI model for tools) |
| `CORTEX_VISION_MODEL` | optional; the model for turns with a photo (must accept images; default: the core model) |
| `JINA_API_KEY` | embeddings, search, reader |
| `CARTESIA_API_KEY` | voice (the app's mic and Telegram voice notes); optional `CARTESIA_VOICE_ID` (default: the Sonic voice `db6b0ed5-…`), and `CARTESIA_VOICE_ID_ES` / `CARTESIA_VOICE_ID_EL` for a different voice in Spanish / Greek |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` | bot |
| `JWT_PRIVATE_KEY`, `JWKS`, `SITE_URL` | Convex Auth (`npx @convex-dev/auth` sets these) |
| `CREAO_API_KEY` | `capi_...` key from the CREAO agent's page on agent.creao.ai |
| `CREAO_WEBHOOK_SECRET` | any long random string; goes in the webhook URL so only CREAO's callbacks are accepted |
| `CREAO_APP_ID` | optional, defaults to the Symptom & Biosensor Health Analyzer (`4a2f70bf-4da0-422d-a0e2-9c9bc003fd9c`) |
| `JEV_API_KEY` | TypeSafe Jev key; routes each message (optional `JEV_MODEL`, default `jev-latest`) |
| `CORTEX_SHOPPER_MODEL` | optional; the Snowflake model that reads shopping requests (default: the triage model) |
| `TELEHEALTH_PROVIDER` | unset (default: video visits are hidden), `test` (made-up times for a demo, nothing real booked), or `http` with `TELEHEALTH_API_URL`, `TELEHEALTH_API_KEY` and optional `TELEHEALTH_PROVIDER_NAME` |
| `EXPO_ACCESS_TOKEN` | optional; only if Expo's enhanced push security is on |
| `APP_URL` | the public address used in share links and Care Circle invites (`https://talktothebeak.health`); without it, the deployment's `.convex.site` URL |

## Apple Health
The iPhone app reads **daily summaries** from HealthKit and syncs them to `healthDays` (one row per user per local day): steps, active energy, resting heart rate, HRV (SDNN), sleep (asleep time, overlapping watch/phone logs merged), breathing rate, SpO2, sleeping wrist temperature, weight, blood glucose (a day's average, lowest, highest, share of readings in 70-180 mg/dL, and count, from a sensor or meter that writes to Apple Health), and menstrual flow. Raw samples never leave the phone. Cycle apps like Flo, Clue and the Health app itself write flow logs to Apple Health, so period data comes along without a Flo integration; Garmin, Oura and Whoop also copy much of their data there.
- **Sync:** Settings → Apple Health → Connect asks iOS for read access and sends the last 90 days. After that the app re-syncs when opened or brought back (at most every 30 minutes): the days since the last sync plus two before, because watch data arrives late.
- **Model:** once connected, the core model gets a `get_health_data` tool (1-90 days). It returns averages, the last 3 days compared to the days before, cycle facts (period starts, cycle day, average length), and one line per day.
- **CREAO:** summaries go to a symptom analysis only if the user turns on "Include in symptom analyses". Then empty `biosensor_data`, `cycle_data` and `last_period_start` fields are filled from the last 14 days (vitals) and 90 days (cycle).
- **Disconnect:** removes the link and deletes every synced day. Web and Android show the status and can disconnect, but can't connect (HealthKit exists only on iPhone).
- **Building:** HealthKit doesn't work in Expo Go. Build a development client with EAS (`eas.json` is set up; needs an Apple Developer account): `npx eas-cli build --profile development --platform ios`, install it on the iPhone, then `npx expo start --dev-client`. The bundle id is `health.talktothebeak.wellnest` (`app.json`); change it if you prefer another.

### Android: Health Connect
On Android the same sync reads **Health Connect** (`src/health.android.ts`), where Samsung Health, Fitbit, Garmin, Oura, Google Fit and cycle apps write their data: steps, active calories, resting heart rate, HRV (RMSSD here; iPhone gives SDNN), sleep sessions minus awake stages, breathing rate, SpO2, weight, blood glucose and menstrual flow. There's no wrist temperature on Android. Rows and the link record `source: "health_connect"`. It needs the Health Connect app (built in from Android 14), a development build, the read permissions listed in `app.json`, and `minSdkVersion` 26 (set with `expo-build-properties`).

## Account setup
After someone signs in for the first time (existing accounts too, once), a short setup of four steps runs before the dashboard (`src/Onboarding.tsx`, `convex/onboarding.ts`): language, what they use Wellnest for (symptoms, chronic pain / CRPS, asthma, seizures, medications, mood and sleep, general wellness, caring for someone), medications with reminder times (typed, or scanned from the pill bottle, and editable or removable once added), and emergency contacts (name, phone number and relationship for each, as many as they like up to 10; these are the emergency plan's contacts). The rest waits on a **Finish your profile** card on the dashboard, which lists what's missing and opens just those steps: what to call them with an optional age range and sex, conditions and allergies (saved as facts), their city, connecting Apple Health / Health Connect on phones, and the check-in switches. "Not now" on the card, or finishing them, hides it for good (`onboarding.finishProfile`, `users.profileDoneAt`). Every step can be skipped, "Finish later" keeps what's done, answers already on the account start filled in, and Settings has **Redo account setup** with every step. Finishing posts a welcome in the chat the first time, with tips for what they picked.
- **Tour:** then a card at the bottom walks through the real screens (dashboard, journal, medications, the tool menu, chat, settings), moving the app to each as they tap Next (`src/Tour.tsx`). Skipping or finishing sets `users.touredAt`; Settings has **Show me around again**.
- **Home screen:** the app opens on the dashboard (`src/HomePanel.tsx`), with one to three columns of tiles by the room it has; the bell next to the gear lists what's waiting (actions to approve, doses past due, refills running low: `dashboard.alerts`, `src/NotificationsButton.tsx`), each opening the tool that handles it, and the gear opens Settings from the dashboard or the chat. The round **Chat** button stays at the bottom right of every tool. On a phone, moving between the tools and the chat slides sideways; in a browser window 1100 px or wider the chat is a drawer on the right beside the tools (`src/ChatDrawer.tsx`), opened with the Chat button, closed from the drawer, Ctrl+K (Cmd+K on a Mac) for both, and left open or closed as it was. Settings is in five groups: **Account** (email, redo setup, the tour, sign out), **Appearance** (language, theme, text size, units), **Notifications**, **Connected services** (location, Telegram, Apple Health / Health Connect), and **Privacy** ("What Wellnest knows about me"). In a browser window 768 px or wider, Settings (and "What Wellnest knows about me") slides in over the right half of the page (`src/SideSheet.tsx`; Escape or a tap outside closes it); on phones it drops open full width under the header.
- **Tailoring:** the model is told their name, age range, sex and focus; the Journal shows the trackers they picked (plus any they've used) with the rest behind "More trackers"; and the empty chat suggests a first message for each thing they picked.

## Share with my doctor
**Visits → Share** (`src/SharePanel.tsx`) is one flow for everything a doctor or carer gets: pick the time span (last 30 / 90 days, last year, or custom dates) and the sections once, then how to send it: a **visit summary** (below), a **PDF report**, or a **private link**. The links made so far are listed underneath with their opens and a switch to turn each off. "Make a visit summary" on an appointment opens it with that appointment as the reason.

## Doctor-visit summary
A one-page Markdown summary to bring to an appointment: reason, main concerns, a dated timeline, symptoms (onset, frequency, severity, triggers, what helps), medications, notable Apple Health trends, earlier CREAO analyses (labelled AI-generated) and questions to ask. The core model writes it in the patient's voice from **only** the material it's given: the chat for the chosen period (14, 30 or 90 days; store-link messages and anything hidden by Clear chat are left out), completed CREAO reports, Apple Health summaries if connected, and the user's medications.
- **App:** **Share with my doctor** → Visit summary: optional reason, "Write my summary" (it reads the chosen time span, up to 90 days). The result can be shared as a PDF (iOS/Android: `expo-print` and the share sheet), printed or saved as PDF (web opens a print-ready page), copied as text on every platform (`expo-clipboard`), regenerated, or deleted (after a yes / no question). Earlier summaries stay in a list underneath (`visit.history`, the last 20); one made with "Make a visit summary" on an appointment is attached to it (`visitSummaries.visitId`) and names it.
- **Chat:** "prepare me for my doctor's appointment" makes the model call `prepare_visit_summary`. In the app a note says it's ready; on Telegram the summary itself is sent.
- **Limits:** one at a time, 5 a day.

## Medications and reminders
**Today's doses** come first on the Medications tab and on the dashboard (`src/TodayDoses.tsx`, `reminders.today`): each dose due today with **Taken** and **Skip** (**Taken late** once it's more than an hour past due, and a snooze button until it's answered), and each as-needed medication with **Took one** and the times taken today (tap a time to remove it, with Undo). An answer here is the same answer as on the chat reminder.
- **As needed:** each one shows when the last dose was (today or last night) and, with a limit set, how many of the most allowed were taken in the last 24 hours. Optional limits from the label or the prescriber (**Hours between doses**, **Most in 24 hours**, in the schedule editor) make **Took one** ask first when a dose is too soon ("the next is OK after 10:13 PM") or one too many. It still logs it if the person says so; the app doesn't refuse.
- **Why:** right after **Took one**, "What for?" offers the reasons used before and common symptoms, or something typed; a skipped dose asks "Why?" (forgot, side effects, ran out, felt fine, the doctor's advice). Both are saved on the dose log (`reminders.setReason`), shown on the dose, and given to the model with each medication's last 30 days.

The **Medications** tab shows every medication in its own box (two to a row on phones, three on wider screens, so none is missed going down the list) with its dose, schedule, next dose, days of supply left and whether it's paused or stopped (stopped ones are kept for the history). Tap a box and it spans the row with its details:
- **Dose:** a number and a unit picked from chips (mg, mcg, g, mL, tablets, capsules, puffs, drops, units, patches, sprays, or one typed under Other), saved as one line of text in the user's language ("2 tablets") so older doses still read back (`src/DoseInput.tsx`, `src/dose.ts`).
- **Details:** generic name, form (tablet, inhaler, patch...), prescriber, how to take it ("with food", filled from a label scan), notes, and a **different dose at some times** (e.g. 300 mg in the morning, 600 mg at night); the reminder says the right dose.
- **Medication list:** medicine, strength / dose, when and how it's taken, and notes for every current medication, printed or saved as a PDF (`src/medList.ts`).
- **History:** started, paused, resumed, stopped, dose changes and refills, each dated (`medicationEvents`). Pausing cancels reminders; resuming brings them back.
- **Doses by day:** a month calendar of that medication (`medications.calendar`): teal when every dose was taken, amber when some were, red when a past day's doses were skipped or never answered; today stays plain until all its doses are taken; arrows go back a month at a time. Above it, how it's been taken lately (`medications.use`): "Taken 52 of 60 doses in the last 30 days" (a dose counts once it's 2 hours past due, and doses due while it was paused don't count), or for an as-needed one "5 doses on 5 of the last 28 days".
- **Side effects:** dated, with an optional 0-10 severity (`sideEffects`).
- **Refills:** units on hand and per dose; each **Taken** counts one dose off (changing it back puts it back), and when the supply will run out within that medication's warning window (7 days by default) a chat note and a push say so, once until the next refill. The box shows the warning from the same window.
- **eScript:** a photo of the QR code or prescription label, uploaded like a chat photo and kept with the medication.
- **Chat:** "the new pills make me dizzy", "I stopped my ibuprofen", "my sertraline went up to 100 mg" → `update_medication`. The model sees each medication's details, adherence, dose changes and side effects.

### Medication safety
- **Scan a pill bottle:** **Scan a pill bottle** next to **Add a medication** (and in account setup) reads a photo of a pharmacy bottle, box or inhaler with the vision model (`medScan.read`) and fills in the add form: name, generic name, strength, form, prescriber and how often (twice a day becomes 08:00 and 20:00). The directions line is shown above the form, nothing is saved until **Save**, and the photo is deleted once it's read.
- **Possible interactions:** each medication name is looked up once and shared (`drugInfo`, refreshed after 30 days): RxNorm turns brand names and misspellings into ingredients and brands, and openFDA gives the label's drug interactions, warnings, "ask a doctor or pharmacist" and boxed warning text, with the drug classes. When one medication's label names another one you take (by ingredient, brand or class, such as "NSAIDs"), the **Medication safety** card on the Medications tab shows the pair with the label's own sentence, and a chat message says it once per pair in your language. A brand and its generic aren't counted, and names neither service knows are listed so you can ask a pharmacist. The model sees the same list and is told it's label wording, not a judgement. This isn't a full interaction check, and the app says so.
- **Missed doses:** when a reminder fires and three or more doses of that medication in the last week were skipped or left unanswered for 2 hours, a kind note in chat asks whether a different time would work better, at most once a week per medication.
- **Adherence:** visit summaries and PDF reports already list Taken / Skip for each medication.

### Reminders
Each due dose posts a reminder message in the app chat ("💊 Time for your **Ibuprofen** (400 mg). Due 8:00 PM.") with **Taken** / **Skip** buttons and a 15-minute snooze (also on the phone notification); answers go to `doseLogs` (with when Taken was tapped) and can be changed. A snoozed dose is reminded once more unless it's answered by then (`reminders.snooze`). Reminders aren't embedded for memory and aren't read aloud. They're in-app only, not sent on Telegram.
- **Schedules:** at set local times (up to 8) every day, on chosen weekdays, or every other day; every N hours (1-72) from a chosen next dose; or only as needed (no reminders; days of supply aren't counted down). Optionally for a course of N days (a dose due at the very end isn't sent). Up to 20 active reminders. **Change schedule** in a medication's details switches between them and reschedules the next reminder (`medications.update`).
- **Time zones:** the app reports the device's IANA zone (`chat.setTimeZone`) on start; daily times follow it across daylight saving. Until the app has been opened, times are UTC (the model says so). When the zone changes, medications on the old zone, and ones added on UTC before the app knew it (from Telegram), move to the new one and keep their clock times there, with the next reminder rescheduled. The last two days' answers move with their doses, so a dose taken this morning isn't shown or reminded again in the new zone, and a course that ends before the next dose gets no more reminders. A fixed UTC offset is the fallback if the runtime can't resolve the zone. Times show the way the language writes them ("8:00 PM", "20:00").
- **Scheduling:** one scheduled function per reminder (`fire`), which posts the message and schedules the next dose. Stopping cancels it; stale jobs are ignored.
- **Chat:** "remind me to take ibuprofen 400 mg every 6 hours for 3 days" → `set_medication_reminder`; "stop my ibuprofen reminders" → `cancel_medication_reminder`. Visit summaries and reports get each medication with the last 30 days of Taken / Skip.

## Health records
The **Records** tool (`convex/records.ts`, `src/RecordsPanel.tsx`) keeps lab reports, discharge and clinic letters and imaging reports.
- **Adding one:** a photo (the camera on phones, the library on web) or a PDF, up to 15 MB, uploaded and claimed like a chat photo. It's read in the background: photos go to the vision model; PDFs have their text pulled out first (`recordsPdf.ts`, unpdf in a Node action), and a scanned PDF with no text asks for a photo instead. Up to 3 are read at a time.
- **What comes back:** a title, the date on the record, the lab or clinic, a 2-4 sentence plain-language summary in the user's language, and for labs one `labResults` row per test with the value and unit as printed, the reference range, the report's flag (low, high, abnormal or in range) and one plain sentence on what the test means. Test names are kept in standard English so the same test lines up across reports.
- **Fixing it up:** **Rename** gives a record a better title (`records.rename`), and **Fix this value** under a test corrects a misread value or unit (`records.correctResult`): a number gets its flag worked out again from the printed range, and the row says "Corrected by you". With more than 3 records, a search box (titles, places, and test names) and filters (lab results, letters, imaging, out of range) sit above the list.
- **Over time:** **Your tests over time** shows a small bar trend for every test seen more than once or out of range, with the usual range as a band and out-of-range values in amber. Tapping a trend, or **See every result** under a test, opens that test's full history: every result, newest first, with its record, range, and flag (`records.testHistory`).
- **The model:** sees the latest value of each test (out-of-range first) and the newest letters' summaries, and is told to explain in plain words without diagnosing.
- **Your data:** the original file opens inside the app (`src/FileViewer.tsx`: photos full size, PDFs in a frame on the web, the phone's own PDF preview on phones) or can be removed with its results; records have their own row in "What Wellnest knows about me" and are in the export. A note under the list says explanations are AI-written and to check values against the original.
- **Later:** importing from a patient portal (SMART on FHIR).

## Appearance
Settings has **Appearance** (system, light or dark) and **Text size** (four sizes), saved on the account (`chat.setAppearance`). `src/theme.ts` keeps a light and a dark palette checked for WCAG AA contrast; `applyTheme` swaps them in place at the app root, and every style sheet is made with `themed()`, which rebuilds it after a change with font sizes and line heights scaled. On web the page background, `color-scheme` and the slim rounded scroll bars (mint, teal on hover; `public/index.html`) follow it. Dates and times use the app's language, not the phone's, and distances in Care nearby are in miles where that's the unit (US, UK, and a few others, by the saved location's country or else the phone's region), otherwise in miles for people who chose pounds (`src/format.ts`, `src/openingHours.ts`).

**Undo:** deleting a symptom entry, a tracker entry, a side effect, or a saved fact hides it at once and shows "Removed · Undo" for five seconds; the delete runs only after that (`removeWithUndo` in `src/feedback.tsx`).

**The look** follows the "soft" style from Taste Skill (`.claude/skills/soft-skill/`, MIT) and is part of the theme (`src/theme.ts`), so every screen follows it: the top bars and the chat's message box float as rounded white panels (the `bar*` color tokens, `floatingBar()`), corners are round (`radius`), buttons and chips are pills (`ui.button`, `radius.pill`), cards get a wide faint shadow, the small line over a title is in spaced capitals (`kicker()`), and every text style uses Plus Jakarta Sans, bundled with the app and loaded before the first screen (`useAppFonts`).

## Photos
Ask about a photo: a pill bottle, a prescription label, lab results, a rash or a wound.
- **App:** the camera button picks from the library (web) or takes / picks a photo (iOS/Android). It's shrunk to at most 1600px, uploaded to Convex file storage with a one-time upload URL, claimed by the uploader (`chat.claimUpload`), then sent with the message; `send` only accepts the sender's own unused upload of an image under 8 MB. The chat shows the photo in the bubble.
- **Telegram:** photos (the largest size up to 1600px) and images sent as files, with the caption as the question. They're stored the same way, so the app shows them too. Over 8 MB or over the daily limit is refused before downloading.
- **Model:** the photo goes to Cortex as an image content part (a base64 data URL) with that turn only, using `CORTEX_VISION_MODEL` (default: the core model). The system prompt asks it to read labels exactly and say when text is unreadable, to describe skin/wound photos without diagnosing and list what would make them urgent, and never to identify people. Later turns see "[sent a photo]" in the history, not the image.

## Signing in
Email and password (Convex Auth's Password provider). The password field has a show / hide button, and sign-up says it needs at least 8 characters. Errors say what happened (`src/authErrors.ts`): an address that isn't an email, a password that's too short, an email that already has an account, a wrong email or password, or no connection. There's no email service, so there's no password reset by email; **Change password** in Settings → Account (`account.changePassword`) asks for the current password, needs 8 characters for the new one, and signs out every other device.

## App lock
On phones, Settings → Privacy → **App lock** asks for a 4 to 6 digit PIN, and Face ID, Touch ID, or a fingerprint when the phone has one set up (`expo-local-authentication`). The PIN is kept in the phone's secure storage (Keychain or Keystore) and never leaves the phone (`src/lockStore.ts`). A lock screen covers the app when it opens and when it comes back after a minute or more away (`src/AppLock.tsx`, `src/lockRules.ts`); 5 wrong PINs make it wait 30 seconds, and "Forgot your PIN? Sign out" turns the lock off and signs out. Turning it off needs the PIN or Face ID / fingerprint. The web has no app lock.

## What Wellnest knows about me
Settings → **What Wellnest knows about me** shows, in one place:
- **Saved facts:** lasting health facts (allergies, conditions, regular medications...) that go into the system prompt on every turn and into visit summaries. The model saves them with `remember_fact` and removes them with `forget_fact` ("I'm not allergic to penicillin after all"); the user can add, edit and remove them. Up to 50, each labelled "saved by Wellnest" or "added by you".
- **Profile and what's stored:** email, location, time zone, voice and Telegram status, and counts of messages (with the date of the first), photos, symptom analyses, Apple Health days, reminders and Taken / Skip answers, and visit summaries. Counts above 200 show as "200+".
- **Who sees what:** which outside services get which data (Snowflake Cortex, Jina, Cartesia, Jev, CREAO, Telegram).
- **Export:** everything as a JSON file (messages without embeddings; photos listed by storage id; share links without their secret tokens; Action Inbox history). Web downloads it; iOS/Android hand the file to the share sheet (`src/saveFile.ts`), so it can be saved to Files or sent on.
- **Delete:** per category (messages with their photos, analyses, check-ins and video visits; health data; medications with their history; the symptom journal; condition trackers; daily check-ins; exercises with their log; appointments and care team; the emergency plan; share links; the Care Circle, both sides, with open invites; the Action Inbox; visit summaries; health records with their files; saved facts), each row showing how many there are, or **everything**, which also deletes the auth sessions, accounts and the user, then signs out. Rows are deleted in batches of 200 by a self-rescheduling mutation. Clear chat still only hides messages; this is where they're actually deleted.

## Languages
Wellnest speaks **English, Spanish, Greek and Simplified Chinese**. The user picks one in Settings or during account setup, or on Telegram with `/language en|es|el|zh`; a new Telegram user starts in their Telegram app's language if it's one of these.
- **Replies:** the core model is told to answer in that language unless the user writes in another one, using everyday words plus the common name of medical terms.
- **Voice:** Cartesia STT (ink-whisper) and Sonic TTS get the language: the app's token carries it (`voice.token`), and `/tts` and Telegram voice notes read it from the user. One Sonic voice speaks all of them unless `CARTESIA_VOICE_ID_ES` / `_EL` is set. Cut-short speech ends with "the rest is in the text" in that language.
- **Also translated:** medication reminder messages (local time format), visit summaries (written in that language), check-ins, telehealth messages and push notifications, the daily-limit and error replies, and the whole app: chat, Settings, every Health tools tab and "What Wellnest knows about me" (`src/i18n.ts`; the typecheck fails if a language is missing a string). Still English: the sign-in screen (the language isn't known yet), microphone error messages, and error text that comes from the server.

## Push notifications
iOS and Android get push notifications (Expo push) for **medication reminders** (with Taken / Skip buttons right on the notification), **appointment updates** and the **weekly summary**. Reminders and appointments can each be turned off in Settings; the weekly summary's switch turns off both its message and its push.
- **Setup:** push needs a development or store build with an EAS project id (`npx eas-cli init` writes it to `app.json`). Optional `EXPO_ACCESS_TOKEN` on the Convex deployment if you turn on Expo's enhanced push security.
- **Devices:** each phone registers its token in `pushTokens` (up to 10 per user; a phone that signs in to another account moves to it). Signing out removes it; tokens Expo reports as `DeviceNotRegistered` are dropped.
- **Web:** the same notifications reach a browser through Web Push once the user taps **Turn on browser notifications** in Settings (or a hint says how to unblock them). The service worker `public/sw.js` shows them, and a click focuses the open Wellnest tab on the right panel. Each browser's subscription is in `webPushSubs` (up to 10 per user, removed on sign-out or when the push service says it's gone); `convex/webPush.ts` sends them. Setup: make a VAPID key pair (`npx web-push generate-vapid-keys`), set `WEB_PUSH_PUBLIC_KEY` and `WEB_PUSH_PRIVATE_KEY` (and optionally `WEB_PUSH_SUBJECT`, a `mailto:` or https address) on the Convex deployment, and `EXPO_PUBLIC_WEB_PUSH_KEY` (the public key) for the web build. Without them the button doesn't show and nothing is sent.

## Offline
Losing the connection in the middle of the app doesn't lose a log. A new symptom, a tracker entry, and Taken, Skip, or Took one are kept on the device (`src/offline.tsx`: a file in the app's documents folder on phones, local storage on the web) and sent, oldest first, when the connection is back, with the time they were logged; a dose keeps the time it was tapped (`at` on `reminders.mark` and `reminders.takeNow`, at most two days back). A banner at the top says the app is offline and how many logs are waiting. Up to 50 wait, for up to a week, each with the account that made it. A log the server refuses later (a medication since removed, for example) is dropped with a message. Changing or removing an entry, chat, and everything else still need a connection, and the app still needs one to open.

## Symptom journal
When someone tells Wellnest how a symptom is ("my headache's a 6 today", "cramps were bad yesterday"), the model logs it with `log_symptom`: one entry per symptom per local day (a second report that day updates it), severity 0-10, an optional note. The **Health tools** button (the filled grid icon) opens a dashboard (the greeting with the name in bold): tiles for today's scheduled doses in Morning, Midday, and Evening blocks, only the ones with a dose (tap a dose to mark it taken, again to undo; refills running low are noted; as-needed medications are in the Medications tool), today's check-in with days logged this week, movement (a dot for each of the last 28 days, filled on days an exercise was done, and today's exercises done), the next appointment with its top 3 questions, **Prepare** (the checklist), and **Share**, and **Insights** (the latest medicine change first, then tomorrow's heads-up, the strongest pattern that heads-up doesn't already name, and today's weather); then four weeks of charts for what the user tracks (picked by their setup focus, each compared with last week), and the emergency plan button last (`convex/dashboard.ts`). On a wide screen no tile is wider than a third of the row, except the doses. The doses tile warns about doses more than an hour past due and unanswered, each trend badge's arrow points the way the number moved (its color and word say whether that's better or worse), and the dashboard refreshes every 5 minutes while it's open, with the date and greeting kept current. Tap a day on a trend card to read its value, and **See all patterns** under the strongest one lists the rest. Every tool is in the menu (`src/ToolRail.tsx`), one short list, each with its own icon: Journal, Medications, Exercise, Visits (with their Prep checklist), Share, Records, Care (care nearby and the emergency plan, with the Care Circle as its second tab), and Actions. It sits on the left when there's room (and folds down to just the icons, remembered in that browser) and slides in from the menu button on a phone; hovering the Wellnest name makes the bird sing. Each tile's arrow opens its tool, and the top bar names the tool under today's date.
- **Journal tab:** three tabs: **Log** (today's check-in, **Write about today** for a note in your own words (kept with its time, read by the model and visit summaries, and any symptoms in it logged a moment later by the model, shown under the note: `journal.addNote`, `src/JournalNotes.tsx`; works offline), and the symptom form with recent entries: any day up to today with an optional time, and tap a recent entry to change it in the same form, `journal.update`), **Trends**, and **Trackers**, with the 14, 30 or 90 day picker at the top of the last two. Trends has a severity bar chart for every symptom (the first five, then **Show all**), each for the chosen days, with Apple Health sleep (dark when under 6 h) and period days underneath; per-symptom summaries (days logged, average, latest, getting better or worse); and patterns such as "Headache averaged 7/10 on days with under 6 h of sleep vs 3/10 otherwise", shown only with at least 3 days on each side and a 1.5-point gap, and labelled as associations, not causes. Bars run from teal for mild through yellow and orange to red for the worst, and the check-in's mood, energy and sleep bars (and the dashboard charts) use the same smooth scale by how good the day was. Tap a chart to read that day's value (`src/TapBars.tsx`).
- **Log a symptom** (`src/SymptomLog.tsx`), near the top of the Journal: big buttons for what's bothering you (your own recent symptoms first, then common ones, or **Something else** to type it), a 0-10 bar that says the level in words (none, mild, moderate, severe, worst), today or yesterday, an optional note and one **Save** button that names what it will save. Recent entries are listed under it with their level and can be removed. Words for the same symptom are saved as one name so they chart and pattern together ("tiredness" and "exhausted" are "fatigue", "tummy ache" is "stomach ache", and the same in Spanish, Greek, and Chinese: `normalizeSymptom`); `npx convex run journal:mergeSymptomNames` renames older entries and the symptoms noted under journal notes once, merging two entries on the same day into one (the higher severity, both notes).
- **Model and summaries:** `get_symptom_journal` gives the model the same summaries, patterns and entries; visit summaries include them. The journal can be deleted from "What Wellnest knows about me".

## The chat
- **Header and check-in:** the header is one line (the name, with "not a doctor" beside it). Today's check-in sits above the messages as one line, "How's today?", that opens into the faces when tapped. On an empty chat the big mic records, like the one by the message box.
- **Message box:** grows with the message up to about five lines, then scrolls. On a computer Enter sends and Shift+Enter starts a new line; on a phone the return key adds a line and the arrow sends.
- **Scrolling:** new messages scroll into view only when you are already at the bottom. Scrolled up, a **New messages** button appears instead, and sending a message always returns to the bottom.
- **Days and times:** a divider names each day (Today, Yesterday, or the date), and the time shows under the last message of each run (one side, within 5 minutes).
- **Photos:** tap a sent photo to open it full size on a dark backdrop.
- **Copy:** long press a message (or use the screen reader's Copy action) to copy its text (`expo-clipboard`).
- **Stop and Try again:** while a reply is being written, **Stop** drops it when it arrives (`chat.stop`; anything the model already did on the way, like logging a symptom, stays). A stopped message or a reply that failed because the model was down (`messages.failed`) gets **Try again** (`chat.retry`), which asks for a new reply without counting toward the daily limit again. Each try is numbered (`messages.run`), so a late reply from an earlier try is dropped.

## Chat history
The menu button at the top left opens every chat, newest first, named after its first message. **New chat** (the pencil) starts an empty one; tapping an old chat continues it, and the model only sees that chat's messages (long-term memory still searches all of them). Reminders, check-ins and Telegram messages go into whichever chat is open. Deleting a chat deletes its messages (`convex/chats.ts`). Messages from before chats existed have no `chatId` and form the user's first chat. The search box above **New chat** matches titles as you type and anything said in a chat through the `search_text` index on messages (`chats.search`), showing the matching line.

## Patterns and triggers
The Journal tab's **What goes with your worse days** card, and the model's `find_patterns` tool, look through the last 90 days of your own logs (`convex/lib/insights.ts`). Each day becomes one number per measure: pain (the highest that day), your three most-rated symptoms, mood, energy and sleep quality, lowest peak flow, reliever puffs, seizures (counted as 0 on seizure-free days after the first one), glucose (the day's average from a sensor, else from readings logged by hand), and blood pressure (the day's highest top number). Each is compared with possible triggers: sleep hours and quality, caffeine drinks and the foods ticked in the check-in's **Food and drinks** row (alcohol the day before, dairy, gluten, sweets, spicy, fried or fast food, a late meal, or a skipped meal; a day with "None of these" counts as a day without them), the previous day's steps, resting heart rate, HRV, period days, a weight gain of 1 kg (2 lb) or more over 3 days (a weight logged in the tracker counts before the phone's), glucose, a fever (a temperature of 38 °C / 100.4 °F or more in the tracker), a skipped scheduled dose that day or the day before (only days with answered doses count, since a dose never marked may well have been taken), and local weather (daily high, humidity, a drop in air pressure, rain, air quality index, pollen). As-needed doses are left out on purpose: they're taken because a day is bad, so they'd only echo it back.
- **How:** split the days at the trigger's median (or yes/no), and keep a pattern only with at least 10 days that have both numbers, 4 on each side, a gap big enough to matter (1 point of pain, half a point of mood) and at least half a standard deviation. Up to 12 are found, two per measure at most, then put together by cause, one line each, strongest first: "On days with a drop in air pressure (9 days): pain 7/10 vs 4.4/10 and mood 2.6/5 vs 3.5/5" (`groupPatterns`, `groupText`), labelled as associations, not causes. A cause whose strongest finding has fewer than 8 days behind it starts "Early sign" (`EARLY_DAYS`). The older journal patterns (3 days a side) still show until these appear.
- **Medication before and after:** for each medication started or dose changed in the last four months, every measure's average in the two weeks before vs the days after (at least four), when the change matters: "Pain since starting Amitriptyline on Oct 26: 3/10, vs 7/10 in the 2 weeks before (better)." Weight is shown before and after too, never called better or worse. Medications that take weeks to work (methotrexate, hydroxychloroquine, sulfasalazine, SSRIs, levothyroxine, and others, by generic or brand name: `slowWeeksFor`) say "too early to tell" instead, once, until that many weeks after they were started.
- **Lab results and medication changes:** for each medication change in the last year, a lab result from before it (up to 6 months) and the latest from 3 weeks to about 6 months after, from uploaded health records, when the value moved: "HbA1c went from 8.3% to 7.2% in the 3 months after changing the dose of metformin (Jun 12), back in the normal range." The main measure's month before each test is added alongside when there's enough data. They show on the insights card, in reports, and to the model.
- **Units:** weight, glucose, and temperature are stored in kg, mg/dL, and °C and shown in lb, mg/dL, and °F unless Settings says kg, mmol/L, or °C (weather too: today's weather, its patterns, the flare forecast, and charts); the model, reports, and summaries use the same units. Weight charts add a 7-day average.
- **Weather** (`convex/weather.ts`, `lib/weather.ts`): Open-Meteo, free and keyless. Saving a location (Settings, chat or a Telegram location) geocodes it and fetches the last two weeks and the next three days; a daily cron refreshes everyone with a location, rewriting the last two weeks so gaps fill in and forecasts become actual readings. Hourly readings become one row per local day in `weatherDays`, kept about a year. Pollen is only reported in Europe. The card and the dashboard show today's weather with the place it's for ("Weather in Berkeley, California today"): the town and state or country from the map lookup (`users.locationPoint.place`, looked up once more for points saved before it was kept), else the location as typed. The model also gets tomorrow's forecast.

## Flare forecast
At 7 PM local time (`convex/forecast.ts`, hourly cron), Wellnest compares **tomorrow's forecast** with the user's own weather patterns (`findPatterns` limited to heat, humidity, a pressure drop, rain, air quality and pollen; `forecastMatches` in `lib/insights.ts`). When the forecast falls on the worse side of one, it posts a short heads-up in the chat with a push (and on Telegram when linked): "**Forecast: a drop in air pressure.** Pain averaged 6/10 on days with a drop in air pressure (9 days), vs 3/10 on other days (20)", labelled a pattern in their own logs, not a prediction. At most one a day, only with a saved location, at most one line per measure; nothing on days with no match. Care Circle members who chose it get their own copy. The dashboard's insight card shows the same "Tomorrow's heads-up", and the model's `find_patterns` result includes it. Settings → **Evening flare forecast** turns it off. Weather is fetched three days ahead so tomorrow is there even in time zones where the daily fetch lands late.

**Air quality alerts** go out at the same time to everyone with a location when tomorrow's US air quality index is forecast at 101 or more: "unhealthy for sensitive groups" advice (people with asthma or lung or heart conditions, older adults, and children cut back on long or hard time outdoors) up to 150, and advice for everyone above that. They're sent even with no pattern, combined with the flare forecast into one message and push when both apply, and skipped when a flare forecast already covers air quality. Settings → **Air quality alerts** turns them off.

## Care Circle
**Health tools → Care → Care Circle** (`convex/circle.ts`, `src/CirclePanel.tsx`). The person invites family or carers: a one-time link (`APP_URL/?join=<token>`, 7 days, up to 10 people counting open invites) with a label ("Mom") and the alerts that person gets: **missed doses** (with the person's own missed-dose nudge in `reminders.ts`), the **flare forecast**, **a message that sounds urgent** (after Wellnest answers a message triage flagged as urgent; it says only that, never what was said, at most every 6 hours: `circle.urgentAlert`), and **nothing logged for 3 days** (journal, trackers, or check-ins, from the 9 AM morning check, once per gap: `circle.quietAlert`). Members who joined before the last two existed have them off until the person turns them on. Opening the link before signing in shows whose circle it is on the welcome page; after sign-in and account setup a prompt explains what joining means (`src/JoinPrompt.tsx`). The person sees each member, can change their alerts or remove them, and gets a chat message when someone joins.
- **What members see (read only):** today's doses (taken, skipped, missed after 2 hours, due), active medications, this week against last week for each measure, the same four-week trend charts as the person's dashboard (in the member's language, the person's units; `dashboard.trendCharts`), when something was last logged, tomorrow's flare forecast, emergency contacts with Call buttons (numbers are cleaned before dialing, as everywhere in the app: `convex/lib/phone.ts` keeps the digits and a leading +, and dials an extension after a pause), and a full 30-day report (the same page as PDF reports). Members can leave at any time.
- **Alerts** go to the member's own chat (and Telegram when linked) with a push, in the member's language. A member can turn off any alert the person picked for them (`circle.mute`, kept on `circleMembers.muted`) and back on; the person still sees what they picked, plus "They turned off" under that member.
- **Deleting** the account removes both sides: the person's members and invites, and the circles they were in. Export includes the circle.

## Action Inbox
The start of Wellnest's agent (`convex/agent.ts`, `convex/lib/agent.ts`). The agent only ever **proposes** an action (`agent.propose`, an internal function, at most 20 open per person); each one carries a title, the reason in plain words, and the logged facts it rests on. **Nothing runs until the person approves it**; approving schedules `agent.execute`, which runs that kind's executor and records what happened, and dismissing ends it. Kinds today:
- **Video visit:** hands off to the telehealth flow, so times appear in the chat and the person still picks one and confirms.
- **Message to the doctor:** a draft the person reads, can change with **Edit draft** before approving (`agent.editDraft`), and copies into their patient portal with **Copy**; nothing is sent.
- **Reminder:** not built yet, so approving it fails and says so.

**Health tools → Actions** (`src/AgentPanel.tsx`) lists what needs the person's OK first (a count on Actions in the menu, and each one under the bell, red when one is urgent: `agent.waiting`, `dashboard.alerts`), each card with Approve and Dismiss and a "Based on" list of its facts, then History with what happened, grouped by week (This week, Last week, Week of Nov 3); new actions appear live. Actions marked `urgent` are red flags: the card shows a fixed "call your care team now, or 911" notice written by the app, not the model.

**The morning check** (`convex/agentScan.ts`, rules in `convex/lib/agentRules.ts`, hourly cron) runs at 9 AM local time and proposes from the person's own logs, with fixed thresholds rather than a model's judgment:
- **High fasting glucose:** the first fasting reading above 130 mg/dL on 3 days in a row, ending today or yesterday, drafts a message to the doctor with the readings and any medication started or changed in the 30 days before.
- **Very low or very high glucose:** a reading under 54 or over 300 mg/dL today is an urgent video visit card. It's also checked the moment a reading is logged, so it doesn't wait for the morning.
- **Getting worse:** pain or a tracked symptom averaging 5/10 or more this week and worse than last week, with no visit or video visit booked, suggests a video visit.

Each rule proposes again only after its cooldown (14 days, or 1 day for the urgent glucose card), whether the earlier one was approved or dismissed. New proposals send one push notification ("Something needs your OK", or the urgent card's title and the call-for-help line) on the "Suggested actions" channel, and tapping it opens the Action Inbox. The chat model can't propose actions yet. For development, `npx convex run agent:proposeSamples '{"userId":"..."}'` adds one of each.

## Welcome page and privacy
Signed out, `src/Welcome.tsx` leads with the tracker and an **example story** (`src/LandingStory.tsx`, data in `src/landing.ts`): four weeks of a made-up person's days that play in as the page opens, in four beats, each something the app really does. Wellnest finds the pattern (bars with the weather days marked), warns about tomorrow, writes the question for the doctor, and shows the change after a medicine. Tabs switch between rheumatoid arthritis (joint pain and drops in air pressure), asthma (reliever puffs and high pollen), and type 2 diabetes (glucose after short nights, and a metformin dose increase); the day the medicine started or changed is marked with a green pill, as on real charts. With reduced motion the finished picture shows straight away. After that come what else Wellnest does, how it works, the free tools and how data stays the user's, in the browser's or phone's language (with a switch), then sign-in or a new account. `/privacy` (`src/Privacy.tsx`) lists what's kept, the services that process it and the choices people have; it's open signed in or not and linked from "What Wellnest knows about me". `public/index.html` adds the description and link-preview tags for the site and invites.
- **Free tools** (`src/PublicPages.tsx`), open to everyone: `/medication-list` (type medicines, then print or save a PDF; kept only in that browser's storage) and `/appointment-checklist` (the prep checklist, ticks kept in the browser). Each ends with "Create an account", which opens sign-up.
- **Look:** the welcome page and the free tools use cards set in a faint tray, pill buttons with the arrow in its own circle (`src/soft.tsx`), small capital tags over headings, more space, and sections that rise in as they scroll into view (`Rise` in `src/Motion.tsx`).
- **Breathing background:** behind the whole welcome page, a fine grid of teal dots swells and fades in a wave that breathes about 9 times a minute (`SPEED` in `src/breathingWave.ts`). Small graphs come and go on it, up to four at a time (two on a narrow screen): mostly trend lines and step lines (like sleep stages through a night), then scatters with a fitted line (like sleep set against pain), dose timelines with a missed dose or two shown as rings, and little bar charts of lit dots, and once in a while a dashed link between two dots with a pulse running along it, like a pattern found between two things, never more than one at a time (the mix is `SHAPE_ODDS`) (`src/BreathingGrid.web.tsx`). Before a graph appears it checks the page under each of its dots and only goes where there are no words, buttons, or cards. The canvas only covers the screen and the dots move with the page as it scrolls. The grid is softer on narrow screens, pauses when the tab is hidden, holds one still frame with reduced motion, and on a phone is a still grid of views (`src/BreathingGrid.tsx`).
- **Example dashboard** (`/demo`, `src/DemoPage.tsx`, `src/demo/`): **See an example dashboard** on the welcome page opens the real **Health tools** (`HubPanel`) for a made-up person with rheumatoid arthritis, in the page's language. Every tool opens with four weeks of sample data: the dashboard, the journal and trackers, exercises, medications with today's doses and the safety check, appointments and the care team, visit summaries and share links, lab results and a letter, the emergency plan, the Care Circle, and an action waiting for an OK. The story is the welcome page's first one (joint pain flares on the days air pressure drops and eases after a methotrexate dose change), and the app's own code works out the charts, patterns, before/after, and tomorrow's heads-up from it.
  - **How it works:** the page loads `src/demo/` as its own bundle (the signed-in app never downloads it). It gives Convex's React hooks a stand-in client (`client.ts`) that runs the app's own query and mutation code from `convex/` in the browser (`server.ts`) against an in-memory database (`db.ts`) filled by `seed.ts`, with the person's words in each language in `content.ts`. `metro.config.js` swaps `@convex-dev/auth/server` for a small stand-in (`authShim.ts`) only for code under `convex/`.
  - **What works:** logging, check-ins, doses, edits, approvals, and the rest change the data until the page is reloaded; nothing is sent to the server. Approving an action finishes it, and a new visit summary is filled in with a ready-made one. Uploads, the model (suggested questions, scans), and outside services say they need a free account, and the chat and Settings show a card to create one. `tests/demo.test.ts` checks that every query and mutation the tools use is there.

## Charts in chat
"Show my pain this month" makes the model call `show_chart` (pain, a symptom, mood, energy, sleep, steps, heart rate, HRV, weight, glucose, peak flow, reliever puffs, seizures, temperature, air quality or pollen; 7-180 days). The chart is saved on the reply (`messages.charts`, up to 3) and drawn under it in the app, one bar per day coloured from good to bad for that measure, with the average, high and low. Days a medication was started or its dose changed get a green pill and band, named under the chart, here and on the dashboard; weight adds a 7-day average. The model gets the same numbers back so it can describe the trend in a sentence; on Telegram that description is the answer.

## Weekly summary
Sunday at 6 PM local time (`convex/weekly.ts`, hourly cron), a short recap in the chat with a push notification (and on Telegram when linked): each measure's average this week against last week (better or worse), medication doses taken from the week's reminders, a medication change from the last month whose effect is clear, and the strongest pattern. Only when something was logged that week, at most once every 6 days, in the user's language; Settings has a switch to turn it off.

## Proactive check-ins
An hourly cron (`checkins.scan`) looks at each Apple Health user whose local time is 9 AM and compares their last few days with their own previous two weeks. If something changed, Wellnest posts one gentle question in the chat, never a diagnosis, for example: resting heart rate and wrist temperature up together ("your body may be fighting something off"), a temperature or breathing-rate jump, lower blood oxygen (flagged urgent), a heart rate rise, three short nights, an HRV drop, much less activity, or glucose well above their usual for two days. At most one check-in a day, the same kind at most every 3 days, only with at least 5 days of history and data from yesterday or today. Replies go through the normal chat, so symptoms get logged in the journal. Settings has a switch to turn check-ins off; they don't send push notifications.

## Telehealth video visits
When something needs a clinician but isn't an emergency (likely needs a prescription or test, symptoms lasting too long, a question for a prescriber, or the user asks), the model calls `suggest_telehealth`, or the user taps **Find a video visit** in the Care tab. Wellnest finds three times from the provider and posts them in the chat as buttons, with a push notification. **Nothing is booked until the user taps a time and confirms**; the confirm dialog says what's shared (the reason, plus today's visit summary if they made one). After booking: a push, a **Join** button in the chat and Care tab, a push 15 minutes before (tapping it opens the visit link), and **Cancel visit** (cancels with the provider; if that fails it stays booked and says so).
- **Never for emergencies:** when triage flags a message as urgent, the tool isn't offered and a call is refused; the model sends people to 911 / the ER with `find_care`.
- **Limits:** one open request at a time, 3 a day; offered times expire after 2 hours.
- **Providers** (`convex/lib/telehealth.ts`): there's no public booking API across telehealth companies (Teladoc, Amwell, Sesame and others offer partner APIs that need an agreement), so providers sit behind a small interface. With `TELEHEALTH_PROVIDER` unset (the default) video visits are hidden everywhere: no Care tab card, no `suggest_telehealth` tool, no "Find a video visit" suggestions, and a request is refused with a pointer to the care team (a visit already booked still shows). `TELEHEALTH_PROVIDER=test` makes up times and bookings, labelled "Test provider: nothing real is booked". `TELEHEALTH_PROVIDER=http` talks to any service that speaks this contract, such as a partner API or a thin proxy in front of one: `GET /slots`, `POST /bookings`, `DELETE /bookings/{id}`, with `TELEHEALTH_API_URL`, `TELEHEALTH_API_KEY` and an optional `TELEHEALTH_PROVIDER_NAME`.

## Find care nearby
The **Care** tab (Health tools) lists the nearest urgent care, ERs, pharmacies or doctors with distance, address, hours (open 24/7 called out), a **Call** button and **Directions** (opens Google Maps or the phone's maps app), above a big emergency call button. Its number comes from the user's country, not the app's language (`src/emergency.ts`): where the saved location is (the map's country code, kept on `users.locationPoint`), else the phone's or browser's region, else the language; 911 in the US, 112 in Greece and most of Europe, 999 in the UK, and so on, with 112 for countries not on the list. The emergency plan's full-screen view uses the same number. It searches around the phone's current location when "Use my current location" is ticked (expo-location, asked only then), otherwise around the saved location, which is geocoded once and kept on the user (`users.locationPoint`) until it changes.
- **Open now:** each place with readable hours says **Open now** or **Closed now**, and **Open now only** hides the rest, with a count of how many were hidden (`src/openingHours.ts` reads the common OpenStreetMap forms such as "Mo-Fr 08:00-20:00; Sa 09:00-14:00", including hours past midnight and later rules overriding earlier ones; anything it can't read counts as unknown, never as open).
- **Data:** OpenStreetMap, free and keyless: Nominatim for geocoding, Overpass for places (`convex/lib/places.ts`), with a descriptive User-Agent. Coverage and hours vary by area, so the app says to call first.
- **Model:** `find_care` gives the same list as Markdown with `tel:` call links and directions links. Urgent messages are told to call it (ER for anything life-threatening, otherwise urgent care) instead of searching the web. The app's Markdown opens `tel:` links; Telegram shows the number as text.

## Daily check-in
"How's today?": mood, energy and sleep quality, 1-5, one tap each (`dailyLogs`). Each row has its icon and names the two ends of its scale (low to great, drained to full, badly to very well). The five answers are drawn faces, a deep frown to a wide smile, each in its color from the app's red-to-teal scale (`src/Face.tsx`, no emoji, so they look the same on every phone and in every browser); the picked one is filled and bigger and the others fade.
- **Pain:** for people who track pain (a setup focus, or a pain entry in the last 30 days), the card on the dashboard and in the Journal has a 0-10 pain row too, so a day is logged in one place (`trackers.checkinPain`, `trackers.logCheckinPain`). A tap saves today's pain as a Pain tracker entry (a second tap changes it, so the day isn't counted twice), and **Same as last time** adds where it hurt and what it felt like from the last day that said. In the chat it is one line above the messages, opening into the card, until it's answered or "Not today", and stays in the Journal tab to change answers. Saying "I'm wiped out" or "slept great" in chat fills it in too (`log_how_i_feel`). The Journal tab charts the three over 14, 30 or 90 days, and patterns compare mood and energy with sleep, activity and period days (at least 3 days each side, a 1-point gap).
- **Food and drinks:** in the Journal's check-in (not on the dashboard or in the chat's one-line check-in), a folded row for caffeine drinks (coffee, tea, cola, or energy drinks, counted with − and +) and foods that day (alcohol, dairy, gluten, sweets, spicy, fried or fast food, a late meal, a skipped meal, or None of these), saved with the check-in (`dailyLogs.caffeine`, `dailyLogs.foods`). "Had 3 coffees" or "pizza and a couple of beers" in chat fills it in too. They're optional and only feed the patterns (see Patterns) and the journal read the model gets.

## Condition trackers
Pain / CRPS, asthma, seizures, and glucose, plus blood pressure, weight, temperature, and period days, each with its own fields, in the Journal tab (`trackerEntries`; several entries a day are fine):
- **Pain / CRPS:** 0-10 score on the same scale as symptoms (`src/SeverityScale.tsx`), body areas, what it feels like (burning, stabbing...), how long, flare, swelling, colour or temperature change, pain on light touch, triggers and what helped. **Same as last time** fills in the body areas and what it felt like from the newest entry that had them. Pain scores also feed the journal's charts and patterns, along with the "Pain" symptom from **Log a symptom** (both are the "pain" series), and can be logged from the daily check-in.
- **Asthma:** peak flow against your personal best (the chart colours 80%+, 50-80% and under 50%), reliever puffs, preventer taken, symptoms (wheeze, cough, tight chest, short of breath), night symptoms, attacks and triggers.
- **My asthma plan:** your best peak flow sits in a small plan card with its green (80%+), yellow (50-80%), and red (under 50%) zones in L/min and what to do in each, with a note to follow your doctor's plan if it differs.
- **Seizures:** type, length, warning signs, triggers, rescue medication, recovery time and what a witness saw, with a reminder to call emergency services first when it's over 5 minutes.
- **Glucose:** a finger-stick or meter reading in your unit (stored in mg/dL, 20-600) with when it was taken (fasting, before or after a meal, bedtime), a daily average chart, and a note that a sensor syncing to Apple Health or Health Connect fills in on its own. "Fasting sugar was 142" or "7.9 mmol/L after lunch" in chat logs it, with urgent advice for very low or very high readings.
- **Vitals:** blood pressure (top and bottom numbers in mmHg, 50-300 over 20-200, and the pulse if taken; the chart colors 130/80 and up, and 180/120 and up with the emergency signs to call for), weight (in your unit, stored in kg; a weight logged here counts before the phone's health data for that day in charts, patterns, and the weekly summary), and temperature (in °F or °C from Settings, stored in °C; 100.4 °F / 38 °C or more is marked as a fever). They're always on the Trackers tab, whatever was picked in setup, and fill the dashboard's 4-week charts when there's room after the ones picked in setup. "BP was 142 over 91" or "I'm at 101.2" in chat logs them.
- **Period:** a day with its flow (light, medium, heavy, or not sure), for anyone without a cycle app that writes to Apple Health or Health Connect. Logged days merge with the phone's (`withLoggedPeriods` in `convex/lib/trackers.ts`; a day logged here counts first): the Journal's period dots, the period factor in patterns, cycle facts for the model, and the CREAO analyzer all use both. "Got my period today" in chat logs it.
- **Logging and editing:** each form has a When row (day and time, never later than now) so an entry can be backdated. Tapping an entry opens it back in the form to change it (`trackers.update`), and past 15 entries a Show all link lists the rest.
- **Chat:** "had a seizure, about 2 minutes, took my rescue med" or "back pain's a 7, burning down my left leg" → `log_condition_event`. The journal read, visit summaries and reports include the trackers.

## Exercise and physio
A routine of exercises (sets × reps or minutes, on chosen weekdays) to tick off each day, with a 14-day strip per exercise (green done, amber missed). Tap an exercise to change it in the same form (`exercises.update`); stopping one can be undone for a few seconds. "Did my stretches" in chat ticks them off (`log_exercise_done`; `add_exercise` adds one). Adherence ("done 9 of 12 scheduled days") goes to the model, visit summaries and reports, and the journal compares symptoms on done vs missed days.

## Appointments and care team
The **Visits** tab holds every appointment (in person, video or phone) with **questions to ask** before and **notes** after (both saved a moment after you stop typing, with a small "Saved"), **Change details** for its title, date and time, kind, and place, **Add to calendar** (a `.ics` file from `src/ics.ts`: downloaded on the web, handed to the share sheet on phones, with an alert an hour before), a **Repeats** choice when adding one (every week, every 2 weeks, or every month, 4, 6, or 12 times; each becomes its own appointment, with times worked out in local time so a clock change doesn't move them), a push reminder 2 hours before, and "Make a visit summary" for it. **Suggest questions** (`convex/questions.ts`) has the model read what changed since your last visit (symptoms, trackers, check-ins, medication changes and side effects, patterns) and write 3-6 specific questions in your own voice and language, without repeating your own notes; you can move any up or remove it (`questions.move`, `questions.remove`), and the first 3 are marked **Top 3**. **Add my question** puts one in your own words at the end (`questions.add`, marked with a person); your own stay first when new ones are suggested, and if the new suggestions come back the same, a short message says there was nothing new in your records. Once a visit is marked done, each question it had gets a **What they said** field (`questions.answer`, saved as you type, moved and removed with its question), which visit summaries and the next visit's suggested questions read; and **Did anything change?** opens Medications for a medicine change, the add form (with the same title) to book the follow-up, or Care to update the emergency plan. They're written automatically with the 2-hour reminder when there are none yet, and the next appointment's top 3 show on the dashboard. **Visits → Prep** (`src/VisitPrep.tsx`, the second tab at the top of Visits, also opened by the dashboard's **Prepare** button) is the appointment prep checklist (a week before, the day before, at the appointment, afterwards, plus pain, asthma and seizure extras for those who track them), ticked per appointment (`visits.checked`, `visits.setChecked`) next to that visit's questions. Above the checklist, **Since your last visit** (`questions.since`) lists what changed from the logs: days logged this week, medicine starts and dose changes, how each medicine has been taken (doses taken of those due in 30 days, or as-needed doses in 28), and the strongest pattern. "The last visit" is the last one with the same clinician when the appointment has one (none for a first visit), so a blood draw doesn't count for the specialist; the card covers at least the last two weeks, like the suggested questions. Items the app can vouch for tick themselves with the reason under them: the symptom log (logged on 5 or more of the last 7 days), the top three questions (3 or more), and the summary (one made for this appointment). Booked telehealth visits show in the same list. The **care team** keeps your doctors, nurses and therapists with one-tap call and email. "I've got the rheumatologist Thursday at 2 with Dr. Lee" → `add_appointment` (local time; the clinician is added to the care team). The model sees upcoming appointments and the care team, and visit summaries include the questions and notes.

## PDF reports
**Share with my doctor** → PDF report makes a report for any date range (last 30 / 90 days, last year, or custom dates up to a year) with the sections you tick: key facts, medications (with adherence, changes and side effects), symptoms and daily check-ins, condition trackers, exercise, health data, appointments and care team, and the emergency plan. It's one self-contained HTML page with inline SVG charts and no scripts (`convex/lib/report.ts`), in your language. On iOS/Android it becomes a PDF (`expo-print`) and opens the share sheet; on web it opens the print dialog to save as PDF.

## Share links for carers and doctors
A **share link** is a private, read-only web page of the sections you pick (`/share/<token>`, `convex/share.ts`). It shows from the start of the chosen time span up to today (at most a year) whenever it's opened, so it's always current. Links last 1, 7 or 30 days or until you turn them off; Share with my doctor shows each link's opens and when it was last opened, and turns links off. Each link has a **QR code** (`src/QrCode.tsx`, drawn dark on white in either theme, encoded by `qrcode-generator`) for a doctor to scan off the screen, and **Preview** opens it the way they'll see it. Turning a link off asks first, since it can't be undone. Tokens are 24 random bytes; the page is served with `no-store`, `noindex`, no referrer and a strict Content-Security-Policy (no scripts, no outside loads, no framing). Deleting your account removes your links. Up to 20 active links.

## Emergency plan
In the **Care** tab: write what the people around you should do (sections of numbered steps, with editable templates for seizures, asthma attacks and pain flares), your emergency contacts, and the asthma action plan your doctor gave you (preventer, reliever, and the well / worse / emergency zones). **Show full screen** (also one tap from the **Open my emergency plan** button at the bottom of the dashboard, shown once there is a plan) gives big text, a call-emergency-services button and tap-to-call contacts; **Share with carers** makes a share link to just the plan that stays on until you turn it off, and shares that same link again each time (`share.emergencyLink`) so carers don't end up with several. On urgent messages the model is given your plan so it can point you to your own steps. Wellnest stores the plan; the templates are general first aid to start from, to check with your doctor.

## Routing (Jev)
Before the model runs, `convex/lib/jev.ts` asks Jev yes/no questions about the message (plus the assistant's previous message):
- **Shopping (proactive):** a period, headache, allergies, low diabetes supplies, post-surgery... The shopper picks the approved items and its store links are shown under the reply. Nothing is bought: the user checks out themselves. Skipped for emergencies.
- **Symptom analyzer:** only with the user's OK. If they want to know what's causing their symptoms, the model offers the CREAO analysis; `analyze_symptoms` is only given to the model once they ask for it outright or say yes (offer lasts 30 minutes).
- **Regular:** everything else goes to the assistant as before. If Jev is down, everything takes this path.

## CREAO symptom analysis
**Agent:** Symptom & Biosensor Health Analyzer, agent ID `4a2f70bf-4da0-422d-a0e2-9c9bc003fd9c`, built on agent.creao.ai (bundle in `creao/`).
**Try the agent:** https://agent.creao.ai/install/4a2f70bf-4da0-422d-a0e2-9c9bc003fd9c?version=44a07c43-9e4d-450f-9265-1862ba775e56

Once the user OKs it (see Routing), the core model calls `analyze_symptoms`. That starts a CREAO run in the background through the API Trigger, and the report (1-3 ranked conditions, red flags, care guidance, disclaimer) arrives a few minutes later as its own message, in the app or on Telegram.
- **Finishing:** CREAO calls `/creao` on the Convex site when the run ends. The webhook URL carries `CREAO_WEBHOOK_SECRET`, and the result is always re-fetched from CREAO rather than trusted from the webhook body. Polling every minute (up to ~20 minutes) covers missed webhooks and local deployments, which CREAO can't call back.
- **Limits:** one analysis at a time per user and 3 a day, since every run spends CREAO credits.
- **Privacy:** the symptoms and any health data the user shared are sent to CREAO. The model is told to say so when it starts a run.

## Health Supply Shopper
Finds over-the-counter health supplies: picks the cheapest approved items that follow the user's rules, then sends Amazon and Walmart links for each one plus a one-tap link per store that fills the user's own cart. We never buy or pay; the user checks out. Runs inside Convex (`convex/shop.ts`, logic in `convex/lib/shopping/`); try it directly with `npx convex run shop:chat '{"text": "restock my period kit today"}'`.

| Kit | Example | Items (priority order) |
|---|---|---|
| Diabetes care | "My sensor is almost out, restock my diabetes kit" | Dexcom Stelo OTC CGM, Dex4 glucose gel, alcohol prep pads, lancets, sensor overpatches |
| Allergy and air quality | "AQI is bad, restock my allergy kit today" | Loratadine 10 mg, NeilMed saline spray, HEPA filter, inhaler spacer |
| Post-surgery recovery | "Day 3 after knee surgery, need wound supplies" | Telfa pads, paper tape, cold pack, Voltaren gel, TheraBand |
| Period care | "Cramps are starting, get my period kit today" | ThermaCare heat wraps, Advil, magnesium glycinate, dark chocolate |
| Headache relief | "I have a pounding headache, get me something" | Acetaminophen 500 mg, Liquid I.V., Be Koool cooling sheets |

**How it works**
1. **Reads the request with Snowflake Cortex** (`lib/shopping/understanding.ts`): kit, items, urgency (within 2 hours / today / 3 days), budget, place. Keyword rules take over if the model is down. The model can only read: the safety rules re-run on the user's exact words, and it can't add products or raise a budget.
2. **Checks live air quality** (Open-Meteo) for allergy orders. At US AQI 101+, the HEPA filter can't be dropped and delivery moves up to today.
3. **Builds the cheapest valid kit** at catalog list prices. Over budget: optional items are dropped from the bottom of the list.
4. **Finds each item at Amazon and Walmart** (`lib/shopping/links.ts`) with Jina web search, limited to each store's site. Only a product page whose title matches the approved product (brand or ingredient, and strength) counts; no store page is loaded or scraped.
5. **Sends the links**: one per item per store (a store search link if no match was found), plus one-tap cart links (Amazon `gp/aws/cart/add.html`, Walmart `affil.walmart.com/cart/addToCart`) that put every found item in the user's own cart.

**Safety rules (in code):** no prescription items (and no OTC swap for one you asked for); never over the stated budget or the profile's cap for that kit; no substitutions (only the exact SKU, brand, or ingredient + strength in the profile); nothing is ever bought for the user; emergencies get a call-911 reply and no order.

**Simulated:** only the demo user's profile (`lib/shopping/data.ts`).

## Voice (Cartesia)
Voice works everywhere the assistant does. In the app, the mic is always there: tap it, speak, tap the red stop button, and the reply is read aloud as it streams in. Typed questions get text replies only (each message remembers whether it was spoken). On Telegram, just send a voice note: the bot answers in text and with a voice note.

**Cartesia features used**
| Feature | Where | How |
|---|---|---|
| **Sonic TTS over WebSocket** (`sonic-3.6`, raw `pcm_f32le`, 44.1 kHz) | Web app | `src/speaker.web.ts` keeps one WebSocket open and plays each audio chunk as it arrives (Web Audio, scheduled back to back), so speech starts after the first chunk instead of after the whole reply. The next reply is generated while the current one plays; **Stop** cancels the context at Cartesia. |
| **Sonic TTS, streamed bytes** (`/tts/bytes`, MP3) | iOS/Android app, Telegram | The app plays `GET /tts?message=<id>`, which Convex streams straight from Cartesia, so playback starts early. Telegram gets the MP3 as a voice note (`sendVoice`). |
| **Batch STT** (`ink-whisper`) | App mic, Telegram voice notes | The app sends its recording (WebM, MP4 or M4A); Convex sends Telegram's Ogg/Opus voice notes. |
| **Access tokens** (`/access-token`, STT + TTS grants, 5 minutes) | App | `voice.token` mints one for a signed-in user, so the API key never ships in the app. |

**How a voice turn works**
1. **In:** the app records with `expo-audio` and calls Cartesia STT with a short-lived token. A Telegram voice note is downloaded by Convex (`getFile`) and transcribed with the server key.
2. **Same pipeline:** the transcript runs through routing, memory, shopping and the model exactly like typed text.
3. **Out:** `convex/lib/speech.ts` turns the Markdown reply into speakable text (no URLs, symbols or "Sources:" lists; long replies stop at a sentence and say the rest is in the text). Store links are shown but never read aloud.

**Safety, privacy and accessibility**
- The Cartesia API key stays in Convex. The app only gets 5-minute tokens, and `/tts` only speaks the signed-in user's own replies.
- Audio isn't stored: recordings and voice notes are sent to Cartesia for transcription and only the text is kept, like a typed message. The Telegram reply quotes what was heard, so a mistranscription is easy to spot.
- Voice notes over 3 minutes, or past the daily message limit, are turned away before any audio is downloaded or sent to Cartesia.
- The Mic button shows every step (waiting for permission, listening, transcribing, speaking), announced to screen readers on web and Android, explains blocked or missing microphones (with Open Settings on iOS/Android), and stops itself after 2 minutes. Spoken replies can be stopped at any time, and leaving the screen discards a recording in progress.
- Speech is optional: if Cartesia fails, the text reply is always there.

**Setup**
1. Create a key at [play.cartesia.ai](https://play.cartesia.ai) and run `npx convex env set CARTESIA_API_KEY sk_car_...` (optionally `CARTESIA_VOICE_ID`).
2. Web: open the app over https (or localhost) and sign in. The browser asks for the microphone on the first tap of the mic button.
3. iOS/Android: voice needs a development build (`npx expo run:ios` / `npx expo run:android`); Expo Go can't record.
4. Telegram: nothing extra; voice notes work once the bot's webhook is set (see below).

**Known limitations**
- STT is batch, not real-time: the transcript comes after you tap Stop, not while you speak, and there's no voice barge-in (tap Stop instead).
- English only (`language: "en"` for STT and TTS).
- On iOS/Android, replies stream as MP3 through Convex (one extra hop) rather than over the WebSocket, because the app can't play raw PCM there. Voice on a real phone still needs testing.
- Web browsers only allow sound after a tap on the page; tapping Send or Mic unlocks it.
- Spoken replies are capped at about 2,500 characters (about 3 minutes of speech).

## Telegram setup
1. `@BotFather` → `/newbot` → token.
2. Register the webhook (needs a public Convex deployment, not local):
   ```bash
   curl "https://api.telegram.org/bot$TOKEN/setWebhook?url=https://<app>.convex.site/telegram&secret_token=$SECRET"
   ```
