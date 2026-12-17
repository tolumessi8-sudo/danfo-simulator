# Danfo Simulator

**MSGAMES** — a realistic 3D danfo (Lagos minibus) driving simulator for Android.

Platform: Android | Engine: Three.js/WebGL | 100% offline

## What is it?

Drive a classic yellow-and-black Lagos danfo through a procedurally built city —
markets, tower blocks, shanties, palms, keke napeps and traffic. Pick up
passengers at bus stops (Oshodi, Ikeja, Yaba, Obalende), collect fares in Naira,
keep your star rating up, and listen for the conductor call-outs:
*"Enter with your change!"*

## Features

- **Fully procedural 3D** — the danfo, traffic cars, kekes, passengers,
  buildings, market stalls and palms are all modeled from curves, extrusions
  and lathe geometry. All textures (asphalt, facades, zinc, liveries) are
  painted in code — zero external assets, 100% offline.
- **Mobile controls** — steer, gas, brake, horn (touch + mouse)
- **Fare economy** — 350 Naira per passenger, star-rating penalties for collisions
- **Live minimap** with bus-stop markers and mission target
- **Procedural audio** — engine drone, horn, boarding chimes (WebAudio)
- **MSGAMES branding** — splash screen, credits, launcher icon

## Build the APK

### Option A — GitHub Actions (recommended)

The workflow definition is included at `ci/android-build.yml`:

1. Copy `ci/android-build.yml` to `.github/workflows/android-build.yml`
   (via the GitHub web editor — one paste, done).
2. Push to `main` — Actions will fetch Three.js, run Gradle and upload the APK.
3. Download the **DanfoSimulator-APK** artifact from the run page.
4. Transfer the APK to your phone and install it.

### Option B — Android Studio

Open the `android/` folder and press Run (or `Build > Build APK(s)`).
Three.js must be present at
`android/app/src/main/assets/game/three.min.js` — the CI fetches it
automatically; locally you can grab it from
https://unpkg.com/three@0.128.0/build/three.min.js

## Project layout

```
android/                        # complete Android Studio project
  app/src/main/assets/game/     # the game (Three.js, offline)
    index.html                  # shell + HUD + touch controls
    textures.js                 # procedural texture factory
    models.js                   # danfo, cars, keke, passengers
    game.js                     # engine: city, traffic, physics, missions
  app/src/main/java/com/msgames/danfosim/
    MainActivity.kt             # WebView host (immersive, offline)
ci/android-build.yml            # CI workflow (copy to .github/workflows/)
```

## Requirements

- Android 5.0+ (API 21), WebGL-capable WebView (any modern device)
- Landscape orientation (enforced)
- No permissions requested

## Credits

MSGAMES (c) 2026 - msgames.nexus@gmail.com
A danfo never truly arrives — but this one is close.
