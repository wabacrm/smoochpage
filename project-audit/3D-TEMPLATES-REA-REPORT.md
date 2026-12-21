# 3D Templates Reverse-Engineering & Architecture Report

Target inspected: `https://dilsecraft.com/gifts` and live public previews (`/gifts/demo/christmas`, `/gifts/demo/new-year`, `/gifts/demo/christmas-magic`, `/gifts/demo/north-pole`, `/gifts/demo/3d-museum`, `/gifts/demo/year-wrapped?variety=cute`, `/gifts/demo/apology?variety=little-sorry`).

> **Clean-room rule:** No proprietary source code, GLB/GLTF models, audio files, branding, or assets were copied. All SmoochPage implementations are 100% original React Three Fiber + Three.js procedural scenes.

## Observed Architecture Summary

| Demo | Engine / Stack | Assets | Core Rendering Features |
| --- | --- | --- | --- |
| `/gifts/demo/christmas` | Vanilla Three.js r128 + GLTFLoader + SkeletonUtils | External `.glb` models (characters, deer, castle, helicopter) + `.m4a`/`.wav` | `InstancedMesh`, `CatmullRomCurve3`, `Fog`, 4 `ShaderMaterial`s, `HemisphereLight`/`DirectionalLight`/`PointLight` |
| `/gifts/demo/new-year` | HTML5 Canvas + DOM chapters | `/theme.m4a` | Multi-chapter party flow (bunting, gift reveal, photobooth strip, memory slip, popper, cheers tower, candle wish, replay) |
| `/gifts/demo/christmas-magic` | HTML5 Canvas + DOM | Voice clips `.mp3` | Snow overlay, tree decorating meter, envelope letter, snow globe shake, gift modals, scratch reveal |
| `/gifts/demo/north-pole` | HTML5 Canvas + DOM | Voice clips `.mp3` | Ticket boarding, sleigh clouds, reindeer carrot feeding, gift box wrap builder, falling cookie game, scroll |
| `/gifts/demo/3d-museum` | WebGL 3D gallery shell (server-hydrated) | Ambient `.mp3` tracks | Entry ticket, hall selector, virtual joystick, guided tour, dance emote, framed photo viewer, snapshot |
| `/gifts/demo/year-wrapped?variety=cute` | Pure procedural Three.js | Zero GLBs | `MeshPhysicalMaterial`, `PCFSoftShadowMap`, `SRGBColorSpace`, `CapsuleGeometry`, `ExtrudeGeometry`, slide navigation |
| `/gifts/demo/apology?variety=little-sorry` | Pure procedural Three.js | Zero GLBs | `PCFSoftShadowMap`, guided story stops (door, bear, envelope, flower, hug box) |

## Key Engineering Insights

1. **Procedural 3D is fast & reliable on mobile:** Both `year-wrapped` and `little-sorry` prove that glossy lighting, `PCFSoftShadowMap`, soft fog, custom sky gradients, rounded capsules/extruded shapes, and curated camera choreography look premium with zero external `.glb` downloads.
2. **Walkable / guided exploration feels magical:** Users love having a virtual joystick / drag-orbit alongside quick preset camera stops, an intro "Open your gift →" overlay (which also unlocks Web Audio cleanly), sky crackers/fireworks, a polaroid snapshot button, and a personal letter with hug-back reply.
3. **SmoochPage upgrades:**
   - **`christmas3d` (Full Rebuild):** Replaces the 3-cone placeholder with a full procedural snowy village — GLSL aurora sky dome, twinkling starfield, instanced pine forest, glowing centerpiece tree with baubles/garland/star, animated steam train on real dual rails with sleepers, cozy cottages with lit chimneys, gliding Santa sleigh + reindeer on a `CatmullRomCurve3`, articulated couple figures, optional indoor Memory Gallery pavilion, sky fireworks, virtual joystick + camera presets, Polaroid snapshot, Web Audio chimes, and letter/hug-back.
   - **`newyear3d` (New 3D Template):** Upgrades the observed multi-chapter New Year party into an interactive **3D Midnight Rooftop Party 2027** — city skyline with instanced lit towers, reflective water horizon, giant glowing 3D `2027` marquee sculpture, live countdown clock, rising wish lanterns, interactive champagne glass tower with rising bubbles, multi-color 3D fireworks bursts, 3-frame memory photobooth strip, confetti popper, letter & cheers-back.
