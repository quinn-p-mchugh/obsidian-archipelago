# Turning 3D models into pictures

The map is flat, so 3D models have to become pictures first. This draws a whole folder of them from the map's angle. You don't need it for packs that are already pictures.

It reads glTF and GLB files. Many packs come in several formats, so look for a folder with one of those names.

**Once:** install [Node.js](https://nodejs.org) 22 or newer, then run:

```bash
cd tools/art
npm install
npx playwright install chromium
```

**For each pack:** pass the folder of models, then a folder for the pictures.

```bash
node convert.mjs "path/to/pack/glTF" "path/to/vault/Archipelago art/My pack"
```

Delete the pictures you don't want, and rename the rest to what you want to call them. If the models face the wrong way, add `--turn 45`, or another number of degrees.

**To make the ground,** pass the colors of its top and sides:

```bash
node convert.mjs --tile 8fbf5a,a9784c "path/to/vault/Archipelago art/My pack"
```

To include a pack with the plugin itself, use a folder in `art/` instead, and follow "Develop it" in the [main README](../../README.md#develop-it).
