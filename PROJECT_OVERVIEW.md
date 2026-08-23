# Virtual Golf Hole Shot Tracker

## Project overview

The Virtual Golf Hole Shot Tracker is a browser-based companion for golf simulators that only provide a static driving range. It lets a golfer play through a visual representation of a golf hole by entering the measured forward and sideways travel of each simulator shot.

The idea comes from a paper-based workflow: draw a hole, establish a scale between inches and yards, hit a shot on the simulator, and plot the result on the drawing. This project recreates that workflow as an interactive web app while automatically handling scaling, shot placement, and distance-to-pin calculations.

The first version will be a static, local-first website. It will not require a backend server, cloud database, or user account.

## Primary goal

Enable a golfer to load an overhead image of a golf hole, calibrate it to real-world yardage, and play the hole by plotting simulator shot results on top of the image.

The experience should be quick enough to use between shots and should not require the golfer to perform coordinate calculations manually.

## Core user experience

### 1. Set up a hole

The golfer selects a JPG or PNG that represents a golf hole. The image could be:

- A hand-drawn hole
- A satellite image
- A course map or illustration the golfer has permission to use

The golfer then configures the hole by:

- Entering a name, hole number, and par
- Marking the tee location
- Marking the pin location
- Entering the known tee-to-pin distance
- Setting the default tee-shot direction

The tee and pin positions, together with the known distance, establish the image scale. The separate tee-shot direction supports doglegs and holes where aiming directly at the pin is not appropriate.

### 2. Aim the shot

The app displays an aim line starting at the current ball position.

- On the tee, the aim line defaults to the direction saved during hole setup.
- On later shots, the aim line defaults toward the pin.
- Before any shot, the golfer can rotate or reposition the aim line to choose a different intended direction.
- The golfer can restore the default using an "Aim at pin" action when applicable.

A custom aim applies only to the current shot. After the ball moves, the next shot receives a new default aim.

### 3. Record the simulator result

The golfer enters:

- Forward travel in yards
- Sideways travel in yards
- Whether the sideways travel was left or right

These measurements are interpreted relative to the selected aim line:

- Forward travel runs along the aim line.
- Sideways travel runs perpendicular to the aim line.
- Left and right are determined from the golfer's perspective while looking along the aim line.

The app calculates the new ball position and plots it on the hole.

### 4. Review the updated hole

After recording a shot, the app displays:

- The new ball position
- A numbered shot marker
- The actual path from the previous position
- The intended aim line
- The straight-line distance remaining to the pin
- The shot history for the current hole

The golfer can undo or edit an incorrectly entered shot.

## Visual design concept

The primary interface is an overhead hole viewer with the selected image as its background. A separate interactive overlay displays:

- Tee and pin markers
- Current ball position
- Yardage grid
- Aim direction
- Shot paths and numbered endpoints
- Distance information

The background image is visual context only. All gameplay locations and calculations use an image-independent coordinate system measured in yards. The app converts those coordinates to screen positions when drawing. This keeps the underlying round accurate when the viewer is resized or zoomed.

On larger screens, the hole viewer and shot controls can appear side by side. On smaller screens, the controls can move below the viewer.

## MVP scope

The first playable version should include:

- Load a JPG or PNG hole image
- Mark and edit the tee and pin locations
- Calibrate the image using a known distance
- Configure the default tee-shot direction
- Display an optional yardage grid
- Show and adjust an aim line for each shot
- Enter forward and sideways shot measurements
- Calculate and plot ball positions
- Show distance remaining to the pin
- Display numbered shot paths and history
- Undo or edit shots
- Restart a hole
- Save holes and unfinished rounds locally
- Group saved holes into reusable, ordered courses
- Play a course from start to finish with a running multi-player scorecard
- Add manual putting strokes and advance to the next hole
- Review a separate scorecard for every completed course round
- Export local data as a backup file
- Import a previously exported backup
- Export or import one portable course without replacing the existing library
- Work without a backend or account

## Local-first architecture

The MVP will be deployable as a static website. A host only needs to serve the application's HTML, CSS, JavaScript, and bundled assets.

All gameplay calculations will run in the browser. Hole configurations, uploaded images, rounds, and shots will be stored locally using IndexedDB. IndexedDB is preferred over basic local storage because it can hold structured data and image files.

The app should also be designed so it can later become an installable Progressive Web App and operate while offline. Offline installation is useful but does not need to block the initial playable version.

Because browser data can be cleared and does not automatically follow the user to another device, export and import functionality is an important part of the local-first design.

## Conceptual data model

### Hole

- Unique identifier
- Name and hole number
- Par
- Background image
- Tee position
- Pin position
- Known calibration distance
- Image-to-yard scale
- Default tee-shot direction
- Creation and update timestamps

### Round

- Unique identifier
- Associated hole
- Start and completion timestamps
- Current status
- Ordered collection of shots

### Course

- Unique identifier and name
- Ordered collection of saved hole identifiers
- Creation and update timestamps

### Course round

- Associated course and a snapshot of its ordered holes
- Separate gameplay round for every hole
- Current-hole progress and active/completed status
- Player scorecards, including manually added putting strokes
- Start, update, and completion timestamps

### Shot

- Shot number
- Starting position in yard coordinates
- Selected aim direction
- Forward travel
- Sideways travel and left/right direction
- Calculated ending position in yard coordinates

Derived values, such as the remaining distance to the pin, should normally be calculated from the stored positions rather than treated as the primary source of truth.

## Data ownership and privacy

For the MVP, hole images and gameplay data remain in the user's browser. They are not uploaded to the static hosting provider or a third-party database.

Users are responsible for choosing hole images they are permitted to use, especially when using screenshots, satellite imagery, or commercial course maps.

## Future possibilities

The following features are intentionally outside the initial MVP but should remain possible:

- Optional accounts and cloud synchronization
- Sharing custom holes with other golfers
- Multiple tee boxes and pin locations
- Lie and terrain types
- Hazards and out-of-bounds rules
- Club selection and performance statistics
- Direct import from supported golf simulators
- Mobile companion controls
- Public course libraries and leaderboards

If cloud features are introduced, they should be optional. The local shot-tracking experience should remain usable without an account whenever practical.

## Product principles

- **Fast between shots:** Recording a result should require minimal interaction.
- **Local-first:** The core experience should not depend on an internet connection or server.
- **Image-independent accuracy:** Gameplay data is measured in yards, not tied directly to image pixels.
- **Flexible aiming:** The golfer controls the intended line for every shot.
- **Recoverable data:** Users can export and restore their locally stored holes and rounds.
- **Incremental complexity:** Advanced scoring, accounts, and integrations should not complicate the first playable version.

## Initial implementation decisions

- React and TypeScript provide the frontend foundation, built as static assets with Vite.
- An interactive SVG overlay is used over the hole image for responsive, sharp markers and aim controls.
- IndexedDB stores the complete local application state.
- Backup exports use JSON and embed the locally prepared hole images.
- PWA installation remains a follow-up rather than a requirement for the first playable build.

## Decisions still to make

- Whether calibration should expand beyond tee-to-pin distance to a separate two-point tool
- Rules for determining when the ball is considered holed
- Whether to add full PWA installation and cached offline startup
