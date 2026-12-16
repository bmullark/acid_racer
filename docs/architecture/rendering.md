# Rendering

Everything three.js lives in `src/gfx/`. `World` (`world.js`) is the only class other layers touch; it composes small single-purpose modules.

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
| `obstacleMeshes.js` | Gauntlet boxes |
| `gates.js` | Start gate and chequered finish gate |
| `ground.js` | The grid far below the track |
| `sky.js` | Gradient dome, sun, stars (all follow the camera) |
| `shipMesh.js` | A low-poly craft, its flame and shadow; `placeShipMesh` copies sim state onto it |
| `particles.js` | A fixed pool of GL points for exhaust, sparks and bursts |
| `palette.js` | **Every colour** the layer uses |

## Track to mesh

`buildPieceGeometry` samples the track every 2 units and lays a 17-vertex strip across the road from the left edge to the right edge (`-halfWL` to `+halfWR`), so banked corners with an outside wall are simply wider on one side. Heights come from `track.heightAt(i, x)`, the same function the sim uses, so what you see is what you drive on.

## Cameras

* **Builder:** `ui/orbitCamera.js` orbits a goal point that eases toward the selection.
* **Race:** `race/cameraRig.js` is a chase camera (pulls back with boost, widens FOV with speed, shakes on hits) that blends into the cockpit inside wormholes. See [Wormhole](../features/wormhole.md).

## Builder vs race view

`World.setFog(on)` switches both: in the race the fog is on and wormhole roofs are opaque; in the builder the fog is off (so you can see the whole track) and wormhole roofs are ghosted to 22% so the track inside stays visible.
