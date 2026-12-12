# Character rendering · procedural v1
The generated photorealistic concept is a visual target, not a mesh. This commit implements the first upgrade using original code and artwork, not EA assets or imported scans.

- Stable appearance seed based on player ID; synthetic skin, iris, hair, beard, body and facial proportions. Player height comes from the existing database in cm. Appearance is not a verified likeness of real players; no nationality-based mapping. Transfers do not change the seed.
- Shared indexed anatomical head geometry with chin, cheeks, nose, eyelids and lip contours. Three jaw shapes, independent head proportions, four scalp meshes, bald and buzz variants. One texture atlas with painted facial features; generated only on roster changes. No network dependency.
- Improved torso contours, sleeve/sock/boot variations, procedural club-colour fabric and original generic badge, actual assigned shirt numbers where available, safe fallback numbering. Patterns are fictional approximations, not accurate licensed club kits.
- Existing procedural limb animation, match logic, saves, UI and controls retained. Beauty and Performance use different geometry and atlas resolution. All players are instanced by mesh/material; no per-player texture or unique draw-call set. Additional face/scalp batches cost GPU time; benchmark before further detail.
- A face texture and head geometry are not photogrammetry. Eyes, beard and fabric details are procedural. The long-term target needs rigged art, higher-quality PBR textures and camera-distance LOD, preferably with reusable licensed assets and a dedicated portrait viewer.
- QA: unit tests cover deterministic profiles, numbering and finite geometry. A separate browser visual check captures both graphics tiers. Real iPhone GPU/frame-time measurement and visual acceptance remain required.

## Team consistency and regression checks
The actual match team ID and its primary/secondary colours flow from the career, quick match and TV screens to the renderer. All teammates share the same procedural shirt design even when representing a national side; contrast-safe colours distinguish both goalkeepers. Player identity remains separate from club identity. No external crests or exact licensed kit replicas are added.

Run `node scripts/check-characters.mjs` with Chrome installed. It exercises the real instanced renderer in WebGL with 22 characters, front/back/face views and a changed roster, in both graphics tiers; checks WebGL errors and shader exceptions and captures PNGs in character-qa. CI uploads these images. This is a desktop software-rendering smoke test, not a physical iPhone performance or visual acceptance test.
