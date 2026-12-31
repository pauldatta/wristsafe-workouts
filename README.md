# WristSafe Workouts

**Right wrist · Guard on.**

WristSafe Workouts is a static, mobile-first training app for an athlete wearing a right wrist guard or brace for four weeks in January 2027. Every workout runs 45:00, is designed around keeping your right wrist unloaded inside its brace, and places primary gym-floor controls in the **left-thumb reach zone**.

No tracking, no cookies, no accounts, and no external network requests. All progress stays locally on your device in `localStorage`.

> **Medical Disclaimer:** This app provides general fitness programming and educational tips only, with **no safety guarantees**. It is not medical advice and does not diagnose, treat, or clear anyone for exercise. Stop immediately for pain, swelling, tingling, or numbness, and always follow your doctor or physiotherapist regarding brace wear, activity limits, red-flag symptoms, and when it is safe to reload your right wrist.

## Program Structure (January 2027)

The 31-day schedule spans **Friday, January 1 through Sunday, January 31, 2027**, arranged in Monday-to-Sunday rows:

| Phase | Dates | Days | Focus |
| :--- | :--- | :--- | :--- |
| **Ramp-In Weekend** | Jan 1 to Jan 3 | 3 | Learn one-handed setups and test brace comfort |
| **Week 1: Foundation** | Jan 4 to Jan 10 | 7 | Groove 3-second tempos and steady aerobic rhythm |
| **Week 2: Accumulation** | Jan 11 to Jan 17 | 7 | Higher working volume and longer tempo holds |
| **Week 3: Intensification** | Jan 18 to Jan 24 | 7 | Peak force, 4-second eccentrics, and low-impact surges |
| **Week 4: Consolidate** | Jan 25 to Jan 31 | 7 | Light taper and Day 28 milestone, finishing fresh |

Thursday, January 28 marks the **Day 28 four-week milestone**. Days 29 through 31 remain focused on keeping the right wrist unloaded and braced so the plan never assumes early clearance.

## Seven Original Session Archetypes

- **Lower Drive** (Strength): Quads, glutes, hamstrings, and calves with controlled tempo.
- **Steady Pulse** (Cardio): Low-impact aerobic base and calm heart-rate control.
- **Single-Side Strong** (Strength): Left-arm unilateral lifts paired with unloaded bilateral posture work.
- **Climb & Surge** (Cardio): Low-impact incline climbs and rolling threshold surges.
- **Engine & Core** (Hybrid): Posterior-chain strength, wrist-free trunk stability, and cardio bursts.
- **Stride & Spark** (Hybrid): Mixed weekend circuit blending legs, light left-arm work, posture, and surges.
- **Reset & Flow** (Recovery): Easy aerobic flush, mobility, breathwork, and wrist elevation.

## Key Features

