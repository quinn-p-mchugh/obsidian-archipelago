# Making landmark pictures

This turns 3D models into the flat images in `assets/art/`. You only need it to add landmarks. Every image uses the same angle, light, and tile size, so models from different packs fit together.

Put the packs side by side in one folder, then pass that folder:

```bash
git clone https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0 packs/kaykit-medieval-hexagon-pack-1.0
cd tools/art
npm install
npx playwright install chromium
node render.mjs ../../packs
```

To choose new landmarks, add them to `candidates.mjs`, then run `node render.mjs ../../packs --candidates <folder>`. This leaves the plugin's own pictures alone. It needs every pack named in that file. [The list of packs](../../docs/starter-packs.csv) has their links.

To add a landmark:

1. Add its model to `models.mjs`, then run the command above.
2. Add its pictures to `src/art/pictures.ts`.
3. Add its name to the end of `STRUCTURES` in `src/core/landmarks.ts`.

**Never change a released picture.** People have memorized it. Check that `git status` shows only new images.
