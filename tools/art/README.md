# Making landmark pictures

This turns KayKit's 3D models into the flat images in `assets/art/`. You only need it to add landmarks.

```bash
git clone https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0
cd tools/art
npm install
npx playwright install chromium
node render.mjs <path to the pack>/addons/kaykit_medieval_hexagon_pack/Assets/gltf
```

To add a landmark:

1. Add its model to `models.mjs`, then run the command above.
2. Add its pictures to `src/art/pictures.ts`.
3. Add its name to the end of `STRUCTURES` in `src/core/landmarks.ts`.

**Never change a released picture.** People have memorized it. Check that `git status` shows only new images.
