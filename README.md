# CanopyAI — Website & Biodiversity Intelligence Platform

Public showcase website + interactive platform prototype built from `canopyai.zip` (**OOTY HACKS 2026 · Mission 02 · Beyond the Canopy**).

All sensor data, detections, and "inference" are **simulated** — this is a front-end demonstration, not a trained model.

## Run it

No build step and no dependencies. Either:

- double-click `index.html`, or
- serve the folder: `python -m http.server 8000` and open `http://localhost:8000`

Use `http://localhost:8000/#platform` to jump directly into the interactive dashboard.

## Structure

```
index.html              Showcase website + integrated CanopyAI platform
css/styles.css          Core Forest Obsidian design system & platform styles
css/website.css         Landing website layout, hero, sandbox, FAQ, responsive styles
js/data.js              Simulated Nilgiri Biosphere dataset
js/app.js               Interactive Mission Control, Lab, Novelty Explorer, Trends
js/website.js           Website navigation, waveform animation, fusion sandbox, mode switching
assets/hero-canopy.svg  Layered Nilgiri shola cloud-forest hero artwork
assets/field-station.svg  Solar bioacoustic & IR camera-trap field station illustration
```

## What's Included

- **Landing Website**: Hero with live bioacoustic waveform card, animated KPI strip, Capabilities, Field Network hardware visual, 4-stage pipeline, interactive Fusion Decision Sandbox, Featured Discoveries linking directly into the app, FAQ accordion, and footer.
- **Interactive Platform** (click **Launch Platform** or any discovery card): Mission Control Bio-Map, Multimodal Analysis Lab (spectrogram + Web Audio playback + camera-trap viewer + fusion engine), Open-Set Novelty Explorer (UMAP scatter + labeling), Ecological Trends, live pipeline simulator, and printable Scientific Report Export. Use **← Back to Website** in the sidebar to return anytime.
