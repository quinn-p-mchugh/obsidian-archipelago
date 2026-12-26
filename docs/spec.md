# Archipelago: MVP spec, version 3

*Working title. The [prototype](#16-prototype) is built. The rest is a plan.*

**What it is:** an Obsidian plugin that turns notes into landmarks on small islands. You place every note yourself, it stays where you put it, and you practice recalling it with the titles hidden.

## What the red team found

Version 3 fixes these problems from version 2. The most serious are first.

| Problem | Why it matters | Fix |
|---|---|---|
| **The map could lose changes when it syncs.** This is unlikely with one user. It takes an edit on a device that hasn't finished syncing, such as a phone that was offline. | Obsidian Sync uses ["last modified wins"](https://obsidian.md/help/sync/troubleshoot) for Canvas files, so one set of changes would be dropped. | Realms are Markdown files with one line per note, which Obsidian Sync merges. This took no extra work. See [section 12](#12-storage-and-technical-design). |
| **The one-week test couldn't prove anything.** | With 25 notes on each side, chance alone can produce a gap of about 28 percentage points. The 20% target was too small to detect. It also tested plain Canvas, not this idea. | Test with a small prototype, a fair comparison, and a rule set in advance. See [section 16](#16-prototype). |
| **The MVP was too big to learn from quickly.** | It had 13 groups of must-haves before you could find out whether walks help. | Build a prototype first. Three features move out of the MVP. |
| **Quick placing worked against memory.** | A speed target rewards not thinking about where a note goes. | The speed target is gone. You can add a "why here" line and walk new notes right away. |
| **Household objects looked out of place.** | An icon sitting on a hill isn't a place. | Landmarks belong to the island's world, and you supply the meaning. |
| **40 landmarks for 500 notes meant many repeats.** | Similar cues are easy to confuse. | Landmark, surroundings, and color combine into hundreds of looks. |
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
5. **Nothing traps you.** Your notes aren't changed, and each realm is a readable text file in your vault.

### Non-goals

| Not in the MVP | Why |
|---|---|
| Walk-in 3D, VR, or a rotating camera | Much more work, with no clear benefit on a phone or laptop screen. |
| Automatic layout of any kind | Choosing the place is part of remembering it. |
| Moving files when tiles move | Useful, but risky. It comes next, once the map itself is reliable. |
| Due dates, streaks, and reminders | They create upkeep. Test whether walks help first. |
| Backups and restoring | The map is a file in your vault, so your own vault backup covers it. |
| Storing the map as an Obsidian Canvas | Changes made on two devices could be lost. A **Copy to Canvas** command can come later. |
| Sharing realms or a separate app | This tests a personal memory tool inside Obsidian. |

## 3. Core rules

If a feature conflicts with one of these, the feature changes.

1. **You place every note.** The plugin can hint, but never decides.
2. **Placed notes stay put.** Edits, renames, sync, updates, and moving files in Obsidian never shift one.
3. **Each note has one place** across all realms.
4. **Islands never touch.** At least one empty space separates them. A space that borders two islands is a *channel*, and stays empty.
5. **Gaps are allowed.** Moving a note away leaves a lagoon. Nothing closes it, and you can fill it later.
6. **A landmark's look is permanent** unless you change it.
7. **The map never edits a note's text.** It writes a Markdown file only when you create a note from the map.
8. **Every map change can be undone** until you close Obsidian.
9. **Nothing nags.** No badges, overdue counts, or reminders.

## 4. Realms, islands, tiles, and landmarks

| Term | Meaning |
|---|---|
| **Realm** | One map, with one or more folders and its own look. |
| **Island** | A named group of notes within a realm. |
| **Tile** | One hexagon of ground. It is a place. |
| **Landmark** | The building or natural feature standing on a tile. It is the note. |
| **Why here** | A short line you can write about why a note belongs at its landmark. |
| **Harbor** | Notes in a realm's folders that aren't placed yet. |
| **Ruin** | A landmark whose note can't be found. Its place is kept. |

### Realms

- A realm holds one or more folders, including their subfolders. If a subfolder belongs to a different realm, that realm gets its notes.
- Each realm is its own Markdown file, designed for up to 500 notes. Realm files never appear in a harbor.
- You choose a ground color and sea color when you create one, so realms look different from the start. Full themes, such as tropical or volcanic, come next.
- Changing a realm's look later never moves anything or swaps landmarks. The plugin first says: *"This will look different from the realm you've learned."*

**Why "realm":** it suggests a distinct place, and it can't be confused with Obsidian's words *vault*, *folder*, or *canvas*. "World" is the plainest alternative.

### Is a note the tile or the landmark?

**Decided: the note is the landmark, with one note per landmark and one landmark per tile.** Memory palaces tie each thing to remember to a physical thing, and a tile is only the ground.

- A windmill is easier to remember than a hexagon.
- You pick up a landmark and put it somewhere else, which makes moving notes easy to understand.
- Ground can later carry paths, forests, and bridges without pretending to be notes.

**Several notes on one tile** would save space, but would make "what's here?" ambiguous and small targets hard to tap. Put related notes on neighboring tiles instead. Files that a note links to or embeds are available when you open it.

### Matching notes to landmarks

Landmarks always fit the island's world. The question to ask is: ***where in this world would this note live?***

| Note | Landmark | Why here |
|---|---|---|
| Sam's favorite things | Cottage with a lit window | "Sam's house, with everything they love inside" |
| A research claim you doubt | Rickety bridge | "I wouldn't put my weight on this yet" |
| Budget | Watermill | "Money flows in and gets used" |
| Big life questions | Lighthouse | "What I steer by" |

Three things make a place distinct:

1. **The structure,** such as a cottage, mill, or old oak.
2. **Its surroundings,** such as a pond, orchard, or rocks.
3. **Its color.**

With 25 structures, 6 surroundings, and 4 colors, there are 600 combinations. The plugin avoids suggesting a structure that is already on the island, because two cottages that differ only in roof color are easy to confuse.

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

- **Change landmark** opens the gallery, where you can search by word, such as "bridge" or "home," and choose surroundings and color.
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
- **Change a landmark:** select it and choose **Change landmark**. Structures already on that island are marked.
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
| Both devices changed different notes or islands | Obsidian Sync merges the changes by default. Other sync services may keep two copies of the file instead. |
| Both devices moved the same note | One place wins. |
| After merging, two notes share a space, or islands touch | Nothing is moved or hidden. *"Two notes ended up in the same space. Choose where one goes."* |
| A note appears twice | You choose which place to keep. |
| One line can't be read | Everything else loads. The damaged line stays in the file, and you're told which one it is. |
| The whole file can't be read | The plugin doesn't overwrite it, and tells you its name. |
| The file changes while you're dragging | Your move is applied to the newest version. If the space was taken, the landmark goes back and you're told why. |

### Flow 12: Open the realm file, or stop using the plugin

- **Opening a realm** from Obsidian's file list shows the map. A menu item, **Open as text**, shows the file itself.
- **Without the plugin,** the file is readable text listing each island and note. Your notes are unchanged.
- **If you edit the file by hand,** the map follows it. Anything that breaks a core rule is shown for you to fix.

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

**Someone using a phone**

9. As a phone user, I want panning and moving to feel different, so that I don't move notes by accident.
10. As a phone user, I want to stop a walk at any time, so that I can practice in spare moments.

**Someone using a keyboard or screen reader**

11. As a keyboard or screen reader user, I want a text version with the same actions, so that I can place, move, and recall notes too.

**Someone who may leave**

12. As a cautious user, I want the layout in an open format, so that I keep my work if the plugin is abandoned.

## 8. Requirements

These apply to the MVP. The smaller prototype is in [section 16](#16-prototype).

### Must have (P0)

**P0.1 Permanent places**
- [ ] After adding, editing, renaming, moving, and deleting notes and restarting Obsidian, every landmark I didn't move has the same position.
- [ ] Moving a file in Obsidian never moves its landmark.
- [ ] The plugin never moves a placed note by itself, even to fix a sync conflict.
- [ ] A released landmark picture never changes. If one is ever missing, a plain marker holds its place.

**P0.2 Realms**
- [ ] I can create, rename, switch between, and remove realms.
- [ ] Removing a realm asks first, moves its file to the trash following my Obsidian settings, and doesn't touch my notes.
- [ ] For nested folders, the closest one decides the realm. A note has at most one place.
- [ ] Each realm has its own ground and sea colors.

**P0.3 Placing**
- [ ] After I place a note, the next is ready without another tap.
- [ ] "Why here" is optional, and can be added or changed later.
- [ ] The plugin never places a note without my choosing its space.
- [ ] I can search the landmark gallery by word.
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
- [ ] An unreadable realm file is never overwritten.

**P0.8 Missing notes**
- [ ] Renaming or moving a note inside Obsidian keeps its landmark.
- [ ] A missing note becomes a ruin that I can reconnect or remove.

**P0.9 View and art**
- [ ] The camera pans and zooms, but doesn't rotate.
- [ ] At least 25 structures, 6 surroundings, and 4 colors are included.
- [ ] The suggested structure isn't already on that island until all have been used.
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
- [ ] When two copies of a realm change different notes and are merged as text, both sets of changes survive.
- [ ] One damaged line never stops the rest of a realm from loading.
- [ ] The plugin makes no network requests and collects no usage data.

**P0.13 Phone and speed**
- [ ] Panning the map never opens Obsidian's sidebars, except from the screen edges.
- [ ] The plugin download is under 3 MB, including art.
- [ ] On the maintainer's Android phone, a 500-note realm opens within 2 seconds and pans at 30 frames per second or better.

### Next (P1), in order

1. **Footpaths and ferry routes** from your existing links ([section 10](#10-showing-connections)).
2. **Island folder links** ([section 9](#9-linking-islands-to-folders)).
3. **Realm themes,** starting with tropical and volcanic.
4. **Your own prompt for a note:** a property such as `recall: Three gifts Sam would love` replaces *"What's here?"* You add it yourself.
5. **Saved walks,** such as "Monday review."
6. **Join islands and make room automatically,** if doing it by hand proves annoying.
7. **Copy to Canvas,** which makes a one-time copy of a realm as an Obsidian Canvas.
8. **Important notes stand taller.** You mark a note as important and its tile rises like a hill, so it's easy to spot.

### Later (P2)

- Painted ground, such as forest or meadow, to mark a kind of note.
- Spaced repetition as an optional **Due** filter. [`ts-fsrs`](https://www.npmjs.com/package/ts-fsrs) is a free, MIT-licensed option.
- Your own models as landmarks.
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

**Show them only when you select something,** with a switch to show all. This avoids a tangle, and the island you're memorizing doesn't change each time you add a link.

## 11. Art

**Landmarks belong to the world.** Every one is a building or natural feature that could stand on that island. See [Matching notes to landmarks](#matching-notes-to-landmarks).

**Aim:** the warmth of games like Dorfromantik, with small, rounded, distinct models. Use its mood as inspiration. Don't copy its models or use its files.

### Free libraries

All three are listed as CC0, meaning free to use, change, and share without credit.

| Library | What it offers | Best for |
|---|---|---|
| [KayKit Medieval Hexagon Pack](https://kaylousberg.itch.io/kaykit-medieval-hexagon) | More than 200 hex tiles, buildings, and props, including windmills, trees, mountains, rivers, and coasts | The main style |
| [Kenney Hexagon Kit](https://kenney.nl/assets/hexagon-kit) | About 70 models, also hexagonal | More buildings and terrain |
| [Kenney Nature Kit](https://kenney.nl/assets/nature-kit) and [Pirate Kit](https://kenney.nl/assets/pirate-kit) | 330 and 70 models, with ships, trees, and rocks | Natural landmarks, and a start on a tropical theme |

**Recommendation:** start with KayKit alone, so everything matches. Add Kenney models only where they look right beside it.

**Gaps**
- I didn't find a CC0 volcanic hex set. That theme may need recolored rocks and a few custom models.
- These packs lean medieval, which now helps, because everything looks like one world. Leave out military buildings, which suit few notes.
- The KayKit files are opened, rendered, and in use. I have only read the listings for the others.

### How the art reaches the map

Turn each model into a flat image once, from the same isometric angle and with the same lighting. The images are packed inside `main.js`, because Obsidian doesn't install separate image files. This avoids a 3D engine and keeps the plugin light on a phone. Structures, surroundings, and colors are stored separately and drawn together, so 600 looks don't need 600 images.

## 12. Storage and technical design

| Data | Location | If it is lost |
|---|---|---|
| Everything about a realm: places, islands, landmarks, "why here" lines, folders, colors, hidden notes, and notes left out of walks | One Markdown file per realm, such as `Garden realm.md` | The layout is gone, unless your vault backup has it |
| Walk results | The plugin's `data.json` | Your history is gone. The map is fine. |

The harbor is worked out from the realm's folders minus placed and hidden notes, so it can't become outdated.

### Example realm file

````markdown
---
archipelago: realm
folders: [Garden]
---
```archipelago
{"island":"i1","name":"History","at":[12,4]}
{"id":"k3f9","note":"Garden/Beekeeping.md","on":"i1","at":[0,1],"landmark":"mill/pond/red","why":"Busy all day, like a hive"}
{"id":"p7c2","note":"Garden/Compost.md","on":"i1","at":[1,1],"landmark":"oak/rocks/green"}
```
````

**Why this format**

- **It merges.** Each note is one line, so changes to different notes don't collide. I simulated 2,000 pairs of conflicting edits with the merge method Obsidian Sync names in its help pages, and every change survived. Each pair changed different items. I haven't tested it in Obsidian Sync itself.
- **Moving an island changes one line.** Each note's position is relative to its island, so an island can't lose its shape halfway through a sync.
- **It doesn't clutter your graph.** Notes are listed as plain paths, not links.

**What it costs:** the map no longer opens in Canvas, and the plugin must update paths itself. If a note is renamed while the plugin is off, it becomes a ruin that you reconnect.

### Main decisions

- **TypeScript and the browser's 2D canvas,** with no 3D engine and no libraries shipped in the MVP.
- **Each save changes only the affected lines in the newest file,** using Obsidian's `Vault.process`.
- **Lines the plugin doesn't recognize are kept.**
- **Position is separate from drawing.** The view and art can change later without moving anything.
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
| **A sync service other than Obsidian Sync doesn't merge files** | Both copies are kept by many services, but combining them is manual. Include realm files in your vault backup. |
| **"Why here" feels like homework** | It's optional everywhere. Drop it if you don't use it in the prototype. |
| **Practicing "Both" hides what went wrong** | Record place and content separately. |
| **You rate yourself too kindly** | Reveal comes before rating. Place is scored automatically. |
| **Landmarks look alike or don't suit the notes** | Look at the prototype's set at phone size before choosing the rest. |
| **Too many realms weaken the effect** | Start with one. Add a second only when the first feels familiar. |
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
6. *Engineering:* How large does the art make the plugin?

**Answer later**

7. *Design:* Do Kenney and KayKit models look right together?
8. *You:* Are "Archipelago" and "realm" the right names?

## 16. Prototype

The prototype answers one question: **does placing notes on a map and walking them help you remember, and do you enjoy it?** Everything else waits.

### What it includes

| Part | In the prototype | Left out for now |
|---|---|---|
| **Realm** | One, from one folder | Several realms, colors, and themes |
| **Placing** | The next note is always in your hand. Tap a space. Skip and undo. | Peek, previewing the next two, hiding notes, and linked-note hints |
| **Landmarks** | About 24 structures, with color if the pack allows it | Surroundings and a searchable gallery. You tap through choices. |
| **"Why here"** | Yes | |
| **Moving** | Drag a note or a whole island | Groups, joining, and splitting |
| **Finding** | Tap a landmark, then **Open note** | Search, **Show on map**, list view, and creating notes on the map |
| **Walk** | **What's here** and **Where it is**, for an island or everything. Hint, reveal, and three ratings. | **Both,** filters, and saved choices |
| **Renames** | Landmarks follow notes renamed in Obsidian | Ruins show as a plain "Missing" marker |
| **Saving** | The realm file from section 12 | Merge messages |
| **Comparison** | A built-in test, described below | |

**Not ready for other people:** it leaves out the list view and other access features, so it can't be released to anyone else. They return in the MVP.

### What it takes to build

| Needed | Status |
|---|---|
| The plugin's code | Done. It is about 4,100 lines without comments, nearly three times my estimate. |
| A separate GitHub repository | Done |
| KayKit's hexagon models, turned into images | Done. There are 24 landmarks, and 12 of them come in four colors. |
| Automated tests | Done, using a browser and a stand-in for Obsidian |
| Obsidian on your computer and Android phone | You have the only place to test these |
| A copy of your vault, or a small test vault | Recommended for the first run |

**Installing it:** copy `main.js`, `manifest.json`, and `styles.css` into `.obsidian/plugins/archipelago/` in your vault, then turn it on in Obsidian's settings.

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
- Then build the rest of section 16 and run the test.
- **Continue if** the rule above says so.

**Phase 2: A map you can rely on**
- Search, **Show on map**, creating notes with autocomplete, ruins, merge messages, groups, and several realms.
- **Continue if** nothing moves by itself during two weeks of real use.

**Phase 3: Complete the MVP**
- Surroundings, the landmark gallery, **Both**, walk filters, the list view, and keyboard and screen reader support.
- **Continue if** you still use it in week 4.

**Phase 4: Share it**
- Open-source release, README, and a small beta before submitting to Obsidian's community list.

**If you need to cut something:** drop **Both** first, then several realms. Don't cut the list view or the options that avoid dragging before sharing it.

**Where the code lives:** a separate repository, not your website's.

## 18. Evidence

- [Method of loci review, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12514325/): the method helped recall, but the authors rated the evidence low to very low quality.
- [Visual overview study, 2019](https://dl.acm.org/doi/fullHtml/10.1145/3290605.3300521): seeing the whole space improved spatial memory on wall displays.
- [Irregular vs. tidy layouts, 2023 preprint](https://arxiv.org/abs/2308.12201): people remembered more locations from irregular layouts 1 and 3 days later. It did not test hexagons.
- [Testing vs. rereading, 2014](https://pubmed.ncbi.nlm.nih.gov/25150680/): a review of studies on recalling information instead of rereading it. This is why titles are hidden first.
- [Practicing a route on a map, 2025](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12028561/): practice improved navigating forward but made going backward worse. This is why walks vary their start and direction.
- [Expected vs. unexpected locations](https://pmc.ncbi.nlm.nih.gov/articles/PMC11179179/): people recalled locations more accurately when objects were where they'd expect them. This supports landmarks that fit their world.
- [Making your own cues, 2015](https://labs.psychology.illinois.edu/~asbenjam/pubs/TullisBenjamin2015b.pdf): cues people made for themselves worked better than cues made by others. This is why you write "why here" yourself.
- **Ratings:** Anki users can choose from four buttons, and [some prefer two](https://forums.ankiweb.net/t/does-using-all-4-answer-buttons-make-fsrs-more-accurate/70312) because the middle ones are hard to judge. Three is my compromise, since notes often hold several facts and can be partly remembered.

**What remains uncertain:** I found no study comparing isometric and top-down views for memory, and none of a tool like this used with someone's own notes over months. I read the results section of the irregular layouts paper. The others here are from abstracts or search summaries.
