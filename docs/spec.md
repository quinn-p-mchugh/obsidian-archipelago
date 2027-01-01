# Archipelago: MVP spec, version 4

*Working title. The first [prototype](#16-prototype) is built. Square tiles, Canvas files, the landmark gallery, and art packs are built on the `square-grid` branch.*

**What it is:** an Obsidian plugin that turns notes into landmarks on small islands. You place every note yourself, it stays where you put it, and you practice recalling it with the titles hidden.

## What changed in version 4

Trying the prototype showed that the art matters more than expected. One style with 24 landmarks isn't enough to make each island feel like its own place.

| Change | Why |
|---|---|
| **You can add your own art packs,** from a folder you choose. | It allows nearly unlimited variety. Most free packs may be used but not shared, so the plugin can't include them. See [section 11](#11-art). |
| **The plugin includes about 100 landmarks in seven themes,** all CC0. | It works right away, and the public repository holds only art that may be shared. |
| **A folder is a pack, and a picture is a landmark.** Included art and your own follow the same rule. | The maintainer can add art without writing code. |
| **Each pack has its own ground.** Any landmark can go anywhere. | Islands that look different should be easier to tell apart. |
| **Tiles are squares instead of hexagons.** | Nearly all the packs I read that give a tile size use square 2:1 tiles. I found no evidence that either shape is better for memory. |
| **Maps are saved as Obsidian Canvas files again.** | The map should open in plain Obsidian, without the plugin. This gives up automatic merging. See [section 12](#12-storage-and-technical-design). |
| **Landmarks are whole pictures.** They are no longer built from a structure, surroundings, and a color. | Pictures from other packs can't be taken apart. |

## What the red team found

Version 3 fixed these problems from version 2. Version 4 replaces the fix for repeated landmarks. The most serious are first.

| Problem | Why it matters | Fix |
|---|---|---|
| **The map could lose changes when it syncs.** This is unlikely with one user. It takes an edit on a device that hasn't finished syncing, such as a phone that was offline. | Obsidian Sync uses ["last modified wins"](https://obsidian.md/help/sync/troubleshoot) for Canvas files, so one set of changes would be dropped. | Accepted, so that the map opens in plain Obsidian. Let one device finish syncing before editing on another. The map also reloads when its file changes, and every save starts from the newest file on that device. See [section 12](#12-storage-and-technical-design). |
| **The one-week test couldn't prove anything.** | With 25 notes on each side, chance alone can produce a gap of about 28 percentage points. The 20% target was too small to detect. It also tested plain Canvas, not this idea. | Test with a small prototype, a fair comparison, and a rule set in advance. See [section 16](#16-prototype). |
| **The MVP was too big to learn from quickly.** | It had 13 groups of must-haves before you could find out whether walks help. | Build a prototype first. Three features move out of the MVP. |
| **Quick placing worked against memory.** | A speed target rewards not thinking about where a note goes. | The speed target is gone. You can add a "why here" line and walk new notes right away. |
| **Household objects looked out of place.** | An icon sitting on a hill isn't a place. | Landmarks belong to the island's world, and you supply the meaning. |
| **40 landmarks for 500 notes meant many repeats.** | Similar cues are easy to confuse. | Version 3 combined landmark, surroundings, and color. Version 4 uses more landmarks, themes, and your own packs. |
| **The art wouldn't reach users.** | Obsidian installs only [three plugin files](https://docs.obsidian.md/Plugins/Releasing/Submit+your+plugin), none of them images. | Images are packed inside `main.js`, with a size limit. |
| **Panning on a phone could open Obsidian's sidebars.** | [Other plugin developers](https://github.com/hadziqmtqn/devella-obsidian/issues/21) have hit this. | Keep touches inside the map, leave the screen edges to Obsidian, and test on a real phone first. |
| **"Make room" was complicated and moved several islands.** | It risked breaking the promise that places are permanent. | New islands start with more space, and you move one island yourself. |
| **Nested folders could belong to two realms.** | The same note could appear in two harbors. | The closest folder decides. |
| **Updates could change landmarks.** | Replacing a picture changes something you memorized. | Released pictures never change. New ones are added beside them. |

## Contents

1. [Problem](#1-problem)
2. [Goals and non-goals](#2-goals-and-non-goals)
3. [Core rules](#3-core-rules)
4. [Realms, islands, tiles, and landmarks](#4-realms-islands-tiles-and-landmarks)
5. [The screen and controls](#5-the-screen-and-controls)
6. [User flows](#6-user-flows)
7. [User stories](#7-user-stories)
8. [Requirements](#8-requirements)
9. [Linking islands to folders](#9-linking-islands-to-folders)
10. [Showing connections](#10-showing-connections)
11. [Art](#11-art)
12. [Storage and technical design](#12-storage-and-technical-design)
13. [Success measures](#13-success-measures)
14. [Risks](#14-risks)
15. [Open questions](#15-open-questions)
16. [Prototype](#16-prototype)
17. [Phases](#17-phases)
18. [Evidence](#18-evidence)

---

## 1. Problem

People who keep notes in Obsidian write a lot down and remember little of it, so they search for things they once knew. Obsidian's graph doesn't help, because its layout shifts and a note never has a lasting place. Existing spatial tools each miss something: some place notes for you, some take a lot of setup, and some keep your notes in their own cloud.

**Who has this problem:** someone with an established Markdown vault who wants to recall what they wrote, on both a phone and a computer. The notes can be about anything, from a partner's favorite things to research claims.

## 2. Goals and non-goals

### Goals

The targets are proposals. Section 13 says how to measure them.

1. **Notes become easier to recall.** After a week, you recall more from mapped notes than from a similar set in a plain list.
2. **Places are permanent.** Nothing moves unless you move it or approve the move.
3. **Placing notes is easy and enjoyable.** You can place 25 notes in one sitting, choosing every spot yourself, and want to continue.
4. **Rearranging is easy.** You can move a whole island in one gesture, on a phone or a computer.
5. **Nothing traps you.** Your notes aren't changed, and each realm is a Canvas file that opens without the plugin.

### Non-goals

| Not in the MVP | Why |
|---|---|
| Walk-in 3D, VR, or a rotating camera | Much more work, with no clear benefit on a phone or laptop screen. |
| Automatic layout of any kind | Choosing the place is part of remembering it. |
| Moving files when tiles move | Useful, but risky. It comes next, once the map itself is reliable. |
| Due dates, streaks, and reminders | They create upkeep. Test whether walks help first. |
| Backups and restoring | The map is a file in your vault, so your own vault backup covers it. |
| Combining changes made on two devices at once | The map is a Canvas file, and Obsidian Sync keeps only the newest version of those. |
| Sharing realms or a separate app | This tests a personal memory tool inside Obsidian. |

## 3. Core rules

If a feature conflicts with one of these, the feature changes.

1. **You place every note.** The plugin can hint, but never decides.
2. **Placed notes stay put.** Edits, renames, sync, updates, and moving files in Obsidian never shift one.
3. **Each note has one place** across all realms.
4. **Islands never touch.** Tiles on an island join along their sides. At least one empty space separates islands, including at the corners. A space that borders two islands is a *channel*, and stays empty.
5. **Gaps are allowed.** Moving a note away leaves a lagoon. Nothing closes it, and you can fill it later.
6. **A landmark's look is permanent** unless you change it.
7. **The map never edits a note's text.** It writes a note only when you create one from the map.
8. **Every map change can be undone** until you close Obsidian.
9. **Nothing nags.** No badges, overdue counts, or reminders.

## 4. Realms, islands, tiles, and landmarks

| Term | Meaning |
|---|---|
| **Realm** | One map, with one or more folders and its own look. |
| **Island** | A named group of notes within a realm. |
| **Tile** | One square of ground, drawn as a diamond because of the angle. It is a place. |
| **Landmark** | The building or natural feature standing on a tile. It is the note. |
| **Art pack** | A folder of pictures you can use as landmarks. |
| **Theme** | An island's ground style and the art pack it suggests first. |
| **Why here** | A short line you can write about why a note belongs at its landmark. |
| **Harbor** | Notes in a realm's folders that aren't placed yet. |
| **Ruin** | A landmark whose note can't be found. Its place is kept. |

### Realms

- A realm holds one or more folders, including their subfolders. If a subfolder belongs to a different realm, that realm gets its notes.
- Each realm is its own Canvas file, designed for up to 500 notes.
- You choose a sea color when you create one. Each island has its own theme.

**Why "realm":** it suggests a distinct place, and it can't be confused with Obsidian's words *vault*, *folder*, or *canvas*. "World" is the plainest alternative.

### Is a note the tile or the landmark?

**Decided: the note is the landmark, with one note per landmark and one landmark per tile.** Memory palaces tie each thing to remember to a physical thing, and a tile is only the ground.

- A windmill is easier to remember than a patch of grass.
- You pick up a landmark and put it somewhere else, which makes moving notes easy to understand.
- Ground can later carry paths, forests, and bridges without pretending to be notes.
- A tall or wide landmark may be drawn past the edge of its tile, but it still uses only one. Landmarks that cover several tiles would make placing and moving much harder.

**Several notes on one tile** would save space, but would make "what's here?" ambiguous and small targets hard to tap. Put related notes on neighboring tiles instead. Files that a note links to or embeds are available when you open it.

### Matching notes to landmarks

Choose a landmark that could stand in the island's world. The question to ask is: ***where in this world would this note live?***

| Note | Landmark | Why here |
|---|---|---|
| Sam's favorite things | Cottage with a lit window | "Sam's house, with everything they love inside" |
| A research claim you doubt | Rickety bridge | "I wouldn't put my weight on this yet" |
| Budget | Watermill | "Money flows in and gets used" |
| Big life questions | Lighthouse | "What I steer by" |

Three things make a place distinct:

1. **The landmark,** such as a cottage, rocket, or old oak.
2. **The island's theme,** such as a spooky island or a space base.
3. **Its neighbors** and where it stands on the coast.

The plugin avoids suggesting a landmark that is already on the island.

**Vary the kind of landmark, not just its details.** Making every note a tree was considered. Different trees are easy to tell apart side by side, but hard to recall alone. A few standout trees make good landmarks, and ordinary ones make good scenery. This is a judgment, not a tested result.

### Island themes

- **Built so far:** each pack brings its own ground, drawn under its landmarks. The next landmark is suggested from the pack you used last, so an island keeps its style unless you choose otherwise.
- **Still planned, if needed:** a theme for the whole island, which you can change from its menu. It wouldn't limit you, because any landmark can go on any island.
- Changing a theme later never moves anything or swaps landmarks. The plugin first says: *"This will look different from the island you've learned."*

## 5. The screen and controls

- **View:** isometric and fixed. You can pan and zoom, but not rotate or tilt.
- **Zoomed out:** island names and landmarks. **Zoomed in:** note titles too.
- **Top bar:** realm switcher, search, **List**, **Select**, and **Undo**.
- **Bottom bar:** **Harbor** and **Walk**.
- **Reopening:** a realm returns to where you left it.

| Action | Phone | Computer | Without dragging |
|---|---|---|---|
| Pan | Drag anywhere | Drag the sea, or scroll | Arrow keys |
| Zoom | Pinch | Ctrl or Cmd and scroll | Zoom buttons |
| Select a landmark | Tap it | Click it | Arrow keys, or the list |
| Open a note | Tap **Open note** | Double-click | Enter |
| Place the next note | Tap a space | Click a space | Arrow keys, then Enter |
| Move a note | Press, hold, and drag | Drag it | **Move**, then choose a space |
| Move an island | Hold its name and drag | Drag its name | **Move island**, then choose a space |
| Select several | **Select**, then tap or circle them | The same, or Shift-click | **Select** in the list |

**Preventing accidental moves:** on a phone, a landmark lifts only after a press of about 0.4 seconds. On a computer, it must travel at least half a tile. Every move shows a message with **Undo**.

### Labels while placing and moving

The label describes what will happen when you let go.

| Situation | Label |
|---|---|
| Placing a note beside an island | **Place on History island** |
| Moving a note to another island | **Move to History island** |
| Moving a note within its island | **Move here** |
| Dropping in open sea | **Start a new island here** |
| Dropping a group beside an island | **Move 6 notes to History island** |
| Dropping in a channel | **Too close to another island** |
| Dropping on another landmark | **This space is taken** |

## 6. User flows

### Overview

```mermaid
flowchart TD
    A[Open Archipelago] --> B{Any realms yet?}
    B -- No --> C[Create a realm and choose folders]
    C --> D[Place notes one at a time]
    B -- Yes --> E[Open the last realm]
    D --> E
    E --> F[Create a note on the map]
    E --> G[Place more notes]
    E --> H[Move notes or islands]
    E --> I[Find or open a note]
    E --> J[Walk]
    J --> K[Choose which notes]
    K --> L[Recall what's here, where it is, or both]
    L --> E
```

### Flow 1: Create a realm

1. You see: *"Turn your notes into places. Choose folders for your first realm. Your notes won't be changed."*
2. You name the realm, choose one or more folders, and pick its colors. Each folder shows how many notes it contains. Nothing is preselected.
3. You select **Create realm**. The sea is empty, and your notes are in the harbor, stacked by folder.
4. You choose a stack, and its first note is in your hand, ready to place.

| Case | What happens |
|---|---|
| A folder is inside another realm's folder | Says which realm has it now, and that this realm will take over its unplaced notes. |
| The same folder already belongs to a realm | Shows which one. You can move the folder to the new realm. Notes already placed stay where they are. |
| A folder has subfolders | They are included, and each becomes its own stack. |
| The folders hold more than 500 notes | Shows the total and suggests fewer folders. You can continue. |
| You stop partway | Everything placed is saved. The rest stays in the harbor. |

### Flow 2: Place notes

This should feel like dealing from a stack of tiles.

1. The note in your hand shows its title, first line, and suggested landmark.
2. Spaces you can use are softly outlined. If the note links to placed notes, those landmarks glow as a hint.
3. You tap a space. The ground pops up, the landmark settles, and the next note is in your hand.
4. You continue: tap, tap, tap. You can stop at any time.

**Starting an island:** the first note placed in open sea starts one. It takes the folder's name if it is the first island from that stack. Otherwise, you're offered a name field that you can ignore.

**While a note is in your hand**

- **Change landmark** opens [the landmark gallery](#the-landmark-gallery), a grid of every picture grouped by pack. You can search it by file name, such as "bridge" or "house."
- **Why here** opens a one-line box. You can skip it, or add it later. The plugin never writes it for you.
- **Skip** sends the note to the back of the stack.
- The next two notes are visible. Tap one to place it first.
- **Peek** shows the whole note, for when the title isn't enough.
- **Keep off the map** hides the note from the harbor. You can reverse this under **Hidden notes**.
- **Undo** picks the last note back up.

**Room to grow:** in open sea, the outline favors spaces at least four away from other islands. If you go closer, the label adds *"This leaves little room to grow."* You can still place it.

**When you stop:** you see *"12 notes placed,"* with **Walk these now** and **Done**. Recalling them right away is a good first practice.

**What makes it fun:** the small pop, a soft optional sound that is off by default, and watching an island take shape. There are no points, because scores would reward tidy boards instead of memorable ones.

### Flow 3: Create a note on the map

1. You tap an empty space and start typing a title.
2. Suggestions appear as you type, from every note in the vault.

| What you choose | What happens |
|---|---|
| A note that isn't placed | It is placed here. If it's outside the realm's folders, it is still placed, and its file doesn't move. |
| A note already placed in this realm | The suggestion says *"On History island."* Choosing it offers **Show on map** or **Move here**. |
| A note placed in another realm | Shows the realm's name and offers **Go to it** or **Move here**. |
| **Create "Beekeeping"** | Creates the note, places it here, and opens it. |

The **Create** choice is always listed last and never happens by accident when a matching note is highlighted. If two notes share a name, the folder is shown.

**Where new files are saved:** the realm's folder. If the realm has several, it uses the folder most of that island's notes are in, and shows it before you confirm. You can change it.

| Case | What happens |
|---|---|
| The title has characters that can't be used | Names them. Your text stays in the box. |
| A file with that name exists in that folder | Offers to place the existing note. |
| The file can't be created | Shows the reason, keeps your title, and places nothing. |

### Flow 4: Add to a surrounded island

An island can run out of coast when other islands are close on every side. When that happens, you see *"There's no room beside History island,"* with:

1. **Move History island:** the island lifts with its shape intact, and the map zooms out so you can choose open sea.
2. **Move a neighbor instead:** the islands in the way are highlighted. Tap one to lift it.
3. **Fill a gap:** shown only if the island has empty spaces inside it.

After the move, the note you were adding is still in your hand. One **Undo** reverses the move.

This always works, because the sea has no edge. It should also be rare, because new islands start with space around them.

### Flow 5: Move one note

1. You lift the landmark. Its old space stays outlined.
2. Spaces you can use are outlined, and the label says what will happen.
3. You let go. It settles into place, and you see *"Moved Beekeeping to History island. Undo."*

| Case | What happens |
|---|---|
| You drop it on a landmark or channel | It returns to its old space, with a short reason. Nothing is pushed aside. |
| It was the island's last note | The island disappears. Undo restores it and its name. |
| You drag to the screen edge | The map pans. |
| A call or app switch interrupts you | It returns to its old space. |

Its file does not move in the MVP. See [section 9](#9-linking-islands-to-folders).

### Flow 6: Move, split, or join groups

- **Move an island:** drag its name. It keeps its exact shape. If it would touch another island, the outline shows the nearest spot that leaves a channel. It never merges by accident.
- **Split an island:** choose **Select**, tap or circle landmarks, and drop them in open sea.
- **Move part of an island:** drop the selection beside another island.
- **Combine two islands:** select every note on one, then drop the group beside the other.

A group always keeps its shape. One **Undo** reverses each action.

### Flow 7: Find and open a note

- **From memory:** go to where you think it is and tap it. A small card shows its title, first lines, and **Open note**.
- **By searching:** type part of a title. Results show the island and realm. Choosing one takes you to its landmark.
- **While reading a note in Obsidian:** open the note's menu and choose **Show on map**. Archipelago opens, moves to that note's landmark, and highlights it. If you haven't placed the note, the menu says **Place on map** instead, and the note is put in your hand.
- **As text:** **List** shows every island and note, with the same actions as the map. It supports keyboards and screen readers.

### Flow 8: Rename or change something

- **Rename an island:** select its name and type. No folder is renamed.
- **Change a landmark:** select it and choose **Change landmark**. Landmarks already on that island are marked.
- **Add or edit "why here":** select the landmark and choose **Why here**.
- **Remove from map:** the note goes back to the harbor, or simply leaves the map if it's outside the realm's folders. The file isn't deleted.

### Flow 9: A note is renamed, moved, or deleted

| What happened | What you see |
|---|---|
| Renamed or moved inside Obsidian | The same landmark, in the same place, with the new title. |
| Moved outside Obsidian, same filename | Reconnects by itself if there is exactly one possible match that isn't placed. |
| Renamed outside Obsidian | A ruin labeled "Missing." The renamed note appears in the harbor. |
| Deleted | A ruin. |
| Restored to the same path | The ruin becomes the original landmark again. |

Tap a ruin to choose **Reconnect to a note** or **Remove from map**. The plugin never removes one by itself.

### Flow 10: Walk

A **walk** is a short review session. The map takes you from landmark to landmark with the titles hidden. You try to remember each note before you see it.

**It isn't a slideshow.** If titles stayed visible while you moved from one glowing tile to the next, you would be rereading. The effort of recalling first is the useful part.

#### Step 1: Choose which notes

Select **Walk**, then start from any of these:

| Start with | Example |
|---|---|
| One or more islands | Tap History and Gardening. |
| Any selection | Circle five landmarks across two islands. |
| The whole realm | Everything in it. |

Then narrow it if you want to:

- **All,** **Needs practice,** or **Not walked in the last 30 days**
- **How many:** 5, 10, 20, or all

*Needs practice* means your last rating was **Forgot** or **Some of it**, or you haven't walked it yet. You can mark any note **Leave out of walks**, for things you want on the map but don't need to memorize.

A line shows the result before you start: *"10 notes on 2 islands."* Your choices are remembered.

#### Step 2: Choose what to recall

| Choice | You see | You recall |
|---|---|---|
| **What's here** | A glowing landmark, with no title | Which note it is and what it says |
| **Where it is** | A title | Its place. You tap the landmark. |
| **Both** | A title | Its place first, then what it says |

**What's here** is the default the first time.

#### Step 3: Walk

**What's here**

1. The map moves to a landmark and it glows. The prompt is *"What's here?"*
2. You recall the note, in your head or aloud.
3. If you're stuck and wrote a "why here," tap **Hint** to see it.
4. Press Space or tap **Reveal**. The note opens in a panel beside or below the map.
5. You can rate it: **Forgot**, **Some of it**, or **Got it**. The next landmark then glows.
6. To move on without rating, press Space again or tap **Next**.

**Where it is**

1. You see *"Where is Beekeeping?"*
2. You tap a landmark. The answer is *"That's it,"* *"Close, it's next door,"* or the map takes you to the right place.
3. This is scored automatically, so there is nothing to rate.

**Both** runs the second, then asks *"What does it say?"* before you reveal the note. Place and content are recorded separately.

**Order:** the walk goes to nearby landmarks, but starts at a different one each time and sometimes runs in reverse. You can choose **Shuffle** instead.

**Keyboard:** Space reveals and moves on. H shows the hint. 1, 2, and 3 rate. Escape stops.

#### Step 4: Finish

*"10 notes: 6 got it, 3 some of it, 1 forgot."* You can choose **Walk the other 4 again** or **Done**.

| Case | What happens |
|---|---|
| You stop early | Everything answered so far is saved. |
| No notes match your choices | Says so, and offers **All** instead. |
| A note is empty | Shows the title and *"This note is empty."* |
| A note is very long | The panel starts at the top and scrolls. |
| A landmark is a ruin | It is skipped. |
| You use a screen reader | It announces the landmark and island, never the hidden title. In **Where it is**, you choose from a list of landmarks. |

### Flow 11: Use the map on two devices

1. You change the map on your phone, and your vault syncs as usual.
2. If the same realm is open on your computer, it reloads without moving your view.

| Case | What happens |
|---|---|
| Both devices changed different notes or islands | Obsidian Sync keeps only the newest version, so the older changes are lost. Other sync services may keep two copies of the file instead. |
| Two cards share a space after an edit in Canvas | The one already on the grid stays. The other takes the nearest free space. |
| Two islands touch after an edit in Canvas | Nothing is moved or hidden. You're told, so you can move one. |
| A note appears twice | You choose which place to keep. |
| The whole file can't be read | The plugin doesn't overwrite it, and tells you its name. |
| The file changes while you're dragging | Your move is applied to the newest version. If the space was taken, the landmark goes back and you're told why. |

### Flow 12: Open the realm file, or stop using the plugin

- **Opening a realm** from Obsidian's file list shows it in Canvas, as it would without the plugin. Each note is a card, and each island is a group. The plugin's own command opens the map.
- **Without the plugin,** you keep a working canvas. Your notes are unchanged.
- **If you move a card in Canvas,** its landmark moves too. A card beside a different island joins that island.
- **If you add a note to the canvas,** it gets a landmark, and joins the island beside it or starts a new one.
- **Colors, arrows, text cards, and other groups** that you add in Canvas are kept. The map doesn't show them.

### Flow 13: Add an art pack

1. In the plugin's settings, choose your **Art folder**. It starts as `Archipelago art`.
2. Unzip a pack into its own folder there, such as `Archipelago art/Dead Town/`. Each folder is one pack, and can have folders inside it.
3. The pack appears in the landmark gallery, named after its folder. Each picture is sized and placed on its tile automatically.
4. If it looks wrong, adjust the whole pack in settings: its **size**, its **height off the ground**, and whether its **pictures have their own ground**. An example shows the result.

| Case | What happens |
|---|---|
| The art folder doesn't exist | Settings say so, and offer to create it. |
| You change the art folder to a different one | Landmarks look for the same pack and picture names there. If some aren't found, settings say how many. |
| You move or rename the art folder inside Obsidian | The setting follows it. This works only for folders Obsidian can see, not hidden ones. |
| You rename a pack or picture inside Obsidian | Its landmarks follow, as they do for notes. |
| A picture is missing | The note keeps its place and shows a question mark. It returns when the picture does. |
| A picture is replaced by a different one with the same name | The landmark changes. Settings warn against this. |
| A picture can't be read | Its landmark shows a question mark. |
| The pack is one big sheet of pictures | A later step: enter the tile size, then choose the pieces to keep. The first version reads separate PNG files only. |

## 7. User stories

**Someone with an established vault**

1. As a note-taker, I want to choose every note's place quickly, so that I remember where I put it.
2. As a note-taker, I want notes to stay where I put them, so that I can learn where they are.
3. As a note-taker, I want separate realms that look different, so that parts of my life don't blur together.
4. As a note-taker, I want to move a group in one gesture, so that my map can change as my thinking does.
5. As a note-taker, I want an island to have room to grow, so that a new note can go where it belongs.
6. As a note-taker, I want to walk only the notes I choose, so that I don't review things that don't matter today.
7. As a note-taker, I want to practice places, content, or both, so that I can work on what I'm weakest at.
8. As a note-taker, I want walks to suit any kind of note, so that a list of someone's favorite things works as well as a research claim.

9. As a note-taker, I want islands with completely different art, so that each one feels like its own place.
10. As a note-taker, I want to choose where my art packs are kept, so that they fit how I organize and sync my vault.

**Someone using a phone**

11. As a phone user, I want panning and moving to feel different, so that I don't move notes by accident.
12. As a phone user, I want to stop a walk at any time, so that I can practice in spare moments.

**Someone using a keyboard or screen reader**

13. As a keyboard or screen reader user, I want a text version with the same actions, so that I can place, move, and recall notes too.

**Someone who may leave**

14. As a cautious user, I want the layout in an open format, so that I keep my work if the plugin is abandoned.

## 8. Requirements

These apply to the MVP. The smaller prototype is in [section 16](#16-prototype).

### Must have (P0)

**P0.1 Permanent places**
- [ ] After adding, editing, renaming, moving, and deleting notes and restarting Obsidian, every landmark I didn't move has the same position.
- [ ] Moving a file in Obsidian never moves its landmark.
- [ ] The plugin never moves a placed note by itself, even to fix a sync conflict.
- [ ] A landmark picture included with the plugin never changes. If one is ever missing, a plain marker holds its place.

**P0.2 Realms**
- [ ] I can create, rename, switch between, and remove realms.
- [ ] Removing a realm asks first, moves its file to the trash following my Obsidian settings, and doesn't touch my notes.
- [ ] For nested folders, the closest one decides the realm. A note has at most one place.
- [ ] Each realm has its own sea color, and each island its own theme.

**P0.3 Placing**
- [ ] After I place a note, the next is ready without another tap.
- [ ] "Why here" is optional, and can be added or changed later.
- [ ] The plugin never places a note without my choosing its space.
- [ ] The landmark gallery shows every picture in a grid, under a heading for each pack.
- [ ] I can search the landmark gallery by word.
- [ ] Pointing at a picture, moving to it with the keyboard, or pressing and holding it on a phone shows a large preview. The preview never covers the picture it belongs to.
- [ ] Skip, change landmark, peek, hide, and undo work while a note is in my hand.
- [ ] No existing Markdown file is modified. A test compares file contents before and after.

**P0.4 Creating notes**
- [ ] Suggestions appear as I type and include every note in the vault.
- [ ] Choosing an unplaced note places it. Choosing a placed one offers to show it.
- [ ] A failed creation keeps my title and places nothing.

**P0.5 Moving**
- [ ] Moving an island or group keeps every relative position.
- [ ] No drop can cover a landmark, use a channel, or push anything.
- [ ] The label states the result before I let go.
- [ ] Every action works without dragging, as [WCAG 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) requires.

**P0.6 Room to grow**
- [ ] Given a completely surrounded island, I can add a note after moving one island.
- [ ] The note I was placing stays in my hand during that move.

**P0.7 Undo**
- [ ] At least the last 50 map changes can be undone until Obsidian closes.
- [ ] If a synced change makes an undo impossible, I'm told and nothing changes.
- [ ] A realm file that isn't a canvas is never overwritten.

**P0.8 Missing notes**
- [ ] Renaming or moving a note inside Obsidian keeps its landmark.
- [ ] A missing note becomes a ruin that I can reconnect or remove.

**P0.9 View and art**
- [ ] The camera pans and zooms, but doesn't rotate.
- [ ] At least 60 landmarks in five or more themes are included, all from packs whose license file says CC0.
- [ ] Every included landmark is recognizable at phone size, in light and dark mode.
- [ ] The suggested landmark isn't already on that island until its pack has been used up.
- [ ] One island can hold landmarks from any mix of packs.
- [ ] Tapping a tall landmark selects that landmark, not the tile behind it.
- [ ] No landmark hides another's title or most of its shape.
- [ ] Realms are readable in light and dark themes.
- [ ] Movement is reduced when my device asks for less motion.

**P0.10 Walk**
- [ ] I can walk islands, a selection, or a realm, and narrow it by filter and number.
- [ ] **What's here**, **Where it is**, and **Both** work as described in Flow 10.
- [ ] Hidden titles don't appear in tooltips, lists, or screen reader text.
- [ ] Rating is optional, and results save after each note.
- [ ] A hint appears only when I ask for it.
- [ ] Notes marked **Leave out of walks** are never included.

**P0.11 Search and list**
- [ ] Search finds a placed note by any part of its title, in any realm.
- [ ] **Show on map** is available from a note's menu and Obsidian's command palette.
- [ ] Every map action is available from the list with a keyboard.

**P0.12 Durable and private**
- [ ] A realm opens in plain Obsidian Canvas, with every note in its place.
- [ ] Cards moved or added in Canvas show up on the map. Nothing else in the canvas is lost when the map saves.
- [ ] If another app removes the plugin's extra fields, every note keeps its place.
- [ ] The plugin makes no network requests and collects no usage data.

**P0.13 Phone and speed**
- [ ] Panning the map never opens Obsidian's sidebars, except from the screen edges.
- [ ] The plugin download is under 3 MB, including its own art.
- [ ] On the maintainer's Android phone, a 500-note realm opens within 2 seconds and pans at 30 frames per second or better.

**P0.14 Your own art packs**
- [ ] I can choose the art folder in settings. It can be any folder in the vault, including one inside the plugin's own folder.
- [ ] Every folder inside it appears as a pack without restarting Obsidian. For a hidden folder, a **Refresh** button does this.
- [ ] I can set a pack's size and ground position with a live preview, and adjust single pictures.
- [ ] Changing the art folder never moves a landmark or changes which picture it uses.
- [ ] A missing picture never removes a note or its place.
- [ ] Only pictures used on the open map, or shown in the gallery, are loaded.
- [ ] The plugin never changes, uploads, or shares the pictures.
- [ ] Settings warn me to leave out the art folder if I publish or share my vault, because most packs don't allow sharing.

### Next (P1), in order

1. **Footpaths and ferry routes** from your existing links ([section 10](#10-showing-connections)).
2. **Island folder links** ([section 9](#9-linking-islands-to-folders)).
3. **Automatic scenery.** Empty spaces tucked between notes fill with meadow, woods, or water. You never place or save it, it is fixed by position, and it gives way when you place a note. It must look quieter than landmarks.
4. **Cutting up picture sheets,** if it isn't finished in the art trial.
5. **Your own prompt for a note:** a property such as `recall: Three gifts Sam would love` replaces *"What's here?"* You add it yourself.
6. **Saved walks,** such as "Monday review."
7. **Join islands and make room automatically,** if doing it by hand proves annoying.
8. **Three landmark sizes,** with medium as the default, to show importance. You set the size yourself. It never follows links or views, because landmarks would then change without you. Height is capped, so a tall one doesn't hide what's behind it.

### Later (P2)

- Painted ground, such as forest or meadow, to mark a kind of note.
- Spaced repetition as an optional **Due** filter. [`ts-fsrs`](https://www.npmjs.com/package/ts-fsrs) is a free, MIT-licensed option.
- 3D and voxel models as landmarks.
- Exporting an island as an image.

## 9. Linking islands to folders

This is planned for just after the MVP. The rules are here so the MVP doesn't get in their way.

### The rule that settles it

> **Moving a landmark can move its file. Moving a file never moves its landmark.**

The confusing part of two-way sync is deciding which side wins. Here, the map always wins for *places*, and a landmark's place is never decided by a folder. The link only runs one way, so it can't loop.

### How it would work

1. You open an island's menu and choose **Link to a folder**. It's off by default and set per island.
2. Existing files don't move. You see *"4 of 12 notes are in other folders"* and can choose **Move their files** or **Leave them**.
3. When you move a note onto a linked island, the label says so: **Move to History island and folder**.
4. The confirmation reads *"Moved Beekeeping. Its file is now in History/. Undo."* Undo reverses both.
5. If you later move that file in Obsidian, the landmark stays. The island's menu lists it as being in another folder. There is no alert.
6. If an island isn't linked, moving notes there never moves files.

### What could be gained

- You organize once instead of twice.
- You can tidy a messy folder by sight.
- New notes made on an island are filed correctly without a prompt.

### Red team

| What could go wrong | Response |
|---|---|
| **A playful gesture changes real files.** You try a layout and reorganize your vault by accident. | Off by default, named in the label, and undoable together. |
| **Links break.** Obsidian can update links when a file moves, but [only if that setting is on](https://obsidian.md/help/settings), and people have reported problems with relative links. | Use Obsidian's own move function, and check the setting before turning a link on. |
| **Other tools depend on folders.** Templates, queries, and publishing setups may use paths. | Say this when linking. Never link automatically. |
| **Islands and folders mean different things.** An island can be a theme that crosses folders. | Linking is a choice for each island. |
| **Two islands link to one folder,** or a folder belongs to another realm. | One folder per island. Refuse the second link with a reason. |
| **A file with the same name is already there.** | Move the landmark, leave the file, and explain. Never overwrite or rename. |
| **A group move fails partway.** | Move files first, then landmarks. Report which files didn't move, and leave those landmarks where they were. |
| **Many moved files sync at once,** which could cause conflicts on another device. | Ask for confirmation above 10 files. |
| **Undo comes too late.** After you close Obsidian, the move can't be undone here. | Say so when confirming large moves. |

**Why not in the MVP:** a bug in the map costs you a layout. A bug here could disrupt your notes. The map should first prove reliable for two weeks.

## 10. Showing connections

Everything here is drawn from links you already make in Obsidian, so there is nothing extra to maintain.

### Between islands: ferry routes

A dotted route crosses the sea between two islands that link to each other. More links make a busier route, in three steps. Selecting a route lists the linked notes.

### Within an island

| Idea | Could mean | Strength | Weakness |
|---|---|---|---|
| **Footpaths** | Two notes link to each other | Understood immediately, and fits narrow gaps between landmarks | Many links become a tangle |
| **Bridges** | A path that crosses a lagoon or stream | Charming and memorable | Only makes sense across water |
| **Forest or meadow** | These notes are the same kind of thing | Good for areas, and helps you recognize a region | Shows a group, not a connection |
| **Streams** | One idea leads to the next | Shows direction | Hard to route around landmarks |
| **String lights or flags** | Notes you want to recall in sequence | Festive and distinct from paths | Decorative, so its meaning must be learned |

**Recommendation:** footpaths for links, bridges where a path crosses water, and ferries between islands. Save forests for *kinds* of notes, because an area doesn't say which two notes are connected.

**Not rivers.** They were considered for links, but notes can link to many others. Rivers would cross and tangle, and each new link would reshape land you've memorized. They can be scenery.

**Show them only when you select something,** with a switch to show all. This avoids a tangle, and the island you're memorizing doesn't change each time you add a link.

## 11. Art

**Aim:** islands that look completely different from each other, such as a zombie town, a cozy farm, a space base, or a medieval village. Every landmark should be easy to recognize at a glance, with bold colors and a clear outline.

Art comes from two places: a small set included with the plugin, and packs you add yourself.

### The included set

104 landmarks in seven packs: medieval, Halloween, space, city, dungeon, cozy home, and park. Every pack must be CC0, which means free to use, change, and share without credit. The plugin credits them anyway.

**[The list of packs](starter-packs.csv)** has each pack's theme, creator, license, link, and where the license was checked. Its **Status** column says which packs are included, which to download first, and which are optional.

**Rules for choosing**
- Use packs that are complete for free. No samples of paid packs.
- Read the license file inside each pack before using it. A listing or comment isn't enough.
- Prefer buildings and large props. Floor tiles, food, and household objects don't make good places.
- Prefer 3D packs when quality is equal. They can all be drawn from the same angle, in the same light.
- Show every candidate at phone size, in light and dark mode. The maintainer picks. Cut anything hard to recognize.
- No pack may reuse another's shapes in new colors. Hell was tried as a red version of the dungeon, and the two were too easy to confuse.
- By default, include no AI-made art. You can still add AI-made packs yourself.

**Gaps:** I found no complete CC0 pack for hell, volcanoes, candy, ancient Egypt, Japanese buildings, or steampunk. For underwater, I found fish but no scenery. Those themes have to come from your own packs, or from combining pieces of others.

### The landmark gallery

Choosing a landmark opens a grid of every picture, grouped under a heading for each pack.

- **Order:** your own packs come first. The order never changes, so you can learn where things are. It opens at the landmark you're using, and a **Jump to pack** menu skips to any pack.
- **Search** filters every pack at once. Packs with no matches disappear.
- **Large preview:** pointing at a picture shows a large version right away, with its name, pack, and creator.

| How you browse | How the preview changes |
|---|---|
| **Mouse** | Point at a picture. |
| **Keyboard** | Move to a picture with the arrow keys. |
| **Phone** | Press and hold a picture. A normal tap chooses it. |

**The preview has its own space beside the grid,** or above it on a phone. A preview that floats above the picture would cover the row you're about to point at. This way it never hides anything, needs no delay, and has nothing to close.

**Sharpness:** previews of your own packs use the original file. Included landmarks are drawn at twice the map's size. Small pictures, which are usually pixel art, are enlarged without blurring.

### Credits

Every included pack names its creator, license, link, and what was changed. This appears in four places, all from one `pack.json` file in the pack's folder:

- The gallery's preview, beside each picture.
- The plugin's settings, with a link to support the creator.
- `CREDITS.md`, which the build writes.
- The pack's own license file, kept in its folder.

Each folder holds pictures from one source pack, so every landmark is credited to the right one. The build stops if an included pack has incomplete credits. Your own packs can have a `pack.json` too.

### Your own packs

**Why not include more?** I read the pages of 36 free and paid itch.io packs. Most allow using the art in a project but not sharing the files. A public repository and a plugin download would share them. If you add a pack yourself, the files stay in your vault.

**Finding packs:** itch.io has no API for searching. Its [documented API](https://github.com/itchio/itch.io/blob/master/docs/api/serverside.md) covers only your own account and games, and the site blocks automated visits. Save packs you like as bookmarks, then download them by hand. The plugin never downloads art.

### Where your packs are kept

**You choose the art folder in settings.** It can be any folder in your vault, including one inside the plugin's own folder. The default is `Archipelago art`, a normal folder in your vault.

| | A normal vault folder (default) | The plugin's own folder |
|---|---|---|
| **Example** | `Archipelago art/` | `.obsidian/plugins/archipelago/art/` |
| **Adding packs on Android** | Any file manager | The folder is hidden. You have to [turn on hidden files](https://obsidian.md/help/configuration-folder) first. |
| **Obsidian Sync** | Images [sync by default](https://obsidian.md/help/sync/settings), up to 5 MB each on the Standard plan | Not confirmed. The help pages say plugins can sync, but not whether extra files in their folders do. Test before relying on it. |
| **Removing the plugin** | Your packs stay | Your packs may be deleted with it. Not tested. |
| **Seeing new pictures** | The plugin notices them | They appear when you open the gallery |
| **Clutter** | Pictures appear in Obsidian's file list and search | Nothing appears |

The plugin's own folder is tidier, and [Iconize](https://github.com/FlorianWoelki/obsidian-iconize/blob/main/docs/guide/icon-packs.md) keeps its icon packs that way. It isn't the default because adding packs on a phone is harder, and losing them would leave a map full of missing pictures.

The folder must be inside the vault. A folder elsewhere on a computer wouldn't exist on your phone.

### How the art reaches the map

- **Included art** is packed inside `main.js`, because Obsidian doesn't install separate image files. 3D models are turned into flat images once, from the same angle and with the same lighting.
- **Your own packs** are read from the art folder when needed.
- **All art uses the 2:1 angle,** the most common one for isometric packs. Pictures made for a different angle still work, but look a little off.
- **Pixel art is enlarged without blurring.** Each pack has a setting for this.

## 12. Storage and technical design

| Data | Location | If it is lost |
|---|---|---|
| Everything about a realm: places, islands, landmarks, "why here" lines, folders, colors, hidden notes, and notes left out of walks | One [Canvas](https://obsidian.md/canvas) file per realm, such as `Garden realm.canvas` | The layout is gone, unless your vault backup has it |
| The art folder's location, and each pack's size and ground position | The plugin's `data.json` | You choose the folder and sizes again. The map is fine. |
| Your art packs | The art folder | Notes keep their places and show a question mark until you add the pack again. |
| Walk results | The plugin's `data.json` | Your history is gone. The map is fine. |

The harbor is worked out from the realm's folders minus placed and hidden notes, so it can't become outdated.

### Example realm file

```json
{
	"nodes":[
		{"id":"i1","type":"group","label":"History","x":5260,"y":1740,"width":880,"height":440,"archipelago":{"origin":[12,4]}},
		{"id":"k3f9","type":"file","file":"Garden/Beekeeping.md","x":5280,"y":1760,"width":400,"height":400,"archipelago":{"island":"i1","landmark":"medieval/Windmill","why":"Busy all day, like a hive"}},
		{"id":"p7c2","type":"file","file":"Garden/Compost.md","x":5720,"y":1760,"width":400,"height":400,"archipelago":{"island":"i1","landmark":"my:Dead Town/houses/shed.png"}}
	],
	"edges":[],
	"archipelago":{"folders":["Garden"]}
}
```

Each space on the map is 440 pixels apart in Canvas, seen from straight above. A landmark from your own packs is saved as its pack and picture name, without the art folder's location. That is why you can move the folder without breaking the map.

**Why Canvas**

- **It opens in plain Obsidian.** You can stop using the plugin and keep a useful file.
- **A card's position is the truth.** If you move a card in Canvas, its landmark follows.
- **The extra fields have an official place.** Obsidian's [own definition of the format](https://github.com/obsidianmd/obsidian-api/blob/master/canvas.d.ts) allows other keys on the canvas, its cards, and its arrows. If they are ever lost, each note still keeps its place. Landmarks are then picked again, and "why here" lines are gone.

**What it costs:** Obsidian Sync [keeps only the newest version](https://obsidian.md/help/sync/troubleshoot) of a canvas instead of combining changes. The earlier format, a Markdown file with one line per note, could be combined.

**Not tested yet:** how real Obsidian behaves when the plugin saves a canvas that is also open in a Canvas tab. Close that tab while you use the map.

### Main decisions

- **TypeScript and the browser's 2D canvas,** with no 3D engine and no libraries shipped in the MVP.
- **Each save changes only the affected lines in the newest file,** using Obsidian's `Vault.process`.
- **Lines the plugin doesn't recognize are kept.**
- **Position is separate from drawing.** The art can change later without moving anything.
- **Maps from the hexagon prototype don't open.** They were Markdown files, and the plugin leaves them unchanged.
- **Files in a hidden art folder** can't be read through Obsidian's usual vault functions, so the plugin uses its lower-level file access for them.
- **Autocomplete uses Obsidian's own suggestion and fuzzy search features.**
- **Leave room for later:** an island can accept a linked folder, and a tile can accept a height.

## 13. Success measures

The plugin collects no usage data. These come from your own testing and automated tests.

| Measure | Target | When | How |
|---|---|---|---|
| Recall after a week, map vs. list | Map ahead by at least 7 of 24 notes | Prototype | The test in section 16 |
| Landmarks that moved without approval | 0 | Every release, then after 30 days | Automated test, then compare copies of the realm file |
| Wanting to continue placing | You choose to go past 25 notes | Prototype | Notice when you stop |
| Time to move a 20-note island | Under 5 seconds | Prototype | Timed on a phone |
| Accidental moves | Fewer than 1 a week | After 2 weeks of use | Count and note each one |
| **Where it is** correct on the first try | 70%, stretch 85% | 7 days after placing | Walk summary |
| Still walking without being reminded | At least 3 days a week | Week 4 | Your own check |

**One person is a small test.** It can tell you whether this seems to work for you, not whether it works for everyone.

## 14. Risks

| Risk | Response |
|---|---|
| **The map doesn't help you remember more** | Test with the prototype before building the MVP. |
| **Placing every note becomes a chore** | Try it with 24 real notes. Unplaced notes can wait. |
| **Changes are made on two devices before they sync** | The older changes are lost with Obsidian Sync. Edit on one device at a time, and include realm files in your vault backup. |
| **"Why here" feels like homework** | It's optional everywhere. Drop it if you don't use it in the prototype. |
| **Practicing "Both" hides what went wrong** | Record place and content separately. |
| **You rate yourself too kindly** | Reveal comes before rating. Place is scored automatically. |
| **Landmarks look alike or don't suit the notes** | Look at every candidate at phone size before including it. Let people add their own. |
| **Too many realms weaken the effect** | Start with one. Add a second only when the first feels familiar. |
| **Packs look wrong together,** with different scales or sharpness | Set the size and sharpness per pack. Suggest one theme per island. |
| **Someone publishes a vault with art that can't be shared** | Warn in settings and the README. Keep all packs in one folder, so it's easy to leave out. |
| **An included pack turns out not to be CC0** | Read each license file, and keep a copy of it beside the art. |
| **Many large pictures slow down a phone** | Load only what's used, shrink large pictures in memory, and test with 500 notes. |
| **Collecting art replaces taking notes** | The included set works without any setup. |
| **Decorating replaces practicing** | Keep decoration out of the MVP. |

### Red team: practicing where, what, or both

Offering all three is worthwhile, because they are different skills. In some studies, [practicing recall in one direction helped that direction much more](https://www.sciencedirect.com/science/article/abs/pii/S0749596X14000333) than the reverse. The dangers are in the details:

- **More choices before you start:** the last choice is remembered, so starting again takes one tap.
- **"Both" takes longest:** it isn't the default, and the size limit applies to every walk.
- **Place gives instant scores, so it may be more tempting than content:** the summary shows them separately and never adds them into one number.
- **A landmark can give the answer away:** that is acceptable. It's the cue you're learning to use.
- **Long notes can't be recalled in full:** you decide what counts as **Got it**. Your own prompts, planned next, make this clearer.

## 15. Open questions

**Answer before the prototype**

1. *You:* Which folder should it use? It needs at least 48 notes you'd like to remember.
2. *You:* How do you sync your vault? This decides how two-device conflicts behave.

**Answer with the prototype**

3. *You:* Do you use "why here," and does it help?
4. *Engineering:* Do phone gestures work without opening the sidebars?
5. *Design:* Do the landmarks stay distinct at phone size?
6. *Engineering:* Does Obsidian Sync copy extra files in a plugin's folder, and does removing a plugin delete them?

**Answer later**

7. *You:* Is one theme per island the right default, or do mixed islands work better for you?
8. *You:* Are "Archipelago" and "realm" the right names?

## 16. Prototype

The first prototype is built. The [art trial](#art-trial) changes its tiles and landmarks before anyone runs the test.

The prototype answers one question: **does placing notes on a map and walking them help you remember, and do you enjoy it?** Everything else waits.

### What it includes

| Part | In the prototype | Left out for now |
|---|---|---|
| **Realm** | One, from one folder | Several realms and sea colors |
| **Placing** | The next note is always in your hand. Tap a space. Skip and undo. | Peek, previewing the next two, hiding notes, and linked-note hints |
| **Landmarks** | 104 in seven themes, your own packs, and the landmark gallery | |
| **"Why here"** | Yes | |
| **Moving** | Drag a note or a whole island | Groups, joining, and splitting |
| **Finding** | Tap a landmark, then **Open note** | Search, **Show on map**, list view, and creating notes on the map |
| **Walk** | **What's here** and **Where it is**, for an island or everything. Hint, reveal, and three ratings. | **Both,** filters, and saved choices |
| **Renames** | Landmarks follow notes renamed in Obsidian | Ruins show as a plain "Missing" marker |
| **Saving** | The realm file from section 12 | Several realms |
| **Comparison** | A built-in test, described below | |

**Not ready for other people:** it leaves out the list view and other access features, so it can't be released to anyone else. They return in the MVP.

### What it takes to build

| Needed | Status |
|---|---|
| The plugin's code | Done. It is about 4,100 lines without comments, nearly three times my estimate. |
| A separate GitHub repository | Done |
| Included landmarks, turned into pictures | Done. There are 104, from seven free packs. |
| Automated tests | Done, using a browser and a stand-in for Obsidian |
| Obsidian on your computer and Android phone | You have the only place to test these |
| A copy of your vault, or a small test vault | Recommended for the first run |

**Installing it:** copy `main.js`, `manifest.json`, and `styles.css` into `.obsidian/plugins/archipelago/` in your vault, then turn it on in Obsidian's settings.

### Art trial

This happens on a separate `square-grid` branch, so the first prototype keeps working.

1. **Switch to squares and Canvas files.** Done. Maps from the first version won't open in this one.
2. **Choose the included set.** Done.
3. **Add the landmark gallery and your own packs,** including the art folder setting. Done. *Stop here to try it on a phone.*
4. **Add island themes,** if they're still needed. Each pack now brings its own ground, and suggestions stay in the pack you used last.
5. **Cut up picture sheets.**

**Not in the trial:** automatic scenery, landmark sizes, link trails, landmarks that cover several tiles, animation, and 3D or voxel files.

**Wait to place real notes or start the test** until the trial is done, because maps won't carry over.

### The test

1. The prototype picks 48 notes from your folder and splits them at random: 24 for the map and 24 for a list.
2. **Map notes:** you place them, then walk them.
3. **List notes:** you read them in a list, then practice recalling them the same number of times, with the same Reveal button.
4. You spend about the same time on each. The prototype tracks it.
5. You repeat the practice once, two days later.
6. A week after the first session, without looking at the map:
   - Write down every note you can remember.
   - Then see all 48 titles in random order, and say whether you can recall what each says before revealing it.

**The first of these decides the result:** how many notes from each side you wrote down without help. The second is shown beside it.

**Decide using this rule, set in advance:**

| Result | Decision |
|---|---|
| Map ahead by 7 or more of 24 | Build the MVP. |
| Closer than that | The test can't tell. Continue only if you enjoyed it and used it without being reminded. Consider repeating it with new notes. |
| List ahead by 7 or more | Stop, or rethink the idea. |

**Its limits:** you know which notes are on the map, you're one person, and new things are more fun at first. Treat it as a sensible check, not proof.

## 17. Phases

There is no deadline, so each phase ends when its test passes.

**Phase 1: Prototype**
- Try phone gestures and the look of the art first, because either could change the plan.
- Finish the art trial, then run the test.
- **Continue if** the rule above says so.

**Phase 2: A map you can rely on**
- Search, **Show on map**, creating notes with autocomplete, ruins, groups, and several realms.
- **Continue if** nothing moves by itself during two weeks of real use.

**Phase 3: Complete the MVP**
- **Both**, walk filters, the list view, and keyboard and screen reader support.
- **Continue if** you still use it in week 4.

**Phase 4: Share it**
- Open-source release, README, and a small beta before submitting to Obsidian's community list.

**If you need to cut something:** drop **Both** first, then several realms. Don't cut the list view or the options that avoid dragging before sharing it.

**Where the code lives:** a separate repository, not your website's.

## 18. Evidence

- [Method of loci review, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12514325/): the method helped recall, but the authors rated the evidence low to very low quality.
- [Visual overview study, 2019](https://dl.acm.org/doi/fullHtml/10.1145/3290605.3300521): seeing the whole space improved spatial memory on wall displays.
- [Irregular vs. tidy layouts, 2023 preprint](https://arxiv.org/abs/2308.12201): people remembered more locations from irregular layouts 1 and 3 days later. It did not test tile shapes. This is why islands have ragged edges and gaps.
- [Square and hexagonal map grids, 2019 abstract](https://ica-abs.copernicus.org/articles/1/196/2019/): grid lines improved memory for places on maps with either shape. I read only a search summary. I found no study showing that one shape is better.
- [Testing vs. rereading, 2014](https://pubmed.ncbi.nlm.nih.gov/25150680/): a review of studies on recalling information instead of rereading it. This is why titles are hidden first.
- [Practicing a route on a map, 2025](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12028561/): practice improved navigating forward but made going backward worse. This is why walks vary their start and direction.
- [Expected vs. unexpected locations](https://pmc.ncbi.nlm.nih.gov/articles/PMC11179179/): people recalled locations more accurately when objects were where they'd expect them. This supports landmarks that fit their world.
- [Making your own cues, 2015](https://labs.psychology.illinois.edu/~asbenjam/pubs/TullisBenjamin2015b.pdf): cues people made for themselves worked better than cues made by others. This is why you write "why here" yourself.
- **Ratings:** Anki users can choose from four buttons, and [some prefer two](https://forums.ankiweb.net/t/does-using-all-4-answer-buttons-make-fsrs-more-accurate/70312) because the middle ones are hard to judge. Three is my compromise, since notes often hold several facts and can be partly remembered.

**What remains uncertain:** I found no study comparing isometric and top-down views for memory, and none of a tool like this used with someone's own notes over months. I read the results section of the irregular layouts paper. The others here are from abstracts or search summaries.
