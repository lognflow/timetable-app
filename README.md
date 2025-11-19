# Daily College Timetable Generator

A React Native (Expo) app that creates clash-free weekly timetables for colleges. Administrators can record teacher availability, configure day structures (slots, break placement, duration), visualize the generated grid, and export the final plan as a PDF for sharing with staff and students.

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
- **Flexible day templates** – set number of working days (up to 7), slots per day, slot duration, and break slot index.
- **Automatic scheduling** – round-robin distribution ensures each slot belongs to one teacher only, avoiding clashes.
- **Visual timetable** – responsive table summarizing each day/hour with break indicators.
- **PDF export** – converts the timetable to a printable/downloadable PDF using `expo-print` and shares it via `expo-sharing`.

## How to use

1. Add every teacher along with their subject and available hours per week.
2. Adjust the schedule settings (days, slots, start hour, slot duration, break slot).
3. Tap **Generate timetable** – the grid will show any unallocated hours if capacity is insufficient.
4. Tap **Download as PDF** to save/share the schedule from an Android device. On platforms where sharing isn’t available, the PDF is stored inside the app’s documents directory.

## Project structure

- `app/(tabs)/index.tsx` – main timetable builder UI + PDF generator.
- `app/(tabs)/explore.tsx` – in-app documentation describing the workflow.
- `components/*` – shared UI helpers from the Expo template.

## Notes

- Authentication is intentionally omitted per the project brief.
- The scheduling algorithm works with one-hour blocks; increase slot duration if you need longer sessions.
- Feel free to integrate persistent storage (AsyncStorage/Backend) if you need to save teacher pools between sessions.
