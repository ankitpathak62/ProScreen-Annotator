# ProScreen Annotator

A Windows 10 & 11 desktop screen drawing and annotation application built with **Electron**, **React 19**, **TypeScript**, **Vite**, **Tailwind CSS**, **Framer Motion**, and a layered **HTML5 Canvas Neon Glow & Gradient Engine**.

## Features

- **Always-On-Top Floating UI**: Draggable floating orb button and expandable compact glassmorphic toolbar that remembers its screen position.
- **Neon Glow & Arc-Length Gradient Engine**:
  - Four brush modes: `Normal`, `Neon`, `Gradient`, and `Neon Gradient`.
  - Adjustable Glow Intensity, Glow Radius, Core Brightness, Outer Glow Opacity, and Inner Glow Intensity.
  - Multi-stop Linear, Radial, and Multi-Color gradients that flow organically along drawn strokes, shapes, and highlights.
- **Complete Drawing & Editing Toolkit**:
  - **Freehand Pencil** (mouse, touch, and Windows Pen pressure sensitivity)
  - **Highlighter** (translucent marker with optional soft glow and gradients)
  - **Eraser** with **Stroke Erase** (default — removes entire stroke/object on touch) and **Normal Erase** (freehand partial erasing)
  - **10 Shapes & Arrows**: Rectangle, Rounded Rectangle, Circle, Oval, Straight Line, Arrow, Double Arrow, Triangle, Diamond, and Polygon
  - **Text Tool** with inline editing, font size, bold, and neon glow options
  - **Selection Tool** with move, resize handles, duplicate, z-order controls, and property editing
  - **Temporary / Marquee Mode** with configurable 3s, 4s, 5s, 10s, or 15s auto-fade timers
- **3-Tab Color & Gradient Studio**: Solid Colors (2D SV/Hue/HEX/RGB/Recent), Interactive Gradients (draggable color stops, angle, presets, saved gradients), and Neon Colors.
- **Multi-Monitor & OBS Studio Compatibility**: Per-display native DPI overlays, Display Capture support, and independent toggles to exclude the Toolbar or Floating Button from recordings (`SetWindowDisplayAffinity`).
- **PNG Export & System Tray**: Export transparent-background PNGs or screen + annotation PNGs, customize global hotkeys, and optionally start with Windows.

## Development

```bash
npm install
npm run electron:dev
```

## Build & Windows Installers

```bash
npm run typecheck
npm run dist:win
```

Clean builds are output to `release/`:
- `ProScreen-Annotator-Setup.exe` (64-bit NSIS installer, automatically replaces previous installations)
- `ProScreen-Annotator-Portable.exe` (64-bit portable executable)
