# Fairway Plot

Fairway Plot turns driving-range golf simulator results into a playable overhead golf hole. Upload a drawing or image, calibrate its tee and pin, choose an aim line, and plot each shot using forward and sideways yardage.

The MVP is a static, local-first web application. It has no backend, accounts, analytics, or cloud database. Hole images and round data are stored in the browser with IndexedDB.

## Run locally

Requirements: Node.js 20 or newer.

```powershell
npm.cmd install
npm.cmd run dev
```

The development command prints a local URL to open in a browser.

## Create a production build

```powershell
npm.cmd run build
```

The deployable static site is written to `dist/`. It can be hosted by any static website provider.

## MVP features

- JPG and PNG hole-image import
- Tee, pin, distance, and tee-aim calibration
- Editing for saved hole names, details, images, and calibration
- Adjustable aim line for every shot
- Up to four local players with manual active-player switching
- Separate ball positions, shot histories, and player colors
- Reusable courses made from ordered saved holes
- Persistent multi-hole course rounds and running scorecards
- Manual putting-stroke controls for finishing each hole
- Separate saved scorecards for every completed course round
- Forward and left/right simulator result entry
- Yard-based shot plotting independent of image resolution
- Remaining distance and shot history
- Shot editing, undo, and hole restart
- IndexedDB autosave
- JSON backup export and import, including hole images
- Portable single-course export/import that merges into an existing library
- Responsive desktop and mobile layouts

## Local data

Clearing site data in the browser removes locally saved holes and rounds. Use **Export** to create a backup before clearing browser storage or changing devices.

See [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) for the product design and future direction.
