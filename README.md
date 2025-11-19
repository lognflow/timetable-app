# Daily College Timetable Generator

A React Native (Expo) app that creates clash-free weekly timetables for colleges. Administrators record teacher availability and the app automatically builds 09:00–16:30 schedules (tea break 11:00–11:30, lunch break 13:30–14:30) for Section A and Section B across all five working days, with a single PDF export for sharing.

## Requirements

- Node.js 18+
- npm 9+ (installed automatically with Node)
- Android Emulator/Device or Expo Go for quick previews

## Getting started

```bash
cd timetable-app
npm install            # install dependencies (already run once)
npm run android        # or: npm run ios / npm run web / npm start
```

Open the QR code in Expo Go or attach an emulator to view the app.

## Key features

- **Teacher pool** – capture name, subject, and weekly availability for each instructor.
- **Two-section engine** – automatically builds separate tables for Section A and Section B while keeping teachers clash-free across both.
- **Fixed day template** – classes run 09:00–16:30 (Mon–Fri) with an 11:00 tea break and 13:30 lunch break baked in.
- **Clash-free scheduling** – teachers are never double-booked across sections in the same slot and limited by their availability.
- **Visual + PDF output** – responsive tables in-app plus one-tap PDF export via `expo-print` and `expo-sharing`.

## How to use

1. Add every teacher along with their core subject and available hours per week (e.g., 8 hours → 4 hours per section).
2. Tap **Generate timetables** to create clash-free grids for Sections A and B (Monday–Friday). Unplaced hours (if any) are highlighted.
3. Tap **Download as PDF** to save/share the entire timetable pack. On platforms without sharing support, the PDF is written to the app’s documents directory.

## Project structure

- `app/(tabs)/index.tsx` – main timetable builder UI + PDF generator.
- `app/(tabs)/explore.tsx` – in-app documentation describing the workflow.
- `components/*` – shared UI helpers from the Expo template.

## Notes

- Authentication is intentionally omitted per the project brief.
- The scheduling algorithm uses one-hour blocks with fixed tea/lunch breaks; adjust the source if your institute needs a different template or additional sections.
- Feel free to integrate persistent storage (AsyncStorage/Backend) if you need to save teacher pools between sessions.
