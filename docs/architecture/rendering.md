# Rendering

It looks like 1996 on purpose. Everything three.js lives in `src/gfx/`. `World` (`world.js`) is the only class other layers touch; it composes small single-purpose modules.

## The look

* **Low resolution:** the renderer draws at a fixed internal height (288 px by default; the RES button cycles 240/360/480) and the canvas is stretched with `image-rendering: pixelated`.
* **Flat and unlit:** track meshes use vertex colours and `MeshBasicMaterial`. No textures except the finish-line checker.
* **Fog and scanlines:** distance fog in the race, a CRT overlay (`#crt`) in CSS.
* **Beat pulse:** `World.update(dt, beatPhase)` brightens every track piece on each beat.

## Module map

| File | Builds |
|---|---|
| `world.js` | Renderer, scene, camera, lighting; composes everything below; `setTrack`, `pick`, `placeShip`, `update`, `render` |
| `trackMesh.js` | One vertex-coloured mesh per piece (road, edge colours, rails, zone tint). One per piece so we can pick and highlight |
| `decoration.js` | Wireframe pillars, struts and zone gates (tunnel arch, riser frame, echo chevrons) in one `LineSegments` |
| `wormhole.js` | The closed tube roof and its animated shader |
| `pickupMeshes.js` | Orbs, wall pads and the pint, plus their per-frame animation |
| `obstacleMeshes.js` | Gauntlet boxes; adds, hides and prunes every obstacle |
| `fenceMesh.js` | The hurdle: a striped fence, every corner placed on the road's surface so it follows a bank |
| `gapMesh.js` | The edges of the hole behind it. The hole is left out of the road's mesh (`trackMesh.js`); `World.cutGap` rebuilds the pieces it is in |
| `barrierGlow.js` | The ribbon of light under a craft that follows a bend in the air |
| `gates.js` | Start gate and chequered finish gate |
| `ground.js` | The grid far below the track |
| `sky.js` | Gradient dome, sun, stars (all follow the camera) |
| `shipMesh.js` | A low-poly craft, its flame and shadow; `placeShipMesh` copies sim state onto it |
| `particles.js` | A fixed pool of GL points for exhaust, sparks and bursts |
| `spray.js` | The plume off a drift: 2600 soft flecks in one draw call, thrown by `race/driftSpray.js` |
| `palette.js` | **Every colour** the layer uses |

## Track to mesh

`buildPieceGeometry` samples the track every 2 units and lays a 17-vertex strip across the road from the left edge to the right edge (`-halfWL` to `+halfWR`), so banked corners with an outside wall are simply wider on one side. Heights come from `track.heightAt(i, x)`, the same function the sim uses, so what you see is what you drive on.

## Cameras

* **Builder:** `ui/orbitCamera.js` orbits a goal point that eases toward the selection.
* **Race:** `race/cameraRig.js` is a chase camera (pulls back with boost, widens FOV with speed, shakes on hits) that blends into the cockpit inside wormholes. See [Wormhole](../features/wormhole.md).

## Builder vs race view

`World.setFog(on)` switches both: in the race the fog is on and wormhole roofs are opaque; in the builder the fog is off (so you can see the whole track) and wormhole roofs are ghosted to 22% so the track inside stays visible.


## Worlds (themes)

`gfx/themes.js` holds the presets (ACID, ICE, INFERNO, TOXIC, MONO) and `resolveTheme({ preset, custom })`, which merges the four colour overrides (sky, road, edge, neon). `World.setTheme` is cheap when nothing changed; otherwise it writes the result into the live palette (`applyTheme` in `palette.js`), recolours the sky/sun and the fog. Track meshes bake colours when built, so callers (`Editor.refresh`, `Race.start`) follow `setTheme` with `setTrack`. Add a preset by adding an entry to `THEMES` (append only - see Share code). Gameplay colours (pints, pads, obstacles, portals) are deliberately not themed so they stay readable in every world.

## Smoke and the warp tunnel

`smoke.js` is a pool of 160 sprites with a soft black radial texture; `emit(x, y, z, vx, vy, vz, size, life, grow)` places one, `update` drifts it, applies drag, swells and fades it. `warpTunnel.js` wraps the wormhole shader around the camera as a cylinder, drawn over the scene (no depth test) at up to 60% opacity while `Ship.warpLevel` is above zero.

## Portals and hazards

`portalMeshes.js` builds the three pills (cherry, mitsi, ghost) as bevelled discs with the imprint drawn on a small canvas texture, materials shared per kind, and animates them from `pickupMeshes.js`. `hazardMeshes.js` draws dropped oil slicks as discs on the road, synced each frame from `WeaponSystem.hazards`.
