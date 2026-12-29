# Lift anatomy views

Rebuilds `apps/echo/assets/anatomy/*.jpg` and `apps/echo/src/lib/liftViews.ts` from the
muscles in `apps/echo/src/lib/liftGuide.ts`. Run after adding a new main/helper combination.

Needs Python with Pillow, Node, and the BodyParts3D model (CC BY-SA 2.1 JP, keep the credit).
Keep the model outside the repo:

1. From <https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/> download
   `isa_BP3D_4.0_obj_99.zip` (143 MB) and `isa_parts_list_e.txt`, `isa_element_parts.txt`,
   `isa_inclusion_relation_list.txt` into one folder, and unzip the model into `model/` there.
2. Make a work folder holding `render.html` and `three.module.js` (npm `three`, `build/`).
3. `python3 pack.py <model-folder> <work>/data`
4. `python3 server.py <work> <work>/frames`, then open `http://127.0.0.1:8765/render.html`.
5. In the page console: `await run(<output of: node --experimental-strip-types combos.mjs>)`
6. `python3 grid.py <work>/frames ../..`

The model has no latissimus dorsi or rectus abdominis meshes.
