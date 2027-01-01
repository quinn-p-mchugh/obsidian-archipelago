# Archipelago

An Obsidian plugin that turns your notes into landmarks on small islands. You place every note yourself, it stays where you put it, and you practice remembering it with the titles hidden.

![Islands on a pale blue sea, with cottages, mills, and mountains standing for notes](docs/desktop.png)

**This is a prototype.** It answers one question: does placing notes on a map help you remember them? It isn't ready for other people to rely on. It needs a mouse or touch, and has no list view for keyboards or screen readers yet. The [spec](docs/spec.md) says what comes next.

## Try it without Obsidian

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run preview
```

This opens the real plugin in your browser with made-up notes. Nothing is saved.

## Install it in Obsidian

Use a copy of your vault the first time.

1. Run `npm install` and `npm run build`.
2. In your vault, create the folder `.obsidian/plugins/archipelago/`.
3. Copy `main.js`, `manifest.json`, and `styles.css` into it.
4. In Obsidian, open **Settings → Community plugins**, and turn on **Archipelago**.
5. Open the map from the ribbon, or run the command **Archipelago: Open map**.

It needs Obsidian 1.7.2 or newer.

## Use it

- **Place notes:** choose a folder. The next note is always in your hand. Tap a space beside an island, or tap open sea to start a new one. Islands never touch, not even at a corner.
- **Move a note:** drag its landmark. On a phone, press and hold first.
- **Move an island:** drag its name. On a phone, press and hold first.
- **See a title:** point at a landmark, tap it, or zoom in.
- **Walk:** the map takes you from landmark to landmark. Recall the note, then reveal it. Keys: Space reveals and moves on, H shows your hint, 1 to 3 rate, and Escape stops.
- **Compare:** tests the map against a plain list. It takes three sessions over a week, and needs 48 notes that aren't on the map yet.

## What it saves

| What | Where |
|---|---|
| Your map | One [Canvas](https://obsidian.md/canvas) file in your vault, such as `Garden realm.canvas`. Deleting it deletes the map. |
| Walk results and the comparison | `data.json` in the plugin's folder |

Your notes are never changed. There are no network requests and no usage data.

**Your map opens in plain Obsidian.** In Canvas, each note is a card and each island is a group, seen from straight above. You can move or add cards there, and the map follows. Cards snap to the nearest free space. Colors, arrows, and text cards you add in Canvas are kept.

**Let one device finish syncing before you edit the map on another.** Obsidian Sync [keeps only the newest version](https://obsidian.md/help/sync/troubleshoot) of a canvas, so changes made on two devices at once aren't combined.

If a note is renamed while Obsidian is closed, its landmark becomes a ruin labeled "Missing." Its place is kept.

## Develop it

```bash
npm run dev         # rebuild main.js as you work
npm run lint
npm run test:core   # the map's rules, saving, and scoring
npx playwright install chromium   # once, before the next command
npm run test:map    # the whole plugin in a browser
```

- `src/core/`: the rules, with no Obsidian code.
- `src/map/`: drawing, camera, and gestures.
- `src/vault/`: reading and saving.
- `src/views/`: the panels and windows.
- `tests/preview/`: a small stand-in for Obsidian, used by the preview and the browser tests. It can't show how the real app behaves, so test there too.
- `tools/art/`: turns 3D models into the pictures. See its [README](tools/art/README.md).

## Credits

- Landmarks on the map now: [KayKit Medieval Hexagon Pack](https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0) by [Kay Lousberg](https://www.kaylousberg.com), released under CC0.
- Packs being considered: see the [list of packs](docs/starter-packs.csv).
- Started from the [Obsidian sample plugin](https://github.com/obsidianmd/obsidian-sample-plugin), including its history and [license](LICENSE).
