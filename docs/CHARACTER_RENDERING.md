# v3: cinematic LOD and grounded motion
A third original CC0 source asset (19,358 triangles, 16 meshes) is available in Beauty for one character within 4.2m of the camera; remaining nearby athletes use match tier, far athletes low tier. Performance remains low-only. Face normals rebuilt and welded after morphs, skin shading and scalp variation improved, boot soles restored in close view. Contact correction for near athletes uses foot/toe joints and is bounded; locomotion transitions and recovery from falls blend weights, double-applied body tilt removed. No motion-capture or full IK yet, and no claim of photorealism. Physical iPhone performance remains unverified. New CI build is for the exact existing Sites preview; publication requires Sites access.

# Character rendering · anatomical rig v2

This version replaces the modular procedural mannequins with authored, continuous, skinned anatomical meshes from the CC0 character assets below. The previous renderer is retained only as a safe fallback while the files load or if loading fails. The fictional athlete base is not a real-player likeness and is not an EA asset.

- Two local glTF binary assets, 3,491 triangles (low) and 7,385 (match); 53-bone rig and 15 baked animation clips. One shared template per tier; meshes/texture resources shared where possible. Each active player has an independent skeleton. Beauty uses match detail for at most four players within 18m of the camera; Performance uses low only. The remaining players use Lambert materials; the detailed tier retains PBR normals. No full-mesh shadow pass; stadium contact shadows remain.
- Real heights normalized to source bounds, stable seeded body/face morphs, skin/hair/beard, boots, club palette, procedural kit artwork, real shirt numbers/family names. Eye decals and anatomical topology in close mesh. This is not exact likeness or licensed kit reproduction. No real-world photos or third-party sponsor marks added.
- Existing simulation coordinates, orientation, score, career and control contract are untouched. Animation uses baked idle/jog/sprint with blended weights, shot, fall, dive and celebration. These are presentation clips driven by the existing snapshot, not authoritative physics or motion capture. Feet/ball contact and arm motion need visual tuning on actual device.
- Local GLB resources included in offline cache; no runtime connection to source repository. Dispose materials, owned morph geometry, textures and skeletons. Async asset failure falls back to original renderer.
- CI visual QA waits for authored asset load, checks WebGL errors and render budget, captures standing front/back, face, full lineup, running, striking and substitution in both tiers. Physical iPhone performance, visual quality and long sessions still need testing.

## Provenance
Source: https://github.com/ArjunD717/Web-Based-Football-Game/tree/24f26bcd29d09d375867f1f9174e2d7bedf12dbb/assets
Original assets README explicitly labels the two GLBs CC0 1.0; original MakeHuman/MPFB anatomical base and rig repackaged by Innerscene, derivative kit and face art procedural. We import only these assets, not upstream program source. See public/characters/SOURCE.md. Original design is fictional. Further work: dedicated portrait LOD, more hair meshes, higher resolution skin textures, improved foot planting and measured batching.

---

## Historical procedural implementation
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
