# DESIGN.md: Backbench design system

The app should feel like Apple Music, but be about a room instead of a record collection.
A classroom is an album. A seat is a track. Playing a seat plays what that seat actually hears.

## 1. Principles

1. **Listen first.** Every seat has a play button. Hearing the difference beats reading about it.
2. **Numbers over sentences.** One big number, one tiny label. No paragraphs, no instructions, no tooltips that explain buttons. If a control needs a sentence, the control is wrong.
3. **Colour carries meaning.** Colour is the only legend. Rating colours are never used for decoration.
4. **Quiet chrome, loud content.** UI is translucent and neutral. The room art and the metrics are the colourful part.
5. **Honest data.** Anything synthetic wears a small `Test data` pill. Absolute dB is never shown without calibration; relative values are (`+5 dB` vs the quietest seat).
6. **Motion shows sound.** The only decorative motion is sound-shaped: arcs leaving the teacher, bars when a seat plays, a slow colour drift on Now Playing. Everything honours `prefers-reduced-motion`.

## 2. Mapping from Apple Music

| Apple Music | Backbench |
|---|---|
| Album | Room |
| Album art | Seat-map mosaic, tinted by the room's reverb |
| Track | Seat |
| Track number | Seat code: row letter + seat number (A1 is front-left as seen from the teacher; test rooms use F1 … B3) |
| Playing indicator (bars) | Same bars, on the seat that is playing |
| Made For You gradient cards | Fixes (Soften the room, Mic the teacher, Quiet the fans) |
| Now Playing + lyrics | Seat view: waveform scrubber + big metric lines with a gauge |
| Library sidebar | Rooms, Map, Signals, Compare, Measure, then the room list |
| Adding to your library | Measure: tap seats on the room plan, add three clips each |
| Versions of an album (live, remastered) | Conditions of a room (Fans off, Curtains, Afternoon), compared side by side |
| Top player capsule | Same, top of the content area |
| Dynamic colour from artwork | Room hue from RT60, seat glow from rating |

## 3. Colour

Dark is the default. Light follows the system. All values are CSS custom properties in `app/styles.css`.

### Neutrals (dark)

| Token | Value | Use |
|---|---|---|
| `--bg` | `#0c0b10` | page |
| `--bg-raised` | `#16151c` | cards, list hover |
| `--bg-glass` | `rgba(22,21,28,.66)` + `blur(36px) saturate(180%)` | sidebar, player, sheets |
| `--hair` | `rgba(255,255,255,.08)` | 1px dividers |
| `--text` | `#f5f5f7` | primary |
| `--text-2` | `rgba(245,245,247,.62)` | secondary |
| `--text-3` | `rgba(245,245,247,.36)` | tertiary, units |

Light: `--bg #f6f5f8`, `--bg-raised #ffffff`, `--text #1d1d1f`, glass is white at 72 %.

### Brand accent

`--accent: #ff5a4d` (coral). Play buttons, active nav, playing seat, focus ring. Nothing else.

### Rating ramp

| Rating | Token | Value | Rule |
|---|---|---|---|
| Good | `--good` | `#2ee6a6` mint | SNR ≥ 15 dB and C50 ≥ +3 dB |
| Fair | `--fair` | `#ffc24b` amber | SNR ≥ 10 dB and C50 ≥ 0 dB |
| Poor | `--poor` | `#c657ff` violet | anything below |
| Unrated | `--pend` | `#5c5b66` grey | seat is missing SNR (noise + speech) or C50 (clap) |

Poor is violet, not red. It reads as "bad" next to mint and amber, stays distinct from the coral accent, and survives red-green colour blindness. Metric views (SNR, C50, Noise) colour tiles on a continuous mint → amber → violet scale using the same thresholds.

### Room hue (the playful part)

Each room gets a hue from its reverb time, so you can tell rooms apart by colour before reading a word:

`hue = clamp(190 + (RT60 − 0.4) × 130, 190, 330)`

Dry room ≈ cyan, 0.9 s ≈ indigo, 1.4 s ≈ plum. Used for cover backgrounds, the room page wash, and the Now Playing drift.

## 4. Type

System stack: `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", Inter, system-ui, sans-serif`. No web fonts.

