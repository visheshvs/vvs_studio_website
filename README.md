# Studio

A minimalist web application representing a personal creative studio as a digital space.

## Overview

Studio is not a portfolio or a feed. It is a room, drawn in code after a real studio, where creative artifacts live.

## Current Features

- **Studio Homepage**: A 3D room the visitor scrolls through, and a Pages view, one long page without the room (see [The studio room](#the-studio-room))
- **Journal**: Chronological entries with clean reading experience
  - List view with pagination
  - Individual entry view with MDX support
  - Paper-textured cards with realistic journal spread layout
  - Local content storage (CMS-ready architecture)
- **Projects**: Showcase of creative work and experiments
  - Reusable ProjectCard component
  - Live site and GitHub repository links
- **Heard**: A listening log of music I have listened to and rated, in three views that fill the window (see [Heard](#heard))
- **Photobooks**: A shelf of hardcover books with page-turning, designed with a local-only Designer (see [Photobooks](#photobooks))
- **Music**: what is on the turntable (Now Playing), DJ sets, digging, yearly lists and hifi bars, with players from Spotify and SoundCloud
- **Automatic Deployment**: GitHub Actions workflow for static site generation

## The studio room

- On any device with a graphics card, phones included, the home page is the **3D room**. A device that cannot run it, or draws it slowly, gets the **Pages view**. The published page holds the Pages view's words, so it also works without scripts. On an upright phone the wide view stands closer, so it shows the desk, the sofa and the round table and not the whole room.
- `lib/studioHotspots.ts` is the one list of sections, stops and pictures. `lib/roomRoute.ts` holds the scroll route and its feel (`SCROLL`).
- `components/room3d/` is the 3D room: `scene/room.js` builds the room, `engine.ts` moves the camera, `RoomShell.tsx` is the page around it.
- `components/PagesView.tsx` is the Pages view: a moving first picture and all seven sections on one page, as chapters. Its parts are in `components/chapters/`, what it lists is put together in `components/PagesSections.tsx`. Its Projects picture (`computer-projects-*.jpg` in `public/images/room/`) is made by hand from two pictures of the room, so it has to be made again when the computer or its Projects window changes. A visitor who chose the Pages view is sent from a section's own page to that section in it.
- **Room view / Pages view** (`lib/useViewMode.ts`) is remembered in the visitor's browser. **Day / Evening** follows the system's light or dark setting; the switch changes it for that visit only, until the system changes (`lib/light.ts`, which marks `<html data-light>`). Both stand in the room's rail and at the top of every page's room panel. The Pages view has them in a bar of its own (`components/chapters/Options.tsx`; on a phone they are at the foot of its list of sections). On a narrow window (a phone) the room and the sections' own pages share one bar instead: the site's name, day or evening, and a menu (`components/PhoneMenu.tsx`) with the two views as pictures, the music and the sound. The record on the player shows in a strip under the bar from the start.
- **Projects** are written once, in `lib/projects.ts`, with the years in one form for all. `image` is a project's picture: a wide one (16:9, about 960 px across) in `public/images/previews/`. A journal entry takes one the same way, as `image:` at the top of its file. Without one, a plain plate with the name stands there. The **Resume** on the room's computer is the Notion page itself, shown through the address Notion makes for embedding (`lib/contact.ts`).
- Every page of the site has a **room panel** at its side (`components/pages/RoomPanel.tsx`): a picture of the room at that section's stop. On a computer that runs the 3D room, a live view with the same framing fades in over it (`components/room3d/PanelRoom.tsx`). Phones and the Pages view keep the picture.
- Colours for the room's bar and all pages are in `app/tokens.css`.
- Only in `npm run dev`: `/room` is the 3D room on its own (`?debug=1` adds "Save wide view" and a readout, `?test=1` runs a self-test, `?check=1` checks the camera's path), and the Designer takes in photos and music for the room (see below).
- After changing how the room looks, take the pictures in `public/images/room/` again, or the pages and the Pages view show the old one.
- Terms are in [GLOSSARY.md](GLOSSARY.md), the reasons in [docs/adr](docs/adr/0002-home-page-becomes-a-3d-room-built-in-code.md).

### Your own photos in the room

Run `npm run dev`, then open `http://localhost:3000/designer` and choose **Pictures for the room**. Drop a photo on a place: the desktop background, the frame above the computer, or one of the two black frames on the bookshelf. Click the photo to choose the part that stays in sight, and reload the room to see it.

- Photos are kept in `room-pictures/`, which git ignores: the originals as they are, and web copies without the camera's data.
- **Upload to Cloudflare** sends the originals to the private bucket and the web copies of the four photos to the public one, and writes `content/room-pictures.json`. They go live when that is committed and pushed. It needs the same `R2_` values as the photobooks.
- The public bucket lets only the live site and `localhost:3000` load its pictures into the 3D room (its CORS rule). On any other port a published photo is replaced by the drawing; photos still on this Mac show everywhere.

### Photos on the gallery wall

The wall over the record player is the **gallery wall**. Run `npm run dev`, then open `http://localhost:3000/designer` and choose **Gallery wall**. The page shows the wall at its real shape, 2.5 m wide and 1.4 m high, for up to 16 frames.

- Drop photos on the wall, or add an empty frame by its proportion. Drag a frame to move it and a corner to size it; it lines up with the others by itself (hold Option for free placing). Frames can't overlap or leave the wall.
- Each frame has its frame colour, a mat or none, the part of the photo that stays in sight, and a label: title, caption, place and year, all optional.
- The walk goes from left to right until you arrange an order of your own.
- Everything is saved as you go in `content/gallery-wall.json`. The photos stay in `room-pictures/gallery/`, which git ignores, and show in the room and on `/photos` (the Photo Gallery page: one photo at a time, with a preview of all of them) on this Mac at once.
- **Upload to Cloudflare** sends the originals to the private bucket and web copies without the camera's data to the public one. Visitors see the photos after that, once `content/gallery-wall.json` is committed and pushed. It needs the same `R2_` values as the photobooks.
- The size and place of the wall in the room is `WALL` in `lib/galleryWall.ts`. After changing the wall, take the pictures in `public/images/room/` that show it again.

### Your own recordings

In the Designer choose **Music for the studio** and drop MP3, M4A or WAV files on it (MP3 and M4A up to 300 MB each; a WAV is turned into an M4A on this Mac first, and takes its title from a name like `Artist - Album - 02 Title.wav`). The first record starts when a visitor arrives. Most browsers refuse sound before the first click, tap or key on a site, so there it starts with that (`arrive` in `lib/nowPlaying.ts`); it stays quiet for a visitor who paused it earlier in the visit or has the sound switched off, and makes way for films and other players. At the end of a track the next one plays, and after the last the first again. They can be played on the Now Playing page and at the room's turntable, on this Mac at once; the first on the list is on the turntable when the room opens, and its artwork is on the record. An MP3 brings its own title, artist, album and artwork (`lib/id3.ts`); for an M4A, type them in and add the artwork. Tick **One of my DJ sets** to show a recording on the DJ Sets page too. Under **The order**, drag the records, or use the buttons, to choose which is first and what follows; a new recording goes to the end.

- The studio computer shows the rest of the site as windows too: the Music folder and the record in the dock (Now Playing), the Journal as notes, Photos as a photo library (the Photo Gallery and the photobooks' photos), Moving Images as a browser. Each has "See it in the room", and all are in its Window menu.
- Two small extras are in the computer's dock and Studio menu: a **Terminal** that answers a few commands (`lib/roomTerminal.ts`, type `help`), and a **Camera** that shows the room from the monitor's side and lets a visitor take a photo of themselves. The photo is made in the browser and is never sent anywhere; saving it downloads it, and the desktop says so. While the camera is on, the visitor is taken out of their own background and stood in the room (`components/room3d/cutout.ts`). MediaPipe does that in the browser: its runtime is copied from `node_modules` into `public/mediapipe/` by `scripts/copy-mediapipe.mjs` before `npm run dev` and `npm run build` (not kept in git), and its small model `public/mediapipe/selfie_segmenter.tflite` is kept in git. Both are served by this site and only fetched when a camera is turned on. The room's picture is the only one that shows the wall behind the visitor, where a simple kitchen stands, with a passage leading off beside it (`buildKitchen` and the `passage` of `buildShell` in `components/room3d/scene/room.js`); the kitchen is only built for this picture, so the room itself does not carry it. The picture is taken in development with `/room?still=1&force=1&stop=1&from=-1.55,1.50,0.5,0.75,0.95,3.8,72` (add `&light=evening` for the second one) and saved as `public/images/room/from-monitor-day.jpg` and `-evening.jpg`.
- Files are kept in `studio-music/`, which git ignores.
- **Upload to Cloudflare** sends them to the public bucket (`music/`) and writes `content/music-tracks.json`. They go live when that is committed and pushed. It needs the same `R2_` values as the photobooks.
- Anyone can play and download what is uploaded, so only upload what you may share.

## Heard

Heard is the listening log: the music I have listened to and rated, owned or not, at `/heard`. It is presented as a project of its own. (In the code it is still called the listening log: `lib/listeningLog.ts`, `components/listeninglog/`.) Each album, EP, single or compilation is a release, with its first artist and any others, a rating from 0.0 to 10.0, an optional heart, a kind, one or more genres, the year it came out, my thoughts and links to hear it.

In the Designer choose **Heard** (`/designer/log`, only in `npm run dev`):

- Paste an album link from Spotify, Apple Music or Bandcamp and press **Fill in from link**. Apple Music gives everything. Spotify gives the title, artist and cover, and the year, kind and genre come from Apple's catalogue when the names match exactly. Bandcamp turns the server away with a robot check, which is left alone: the names come from the link's address and the rest from Apple's catalogue when it has the release, and the page says what to check or add by hand.
- The form is in two groups: what the link fills in, which can still be changed, and what is yours to add (rating, heart, day, tags and thoughts). A link also starts a look for the release's other links.
- **Top of the year** holds two lists for each year, albums with EPs, and singles. Each is made by hand: tick any number of releases and press **Add to the list** (they join in the order they were ticked), with **Select all**, **Select rated** and **Clear selection** to help, and **Show other years** for releases from other years, grouped by year; or **Start from the ratings**, then remove and reorder. Both the releases to pick from and the list itself sort by rating, artist or title. A list is a draft, kept in the log and seen only here, until **Publish** is pressed and saved. Published lists are in the filters of Heard and have a link of their own. (Drafts are in `content/listening-log.json`, which is as public as the rest of this repo once pushed.)
- The list of releases has each one's rating, heart, day, tags and thoughts in place. **All**, **Rated**, **Not rated** and **To check** narrow it, and so do the coloured kinds beside them, any number at once. **Sort by** puts it in order of the newest, rating, artist or title.
- There is one save button. A bar comes up at the foot of the window as soon as anything is changed, in the form, the top lists or the rows, and saves all of it together (Command S does the same). A row is amber until it is saved, green after, and red with the reason when it could not be.
- **To check** holds what could not be found out by itself, such as a release that Apple Music does not have. **It is right** takes the flag off.
- **A single whose album is not out yet** stays a single, with the album and its day kept beside it. On that day it comes up under **To check**: **Make it the album** fills in the album's details over it and keeps your rating, heart, tags and thoughts, and **Keep the single** leaves it as it is.
- **The other links** (Spotify, Bandcamp, Apple Music, YouTube Music) are looked for by themselves (`lib/findLinks.ts`, `lib/findLinksStore.ts`): Spotify's public page of a playlist's song names its album, and MusicBrainz, the open music database, lists addresses at the stores. A link is only taken for the same artist and title, and only fills an empty box. **Find links** in the list does it for every new release. YouTube and Bandcamp ask programs not to use their search, so what is still missing has a **Search there** link in the form, to be found by hand.
- Everything is saved in `content/listening-log.json` and goes live when that is committed and pushed. Nothing is uploaded.

**Rate what is waiting** (`/designer/log/rate`) goes through the releases that are not rated yet, one at a time: type a rating and press Enter, and it is saved with today's date and the next one comes. **Skip for now** sends one to the back of the pile. The pile can be narrowed by kind and genre, and the last one rated can be brought back. The list of releases in the Designer can also show all, rated or not rated.

Nothing is kept twice. A release with the same store link, or the same first artist and title in any edition, is refused, whether it is added by hand or from a playlist (`lib/sameRelease.ts`). A single and an album that share a name are two releases.

**Bring in a playlist** (`/designer/log/playlist`) adds many releases at once, as not rated:

- Export a Spotify playlist as a CSV file with Exportify and choose the file. Each line is a song.
- **Look up the releases** asks Apple's public catalogue what each song's first artist has out, one artist at a time. Apple allows about twenty questions a minute, so a playlist of 350 songs takes about twenty minutes. It can be stopped and carried on.
- A song with several artists is filed under the first. A deluxe or other edition gives way to the regular one when the artist has both. A song that came out as a single goes under the album or EP that holds it, and stays a single when none does, or when that album is not out yet. A remix or a live take is only filed under a release that holds that very version.
- What Apple does not know is still listed from the playlist's own words, without a tick and marked to check by hand.
- Tick what to keep, change a kind if it is wrong, and press **Add to Heard as not rated**. Nothing is added without a tick, and a release that is in Heard already is pointed out and is added again only on purpose.
- The rules are in `lib/playlistImport.ts`, the questions to Apple in `lib/playlistImportStore.ts`.

Covers are never copied into the log: each release keeps the address of its cover at the store, and two colours read from it. A release without a cover, or whose cover does not come, shows a name plate in those colours.

The log is a page of its own that fills the window, without the site's frame, like a small app. It is one of the projects (`lib/projects.ts`), so the Music and Projects pages both lead to it, in a new tab. It has three views, chosen with the three buttons at the top right, beside **Filters** (the published top lists, the order, kind, any number of genres, year, rating and hearts): **Row** (covers side by side), **Depth** (covers one behind another, in a room that takes the nearest cover's colours) and **List**. It opens in the Row, or in the view last chosen in that browser, with the highest rated first (`FIRST_ORDER` in `lib/listeningLog.ts`). Changing view flies each cover from its place in one view to its place in the next, and the new view opens on the release that was in front. Every view has buttons to the first and the last release. In Row and Depth the release's words sit under the covers between the arrows, and open it as its cover does. The list eases as it scrolls on a wide window, and its covers tip with the scrolling and lift under the pointer. The **Filters** button shows how many filters are on. A release can be logged before it is rated: it shows as NR, and only under the **Not rated** choice. A phone, and anyone who asks for less motion, gets the list. The address follows what is showing, a top list or any filters (`lib/heardLink.ts`), so it can be shared: `/heard?top=2026-albums` opens My Top albums and EPs of 2026, `?top=2026-singles` the singles. **Share** beside a top list, and under the filters, copies it. In Row and Depth the play button left of the views runs a slideshow, one release at a time, until it is paused. The mark at the top left leads to the home page. Its picture on the Projects page (`public/images/previews/heard.jpg`) is a picture of the page itself, with real covers in it. While the log is empty, the page on this Mac shows made-up releases (`lib/listeningLogSample.ts`); the published site never does.

- Rules and tests: `lib/listeningLog.ts`, `lib/listeningLog.test.ts`. Saving and link reading: `lib/listeningLogStore.ts`, `app/api/listening-log/route.dev.ts`.
- The page: `components/listeninglog/` (`ListeningLog.tsx` for the list, filters and opened release, `Stage.tsx` for the covers in the three views and their flight between them).
- The Row view takes after [Discography](https://github.com/dmtrbrl/discography) by Dmytro Barylo and the Depth view after the [Atmospheric Depth Gallery](https://github.com/houmahani/codrops-depth-gallery) by Houmahani Kane (Codrops). The code here was written for this site and uses none of theirs; the page credits both.

## Photobooks

Run `npm run dev`, then open `http://localhost:3000/designer` to design and manage photobooks. The Designer exists only on this Mac and is left out of the live site.

- Drafts, original photos and web copies are kept in `photobook-drafts/`, which git ignores.
- To back drafts and originals up to the private R2 bucket, fill in the `R2_` values from `.env.example` in `.env.local` and restart `npm run dev`.
- `/designer` is the Designer's first page, in departments: **Photobooks** (every book with its published state, publish and unpublish buttons, and links to its files), **The room** (gallery wall, pictures for the room), **Music** (music for the studio, Heard) and **Storage** (the Cloudflare buckets and keys). Each editor's tile says what it holds now.
- Every Designer page sits under one dark bar with the same departments, and links to the site on this Mac and the live site (`components/designer/`, `app/designer/layout.dev.tsx`).
- Files named `*.dev.ts(x)` are left out of the live build.
- `content/photobooks/` holds published designs and is public, like the rest of this repo.
- `npm test` checks the photobook layout rules.
- Code lives in `components/photobook/` and `lib/photobook/`. Terms are in [GLOSSARY.md](GLOSSARY.md), and the reasons for a local-only Designer are in [docs/adr](docs/adr/0001-local-only-photobook-designer.md).

**Save draft** (or Command-S) saves the book on this Mac and backs it up. Changes also save on their own. A draft is never public, and the top bar says whether the book is a draft, published, or published with draft changes. If the same book was saved in another tab, the older tab says so and saves nothing.

**Arrange pages** shows every page at once. Drag a page to another place, or choose it and use the arrow keys. The covers stay. Facing pages that share a photo move together and always start on a left page.

**Remove pages** in Arrange pages (Shift-click to choose several), or with **Remove this page** beside an open page. It asks first when something is on them, the photos stay in the tray, and Undo brings the pages back.

**Laying out.** Shift-click selects several things, to move, line up or space evenly. Command-C, X, V and D copy, cut, paste and duplicate, also onto another page. Double-click a photo to crop it: drag moves it in its frame, scrolling zooms. **Keep original shape** locks a frame to its photo's proportions. **Auto-layout** in the photo tray makes pages from the photos chosen there: blank pages first, then new ones at the end. The tray also marks which photos are used. Rules and tests: `lib/photobook/layout.ts`.

**Music to read with** (beside the cover) suggests a track or album to the reader. Paste a link from SoundCloud or Spotify, or the embed code from Bandcamp (Share / Embed on the track's page). The player shows below the book once the reader asks for it, and nothing is loaded from the other site before that. Spotify plays only a preview to people who are not signed in there.

**Check book** lists empty frames, blank pages, photos that may look blurry, and words in the fold or off the page. **Publish** shows the same list first, and can go ahead anyway.

Fonts are in `lib/photobook/model.ts` (`FONTS`) and `lib/photobook/fonts.ts`; a new one goes in both.

**Edit** on a published book opens its draft. Where there is none, such as in another copy of this folder, it is made from the private backup, or from the published pages when there is no backup. Visitors keep seeing the published version until **Publish changes** and a push.

**Publish** uploads the placed photos to the public bucket and writes the design to `content/photobooks/`. It goes live when that is committed and pushed. Your R2 key needs access to both buckets.

**Export PDF** makes one PDF (front cover, pages, back cover) from the original photos, saved in `photobook-drafts/<book>/export/`.

## The Designer's tools

Everything below exists only on this Mac, in `npm run dev`, under `/designer`.

**Waiting to go live.** Things reach the live site in two steps: Publish and Upload send files to Cloudflare, and the site itself changes only when the code is pushed and merged. The Designer's first page opens with one list of everything that is not live yet, and the bar shows how many there are on every page. Each line says what it needs next (Needs Publish, Needs Upload, Needs a push) and links to where you act on it. The comparison is with GitHub's master as this Mac last saw it: nothing is fetched. Logic in `lib/designerWaiting.ts`; `lib/designerWaitingStore.ts` reads the stores and asks git read-only questions.

**Jump box.** Command-K or Ctrl-K, or "Jump to" in the bar, finds anything the Designer holds: photobooks, wall frames, places in the room, recordings, Heard releases, and the Designer's own pages. A new Designer page should be added to `PAGES` in `lib/designerIndex.ts`, to the bar in `components/designer/DesignerBar.tsx`, and, if it sits directly under `/designer`, to `RESERVED` in `lib/photobook/model.ts`, so that no photobook takes its address (a book titled "Music" gets the address `music-book`).

**Photo library** (`/designer/photos`). Every photo already on this Mac for the site (the photobook drafts', the gallery wall's, the room's), shown once each with the places it is used. It only reads. **From your library** in the photobook editor, the gallery wall and the room's pictures hands chosen photos over as if they had been dropped on the page. A photo is reached only by its id from the list, so no address can read a file outside those folders. Code: `lib/designerLibrary.ts`, `lib/designerLibraryView.ts`, `components/designer/LibraryPicker.tsx`.

**Gallery wall** (`/designer/wall`). Shift-click chooses several frames; they move together, line up, space evenly and come down together, each as one step for Undo. Grid, Row and Salon are ready-made arrangements; **Save this arrangement** keeps the wall under a name in `room-pictures/gallery/arrangements.json` (this Mac only), and using one only moves and sizes frames. Two chosen frames can swap photos, and a photo can be replaced while its frame stays. The year and camera are read from a photo's own data into empty label fields; where it was taken is never read. A small live view of the 3D room shows the wall by day or evening, including photos not uploaded yet (`components/designer/RoomPreview.tsx`, shared with the room's pictures). `/designer/wall?frame=<id>` opens on a frame.

**Pictures of the room** (the Designer's first page). The site shows a still picture of the room for the first moment, before the 3D room runs, and beside each section in the Pages view. Those pictures are photographs of the room, so they are taken again by themselves, in the background, after a photobook is published or unpublished and after the gallery wall's or the room's photos are uploaded. It takes about a minute, needs Google Chrome on this Mac, and replaces the 16 files in `public/images/room/` only when every one of them came out. **Retake the room's pictures** does the same by hand, for the times something else changed the room. The new pictures go live with the next push, like everything else.

**Pictures for the room** (`/designer/pictures`). A place can hold several photos: the room shows one per day, by the visitor's own date. A photo with a season is shown only in that season; while it is that season, the other photos wait. Each photo has its point and a zoom up to 4 times. **Put the previous photo back** returns what a place held before (the last five, in `room-pictures/history.json`, this Mac only). In the files a place still reads as one photo; the others are in an optional list `more`, and `zoom` and `season` are written only when set. The still pictures in `public/images/room` were taken earlier and differ from the live room until retaken.

**Music for the studio** (`/designer/music`). **Measure loudness** measures each recording in the browser (LUFS, `lib/loudness.ts`) without changing the file; louder recordings are then played quieter, never by more than 12 dB, and a recording much quieter than the rest is left as it is and pointed out. An iPhone does not let a page set the volume, so there recordings play as they are. **Tracklist with times** takes lines like `0:00 Artist - Title`; on Now Playing and DJ Sets a line jumps to its time. Each recording is labelled On the site, Not uploaded yet, Changed since upload or Hidden from the site; a hidden recording stays on this Mac and is left out of the site and of uploads. Plays are counted by Google Analytics (event `music_started`, by title), not in the Designer. The new fields (`loudness`, `down`, `tracklist`, `hidden`) are optional.

**Heard** (`/designer/log`). Before every save the log as it was is copied to `listening-log-backups/` (this Mac only, never committed); if the copy cannot be made, nothing is saved. Every copy of the last two days is kept, then one a day for 60 days, then one a month. A save that would take out more than a fifth of the releases or ratings, every rating, or every top list is refused unless it is meant. **Safety copies** at the foot of the page lists them, with **Put this one back**. The list has a search box and tick boxes to change the genre, tags or kind of several releases together. A release that is in the log already raises a warning that names it, and is added again only when **Add it again anyway** is ticked. **Listened again** keeps the days a release was heard again; visitors see "Heard 3 times, last in March 2026". **Heard in numbers** (`/designer/log/stats`) counts the log by year, genre, kind and rating. `HEARD_LOG_FILE` and `HEARD_COPIES` point the store elsewhere for tests.

## Tech Stack

- Next.js 16 (App Router with Static Export)
- TypeScript
- three.js for the 3D room, pinned to one exact version
- MediaPipe (`@mediapipe/tasks-vision`) for the Camera's background removal, pinned to one exact version
- Tailwind CSS
- MDX for content
- next-mdx-remote for rendering
- GitHub Actions for CI/CD
- GitHub Pages for hosting

## Getting Started

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Visit `http://localhost:3000` to see the studio.

### Setup & Customization

See **[SETUP_GUIDE.md](SETUP_GUIDE.md)** for detailed instructions on:
- Adding journal entries (local content and external links)
- Customizing images, colors, and typography
- Deployment to Vercel or Netlify
- Troubleshooting common issues

### Build

```bash
npm run build
npm start
```

### Static Export (for GitHub Pages)

```bash
npm run build
```

This generates a static site in the `out/` directory ready for deployment.

## Deployment

This site is configured for automatic deployment to GitHub Pages using GitHub Actions.

### How It Works

1. Push code to the `main` or `master` branch
2. GitHub Actions automatically builds the site
3. Static files are deployed to GitHub Pages
4. Site is available at your custom domain

### GitHub Pages Configuration

The site is deployed to: **www.visheshvs.com**

After pushing changes:
1. Go to your repository's **Actions** tab to monitor the build
2. Wait 2-3 minutes for the deployment to complete
3. Visit your site at the custom domain

### Manual GitHub Pages Setup (if needed)

If you need to configure GitHub Pages settings:

1. Go to **Settings → Pages** in your repository
2. Source: Select **GitHub Actions**
3. Custom domain: Enter your domain (if using custom domain)
4. Enable **Enforce HTTPS**

### DNS Configuration

For custom domain (`www.visheshvs.com`), configure these DNS records with your domain provider:

```
CNAME www   visheshvs.github.io.
```

Or for apex domain:
```
A     @     185.199.108.153
A     @     185.199.109.153
A     @     185.199.110.153
A     @     185.199.111.153
```

## What the site counts

The live site tells Google Analytics about page views and about what visitors do in the room. The measurement ID is the GitHub secret `GA_MEASUREMENT_ID`; without it (on your own computer, for one) nothing is sent, and in development the events are kept in `window.__events` so they can be looked at in the browser's console.

All events go through one file, `lib/analytics.ts`. Another tool later means changing that file and `components/Analytics.tsx`.

| Event | Sent when | With |
| --- | --- | --- |
| `stop_reached` | the room's camera has rested at a place for a second | `stop` |
| `opened` | something opens in the room: a window on the computer, a journal entry, a photobook, the films | `what` |
| `view_changed` | Room view or Pages view | `view`, and `why`: `chosen`, `no_3d`, `room_stopped` |
| `light_changed` | Day or Evening is chosen | `light` |
| `music_started` | a track begins | `title`, and `on_arrival`: `yes` when it started by itself for a new visitor |
| `card` | Save contact is pressed on the contact card | `action` |
| `email_copied` | the email address is copied | nothing |
| `left_site` | a link to another site is followed | `site` (the host name) |
| `room_reading` | once a visit to the 3D room: on leaving it, when it gives up, or after a minute | `quality`, `sharpness`, `lowered`, `build_ms`, `first_picture_ms`, `frame_ms`, `stayed_3d`, `gave_up`, `window`, `touch` |

Never sent: anything from the Camera, what is typed in the Terminal, or the email address itself.

For the details to show in Google Analytics reports, each name in the last column has to be registered once under Admin, Custom definitions (the words as custom dimensions, the numbers as custom metrics).

## Project Structure

```
studio/
├── .github/
│   └── workflows/
│       └── deploy.yml     # GitHub Actions deployment
├── app/                    # Next.js app router
│   ├── layout.tsx         # Root layout with fonts
│   ├── page.tsx           # Studio homepage
│   ├── globals.css        # Global styles
│   ├── journal/
│   │   ├── page.tsx       # Journal list view
│   │   └── [slug]/
│   │       └── page.tsx   # Individual entry
│   ├── photobooks/
│   │   ├── page.tsx       # The Shelf
│   │   └── [slug]/        # One photobook's reader
│   ├── designer/          # Designer and book list (only in `npm run dev`)
│   ├── pictures/          # Photos for the 3D room (only in `npm run dev`)
│   ├── api/photobooks/    # Local file and Cloudflare actions (only in `npm run dev`)
│   ├── music/
│   │   └── page.tsx       # Music page
│   └── projects/
│       └── page.tsx       # Projects page
├── components/            # React components
│   ├── StudioHome.tsx    # Home page: 3D room or Pages view
│   ├── room3d/           # The 3D room
│   ├── pages/            # Page contents, shared by the pages and the 3D room
│   ├── JournalCard.tsx   # Entry preview card
│   └── ProjectCard.tsx   # Project card component
├── content/
│   └── journal/          # MDX journal entries
│       └── *.mdx         # Individual entries
├── lib/
│   └── journal.ts        # Content abstraction layer (CMS-ready)
├── types/
│   ├── journal.ts        # Journal TypeScript interfaces
│   └── project.ts        # Project TypeScript interfaces
└── public/
    ├── .nojekyll         # Prevents Jekyll processing
    ├── CNAME             # Custom domain configuration
    └── images/
        ├── studio/       # Studio section images
        └── journal/      # Journal entry images
```

## Adding Journal Entries

The journal supports two types of entries:

1. **Local Entries**: Full MDX content hosted on your site
2. **External Links**: Link to Substack or other platforms (displays badge and opens in new tab)

For detailed instructions on creating both types, see the [SETUP_GUIDE.md](SETUP_GUIDE.md#2-add-journal-entries).

Quick example of a local entry in `content/journal/`:

```mdx
---
title: "Your Entry Title"
date: "2024-12-17"
excerpt: "A brief preview of the entry"
---

Your content here with full **markdown** support.
```

The content layer (`lib/journal.ts`) automatically discovers and parses all MDX files.

## Customization

### Typography

Fonts are configured in `app/layout.tsx`:
- Schibsted Grotesk: the pages, the room's rail and the Pages view
- Lora, Inter and Mansalva: things inside the room (the notebook, the computer's desktop)

### Colors

Edit `app/tokens.css` to change the colours, day and evening.

## Design Principles

- Studio feels **inhabited**, not published
- Journal feels **slow and intentional**
- No feeds, cards, or dashboards
- Language: "Back to Studio" (not "Home")
- No comments, likes, or social features

## Future Extensions (Not Implemented)

The architecture supports future addition of:
- Mixtapes / playlists
- Admin authoring interface
- CMS integration (replace `lib/journal.ts`)
- Viewer feedback or annotations

## CMS Migration Path

When ready to connect a CMS:

1. Keep the same TypeScript interfaces in `types/journal.ts`
2. Replace functions in `lib/journal.ts` with CMS API calls
3. Components continue working without changes

The content layer is designed as a clean abstraction that can be swapped without touching the UI.

## License

Private/Personal Use

