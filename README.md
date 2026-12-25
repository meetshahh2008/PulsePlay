# PulsePlay

> **Your Music. Your Heartbeat. Your Rhythm.**

PulsePlay is an interactive concept demo built to validate a simple idea: **automatically adapting workout music to your heart rate in real time.**

This prototype simulates the input source (heart-rate readings and wearable connectivity) while running the core experience for real—browser-based audio playback, adaptive track selection, equal-power crossfading, anonymous feedback collection, an optional beta waitlist, and a protected founder analytics dashboard.

No Spotify account, smartwatch, Bluetooth permissions, or user registration are required to try the demo.

---

## Real vs. Simulated

| Layer | Status |
| --- | --- |
| Heart-rate BPM readings | **Simulated** (60–195 BPM manual slider or 55-second scripted workout) |
| Wearable connectivity | **Simulated** (optional visual animation only; no Bluetooth or biometric data collected) |
| Audio playback | **Real** (dual-deck HTML5 `<audio>` through your device's speakers or headphones) |
| Adaptive music engine | **Real** (hysteresis, transition cooldowns, and trend-based cooldown detection) |
| Crossfading & controls | **Real** (equal-power fade, play/pause, seek/progress, volume/mute, retry handling) |
| Feedback, waitlist & analytics | **Real** (persisted in Firebase Firestore) |
| Spotify / streaming APIs | **Disabled** (isolated behind a future-integration boundary) |

> Heart-rate zones shown in the demo are illustrative only and are not medical or exercise recommendations.

---

## Key Features

- **Landing Page** — Explains the concept clearly, outlines the intended 3-step future product vision, and separates what is real from what is simulated.
- **Interactive Manual Mode** — Broad simulated BPM slider (60–195 BPM), quick category presets, BPM-synced heartbeat visualization, live Recharts heart-rate curve, and an explanation log showing why each track changed.
- **Automatic Workout Simulation** — 55-second fictional workout session progressing through *Warm-up → Moderate activity → Increasing intensity → Peak activity → Cooldown* with pause, resume, restart, and exit controls.
- **Dual-Deck Audio Engine** — Uses two independent HTML5 audio elements for smooth equal-power crossfades across desktop and mobile browsers, respecting autoplay policies with explicit user-gesture playback.
- **Closing Experience & Market Validation** — Unbiased three-option closing prompt, optional follow-up reason, conditional 11-question anonymous survey, and a separate consent-gated beta waitlist with duplicate prevention.
- **Privacy & Removal Requests** — Built-in privacy dialog and removal request form for waitlist entries.
- **Private Founder Analytics (`/#admin`)** — Protected by verified Google Sign-In and Firestore security rules. Displays conversion funnels, sentiment charts, preferred streaming platforms, wearable brands, referral sources, CSV export, and a browser exclusion toggle for founder testing.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Charts & Icons:** Recharts, Lucide React
- **Motion:** Framer Motion & CSS compositor animations (with `prefers-reduced-motion` support)
- **Audio:** Dual-deck HTML5 `<audio>` with equal-power volume crossfading
- **Backend & Auth:** Firebase Firestore & Firebase Authentication (Google Sign-In for founder analytics)
- **Rules Testing / Linting:** ESLint with `@firebase/eslint-plugin-security-rules`

---

## Project Structure

```text
src/
├── components/
│   ├── Header.tsx                 # Single-row navigation with Demo Mode indicator
│   ├── Footer.tsx                 # Disclosures & privacy links
│   ├── LandingView.tsx            # Hero, future product steps, category preview
│   ├── DemoDashboard.tsx          # Manual & automatic simulation centrepiece
│   ├── ClosingExperience.tsx      # Emotional hook, feedback survey & beta waitlist
│   ├── FounderAdminView.tsx       # Protected analytics & CSV export dashboard
│   ├── LicensingManifestModal.tsx # Full CC BY 4.0 track attribution manifest
│   ├── LogoDownloadModal.tsx      # HD PNG, JPG & SVG logo export modal (/#logo)
│   ├── PrivacyModal.tsx           # Data handling info & waitlist removal form
│   ├── PulsePlayLogo.tsx          # Vector brand emblem
│   └── ErrorBoundary.tsx
├── data/
│   └── musicLibrary.ts            # 14 verified CC BY 4.0 tracks across 5 energy zones
├── engine/
│   ├── adaptiveMusicEngine.ts     # Zone mapping, hysteresis, trend detection & reasons
│   ├── audioPlaybackEngine.ts     # Dual-deck HTML5 audio & crossfade controller
│   └── simulationEngine.ts        # 55-second workout curve & simulated HR source
├── integrations/
│   ├── spotifyFuture.ts           # Disabled future streaming adapter boundary
│   └── wearableFuture.ts          # Disabled future wearable HeartRateSource contract
├── lib/
│   └── firebase.ts                # Firebase init, connection check & error wrapper
├── services/
│   └── validationService.ts       # Feedback, SHA-256 waitlist, analytics & CSV export
└── types/
    └── pulseplay.ts               # Shared TypeScript interfaces
```

---

## Local Development

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Firebase

Provide your own `firebase-applet-config.json` in the project root (with `projectId`, `appId`, `apiKey`, `authDomain`, `firestoreDatabaseId`, `storageBucket`, and `messagingSenderId`), enable **Google** under Firebase Authentication, and deploy the security rules in `firestore.rules`.

Update the authorized founder email in both `firestore.rules` and `src/components/FounderAdminView.tsx` to match your own verified Google account before deploying.

### 3. Run the dev server

```bash
npm run dev
```

The app runs on `http://localhost:3000`.

### 4. Useful Scripts

```bash
npm run build                    # Production build
npm run preview                  # Preview production build locally
npm run lint                     # TypeScript check (tsc --noEmit)
npx eslint firestore.rules       # Lint Firestore security rules
```

### 5. Useful Routes

- `/` — Landing page
- `/#demo` — Interactive adaptive demo dashboard
- `/#closing` — Closing prompt, anonymous feedback & optional waitlist
- `/#admin` — Protected founder analytics dashboard (verified Google Sign-In required)
- `/#logo` — HD logo download modal (PNG, JPG, and SVG)

---

## Security & Privacy Highlights

- **Default-deny Firestore rules:** Public visitors can only *create* schema-validated documents with server timestamps (`request.time`) and strict field-length limits—never read, list, update, or delete submissions.
- **Founder-only reads:** Private feedback, waitlist emails, removal requests, and analytics require a verified founder Google account enforced by `firestore.rules`.
- **Duplicate-safe waitlist:** Entries are keyed by a SHA-256 hash of the normalized lowercase email address so duplicates are rejected without exposing existing sign-ups.
- **Zero biometric or streaming credentials:** No Spotify OAuth flows, Bluetooth API calls, or secrets are exposed to the client.
- **Safe CSV exports:** Neutralizes leading spreadsheet formula characters before download.

> Review and harden `firestore.rules` for your specific environment before sharing publicly.

---

## Music Attribution & Licensing

All 14 tracks used in the demo are composed by **Kevin MacLeod (incompetech.com)** and licensed under **[Creative Commons: By Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)**, which permits streaming, interactive web playback, commercial/promotional demos, volume automation, and crossfading with attribution.

- **Chill & Warm-Up:** *Chill Wave*, *Dreamer*
- **Steady Rhythm:** *Chill*, *Galactic Rap*, *Rocket Power*
- **High Energy:** *Werq*, *EDM Detection Mode*, *Ouroboros*
- **Peak Intensity:** *Neon Laser Horizon*, *District Four*, *Cloud Dancer*
- **Recovery & Cooldown:** *Deliberate Thought*, *Bittersweet*, *Deep Relaxation*

> These are instrumental electronic, hip-hop-influenced, funk, and ambient tracks because commercial vocal pop songs cannot be legally redistributed or crossfaded publicly without paid master and publishing licenses. For high-traffic public launches, consider self-hosting the licensed MP3 files on your own storage/CDN.

Full per-track credits, ISRC codes (where available), and license links are accessible inside the app via **Music Credits**.

---

## Disclosure

PulsePlay is currently an interactive concept prototype undergoing market validation. Future wearable connectivity and music streaming platform integrations are subject to development, technical compatibility, licensing requirements, and platform approval.