| Role | Size / weight | Tracking |
|---|---|---|
| Large title | 34 / 700 | −0.022em |
| Room title | 40 / 800 | −0.028em |
| Shelf title | 22 / 700 | −0.015em |
| Row title | 15 / 600 | 0 |
| Body / secondary | 13 / 500 | 0 |
| Label | 11 / 600, uppercase | +0.06em |
| Hero number (Now Playing) | 64 / 800 | −0.03em |

All numerals are `tabular-nums`. Use a real minus (−), not a hyphen.

## 5. Shape, depth, space

- **Radii:** cover 10, card 14, sheet 22, pill 999. Corners are continuous (no sharp inner corners on rounded children; child radius = parent − inset).
- **Space scale:** 4, 8, 12, 16, 24, 32, 48. Page gutter 32 (16 on mobile).
- **Depth:** glass for anything floating, soft long shadow (`0 18px 40px -12px rgba(0,0,0,.55)`) for covers. No borders on cards; use fill contrast.
- **Layout:** sidebar 244 px, content max 1180 px, player capsule 560 px.

## 6. Components

**Cover.** SVG rounded square. Background is a two-stop gradient on the room hue. A 3×3 mosaic of rounded tiles coloured by rating; a white bar on top is the teacher; faint arcs radiate from it.

**Shelf.** Horizontal, scroll-snap, hidden scrollbar. Chevron buttons appear on hover (desktop). Cards are cover + 2 lines (title, 13 px secondary).

**Card hover.** Cover lifts 2 px, a round accent play button fades in at the bottom-left of the cover.

**Track row.** `# | seat | clarity bar | SNR | C50 | rating dot`. Hover swaps the number for a play glyph. The playing row shows animated equaliser bars in accent and a tinted background.

**Fix card.** Tall gradient card, one glyph, a 2–3 word title, one stat. No body text.

**Segmented control.** Pill track, sliding thumb. Used for Map metric and room switching.

**Player capsule.** Transport (prev, play, next) on the left, a centred glass capsule (seat tile, title, subtitle, progress hairline, times) and volume on the right. Empty state shows the wordmark glyph.

**Now Playing.** Full-screen sheet. Background = three blurred blobs in the seat's rating colour and the room hue, drifting. Left: seat tile, title, waveform scrubber (real peaks). Right: "lyric" lines, one per metric, each a big number with a gauge showing where it sits against its target. Lines that miss target tint to `--poor`; lines that pass stay white.

**Seat grid (large rooms).** Rooms bigger than 3 × 3 use a dense grid: row letters on the left, the teacher bar on top, square cells (34–60 px; 26–40 px past 14 seats per row, with no codes inside). Unmeasured seats are faint outlines. The grid scrolls sideways inside its own container when it can't fit; the page never does.