- **Exact 45:00 wall-clock timing:** Every session sums strictly to 2,700 seconds across all 31 days, 3 equipment profiles, and 3 intensity presets (`Gentle`, `Standard`, `Spicy`).
- **Three equipment profiles:** Switch anytime between **Full Gym**, **Compact Studio**, and **Home / Minimal**. Movements are selected to be set up and performed using your left hand and legs with your right wrist braced and unloaded.
- **Left-thumb gym-floor ergonomics:** All interactive controls use generous tap targets (44 to 48px+). Mobile navigation and the active timer dock stay anchored at the bottom-left for one-handed use.
- **Live guided 45-minute timer:** Full-focus modal overlay with a drift-corrected clock, SVG countdown ring, optional synthesized Web Audio API chimes, guarded Screen Wake Lock, minimize-to-browse support (without re-binding the running session to another day), and a confirmation dialog before ending mid-session.
- **Custom workout remixer:** Build a fresh 45:00 session for any January day by choosing focus, kit, intensity, and optional floor-transition skipping. Pin favorites, swap individual drills, inspect one expanded exercise at a time, save locally, save and start immediately, or restore the original day.
- **Three-tier wrist check-in and playbook:** Log daily comfort as `Comfy` (green), `Mild tightness` (amber, auto-swaps higher-demand drills), or `Sore or swollen` (red, blocks starting or continuing that day's timer, auto-pauses an active timer for that day, and offers a guilt-free rest day that protects your streak). Includes grouped disclosures for movement guidance, one-handed setup, brace care, cross-education, red-flag stop signs, and JSON export/import with schema validation.
- **Light and dark studio themes:** Respects your operating system preference automatically with zero flash on load, plus a two-state manual toggle.
- **Accessible and first-party:** Self-hosted open-source fonts, local compressed media with `prefers-reduced-motion` and Save-Data fallbacks, WCAG AA verified colors paired with non-color cues, and hash-based routing (`#/today`, `#/plan`, `#/remix`, `#/safety`).

## Form Demos and Local Media Flow

Exercise demos are built to stay quiet, accurate, and Git-friendly with zero external CDN requests:

- **One active player at a time:** Expand a single exercise row in **Today** or **Remix** to view its form demo inline alongside short setup cues and a right-wrist guard reminder. Opening the **45-minute timer** pauses or unmounts the underlying view demo and switches the timer stage to the resolved active step; rest, transition, and text-only steps never linger on a previous drill's clip.
- **AI-illustrated, not clinical advice:** Included clips are short, silent, looping **AI-illustrated** motion references paired with written cues. They are visual practice aids only and carry no safety guarantees or medical clearance.
- **Machine and cable exceptions:** Stationary cardio machines, pin-loaded leg machines, and fixed cable-tower drills do not use demo videos. They display drill-specific **text form cues** directly, with no generic placeholder loops.
- **Motion and data preferences:** Players respect `prefers-reduced-motion`, Save-Data, and user pause by showing a static poster still with explicit play-on-demand. Missing or unapproved clips fall back cleanly to text form cues with zero failed network requests.
- **Adding local assets:** Approved demos live at `public/media/demos/<exercise-id>.mp4` and `public/media/demos/<exercise-id>.webp` (silent H.264 `yuv420p` faststart clips plus lightweight WebP posters) and are enabled through the explicit shipped-file allow-list in `src/data/exerciseDemos.ts`. Keep raw source captures and temporary exports out of Git.

## Local Development

Requires Node.js 22 or newer.

```bash
npm install
npm run dev
```

Useful scripts:

- `npm run dev`: Start the local Vite development server on `127.0.0.1:5173`.
- `npm run typecheck`: Run strict TypeScript checking (`tsc --noEmit`).
- `npm test`: Run the Vitest data-integrity and integration test suites.
- `npm run build`: Build the static production bundle into `dist/`.
- `npm run preview`: Serve the built `dist/` bundle locally on `127.0.0.1:4173`.

## GitHub Pages Deployment

This repository includes `.github/workflows/deploy.yml`, configured with `base: './'` in `vite.config.ts`, hash routing, and `public/.nojekyll`.

1. Push the repository to GitHub with `main` as the default branch.
2. Open **Settings -> Pages** and set **Source** to **GitHub Actions**.
3. Push to `main` or trigger **Deploy to GitHub Pages** manually from the Actions tab. The workflow installs dependencies, runs typecheck, tests, and build, and publishes `dist/`.

## Security and Static Hosting Notes

`index.html` ships a strict first-party Content Security Policy via `<meta http-equiv="Content-Security-Policy">` with no inline scripts, no inline styles, and `connect-src 'none'`. All local storage reads and JSON imports are validated against strict allow-lists, a 256 KB size cap, and prototype-pollution checks.

**Security note: GitHub Pages HTTP header limits:** GitHub Pages does not support custom HTTP response headers, and browsers ignore `frame-ancestors`, `report-to`, `X-Frame-Options`, `X-Content-Type-Options`, and `Permissions-Policy` when delivered inside HTML `<meta>` tags. If you later front this site with a reverse proxy or CDN edge worker, configure these response headers:

- `Content-Security-Policy: frame-ancestors 'none'`
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