**Measure.** One screen per room.
- Progress ring: seats with all three clips / seats picked.
- Room plan: tap any seat to pick it. States: outline (not picked), accent ring (picked, no clips), accent ring filling from the bottom (1–2 clips), rating colour (all three).
- Seat panel: seat tile, distance to the teacher (auto from the room's spacing, editable), three clip rows (Noise, Speech, Clap) each with a one-line protocol hint, then SNR / C50 / RT60 and play once analysed. A side panel on wide screens and a bottom sheet below 1024 px.
- Not every seat needs a recording. A 500-seat hall is measured at 8–15 representative seats.

**Seating shelf.** On the room page, four gradient cards answer "where should this student sit?": Hearing difficulty (best combined SNR + C50, then nearest), Second language (best C50, early clarity matters most for non-native listeners), Focus (quietest seats with usable SNR) and Avoid (worst Poor seats). Each card holds three seat chips; tapping a chip plays that seat. Rankings use measured seats only.

**Estimate toggle (Map).** In rooms with gaps, "Estimate" fills unmeasured seats by inverse-distance weighting of the measured ones. Estimated seats are always hatched, never solid, and never appear in rankings or exports.

**Model panel (Signals).** Sabine RT60 = 0.161 V / A from room details (L × W × H, floor, ceiling, walls, window area, seats, students). Horizontal bars: Measured, Sabine (empty room), Full class (measured absorption + 0.45 m² per student), a mint line at the 0.6 s target. Big number: m² of acoustic panels (α ≈ 0.8, replacing wall) needed to reach 0.6 s, computed from the measured absorption when there is a measurement. Absorption coefficients are typical 500 Hz–1 kHz textbook values, so the panel is labelled Model.

**Calibration.** Seat panel row "Sound meter": a sound-level-meter app reading in dB(A) at that seat. One reading per room converts every seat's noise to dB(A). With it, Noise appears on the room page, in Map (coloured against WHO 35 dB(A)) and as a Now Playing line. Without it, noise is shown relative to the quietest seat.

**Compare.** Two room pickers (before → after) and a swap button. Delta tiles: SNR, C50, RT60, noise, Good count. Then one row per shared seat: two stacked seat tiles (before/after colour) and SNR / C50 deltas. Better is mint, worse is violet, changes under 0.5 dB stay grey. Measure's copy button makes a new condition with the same layout and seats but no clips.

**How to record.** Collapsible card in Measure: six one-line steps (room, phone, noise, speech, clap, meter) and a download for the 20 s reference speech clip (`app/ref/speech.m4a`, made with macOS text-to-speech so it is identical every time).

**Export.** Round download button on the room page: one CSV row per measured seat.

**New room sheet.** Name, Rows and Seats per row steppers (max 40 × 40), a live seat total, and spacing (to first row, between rows, between seats) folded away under a disclosure.

**Toast.** Glass pill, bottom centre, 2 s. For the rare error only.

## 7. Motion

| Thing | Duration | Curve |
|---|---|---|
| Hover, press | 150 ms | `cubic-bezier(.2,.8,.2,1)` |
| View change | 260 ms fade + 8 px rise | same |
| Sheet open | 420 ms | `cubic-bezier(.32,.72,0,1)` |
| Press | `scale(.97)` | |
| Equaliser | 900 ms loop | ease-in-out |
| Teacher arcs | 4 s loop, staggered | ease-out |
| Now Playing drift | 28 s loop | linear |

## 8. Copy rules

- Titles: ≤ 3 words. Subtitles: facts, separated by `·`.
- No helper text under controls. No "Click to…".
- Units are small and dim next to the number: `20.2` `dB`.
- Seat names read like places: `Front left`, `Middle`, `Back right`.
- The `Test data` pill stays on synthetic rooms. Never remove it from validation data.

## 9. Every screen, designed for

The app must open and feel native on a phone, a tablet, a laptop and a large monitor. Each size class gets its own layout. A phone is not a shrunk laptop, and a big monitor is not a stretched one. Design each class on purpose, the way Apple Music differs between iPhone, iPad and Mac.

### 9.1 Size classes

| Class | Width | Typical device | Navigation | Player |
|---|---|---|---|---|
| **Compact** | < 600 px | phone, portrait | bottom tab bar (icon + 10 px label) | mini player docked just above the tab bar |
| **Compact landscape** | height < 500 px | phone, sideways | bottom tab bar, slimmer (44 px) | mini player in the tab bar row, right side |
| **Regular** | 600–1023 px | tablet portrait, small laptop window | 76 px icon rail on the left (icon + label, mini room covers) | top capsule, transport = play + next |
| **Wide** | 1024–1439 px | laptop, tablet landscape | full 244 px sidebar | top capsule, full transport + volume |
| **Extra wide** | ≥ 1440 px | desktop monitor | full sidebar | top capsule; content max 1320 px, centred |

Breakpoints are by available width (`min-width` queries), plus one height query for landscape phones. Never detect devices by user agent.

### 9.2 Per-screen layout

| Screen | Compact | Regular | Wide / Extra wide |
|---|---|---|---|
| **Rooms** | Large title 30 px. Shelves show ~2.3 cards (cards 42 vw) so the cut-off card shows it scrolls. No chevrons; swipe. | 3.3 cards per shelf, chevrons hidden on touch | 5–6 cards (200 px; 220 px on extra wide), chevrons on hover |
| **Room page** | Cover centred (70 vw, max 300 px), title and buttons centred under it, like the iOS album page. Buttons full width, side by side. Stats 2 × 2. Track list: seat tile, name, SNR, dot. | Cover left (220 px), info right. Stats 4 across. Track list adds C50. | Cover 264 px; full track list with clarity bar and RT60 |
| **Map** | Room switcher becomes a horizontally scrolling pill row. Metric segment full width. Tiles show code + value only; distance hidden. 10 px gaps. | Tiles show code, value, distance. Max 560 px. | Max 640 px, sound arcs visible behind the grid |
| **Signals** | One chart per row, charts full bleed inside the card, big number 32 px | One per row, max 720 px | Decay and Distance side by side; Noise full width |
| **Now Playing** | Full-screen sheet, drag down to close. Stacked: tile (max 320 px), title, scrubber, controls, then metric lines (hero 44 px) scrolling below. | Stacked, tile 360 px, metric lines two per row | Two columns: tile + scrubber left, metric lines right (hero up to 76 px) |
| **Add-room sheet** | Bottom sheet, full width, rounded top corners only | Centred card, 440 px | Centred card, 440 px |

### 9.3 Rules that apply at every size

- **Fluid inside a class.** Use `clamp()` for type and spacing, so nothing jumps between breakpoints. Example: room title `clamp(30px, 4vw, 44px)`.
- **Gutters.** 16 px compact, 24 px regular, 32 px wide, 48 px extra wide. Shelves bleed to the screen edge and keep the gutter as scroll padding.
- **Safe areas.** Respect `env(safe-area-inset-*)` for notches and home indicators (`viewport-fit=cover` is set). The tab bar and mini player sit above the home indicator.
- **Viewport height.** Use `100dvh`, never bare `100vh`, so mobile browser toolbars don't cut off the player.
- **Input type, not width.** Use `@media (hover: none)` for touch behaviour: the card play button is always visible, chevrons are hidden, and tap targets are ≥ 44 px. A touch laptop and an iPad with a trackpad both get the right behaviour.
- **Content first on small screens.** Hide secondary data (distance, RT60 column, volume, previous track) before shrinking type below 12 px. Never truncate a number. Ellipsis is for names only.
- **Orientation.** Rotating a phone or tablet keeps the current view, scroll position and playback. Landscape phones get two-column Now Playing.
- **No horizontal page scroll** at any width down to 320 px. Only shelves and the room switcher scroll sideways.
- **Images and charts.** SVG only, so covers and charts are sharp on every pixel density. Charts keep their aspect ratio and add no extra axis labels on small screens.

### 9.4 Test matrix

Check every view at each of these before calling a change done:

| Device | Viewport (CSS px) |
|---|---|
| Small phone (iPhone SE) | 375 × 667 |
| Phone (iPhone 15 / Pixel 8) | 393 × 852, 412 × 915 |
| Phone landscape | 852 × 393 |
| Tablet portrait (iPad) | 820 × 1180 |
| Tablet landscape | 1180 × 820 |
| Laptop | 1280 × 800, 1440 × 900 |
| Desktop | 1920 × 1080 |

Use the browser's device toolbar for the sizes, and open the app on at least one real phone, since touch, safe areas and audio autoplay only behave truthfully on a device.

## 10. Accessibility

- Rating is never colour-only: tiles carry the seat code, rows carry the number, the dot has an accessible name.
- Text contrast ≥ 4.5:1 on its surface; `--text-3` is for units and decoration only.
- Every control is a real `<button>` with `aria-label` where the glyph is the only content. Visible focus ring in `--accent`.
- `prefers-reduced-motion`: arcs, drift and equaliser stop; view changes become instant.

## 11. Files

```
app/index.html      markup shell
app/styles.css      tokens + components (this document, in CSS)
app/app.js          router, views, player
app/data.js         test rooms, generated by app/build_data.py (do not hand edit)
app/audio/          generated speech clips for the test rooms
app/server.py       serves the app + upload API; runs analyze.py on every upload
recordings/<room>/  rooms measured from the app: room.json, clips, results.json (git-ignored)
```

Run `python app/server.py` and open `http://<laptop-IP>:8001` on any device on the same Wi-Fi. Opening `app/index.html` directly still works, read-only, with the test rooms.
Deep links: `#/rooms`, `#/room/<id>`, `#/room/<id>/<seat>` (selects that seat), `#/map/<id>`, `#/signals/<id>`, `#/compare/<before>/<after>`, `#/measure/<id>/<seat>`.
