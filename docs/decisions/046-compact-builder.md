# 046: One builder, with a compact layout for phones

Status: accepted

## Context

On a phone the builder was four desktop panels on top of one another. The 3D view was buried, 28 controls were off the screen in landscape, a piece on the timeline was under 2 px wide, and undo, pan, zoom and "see the whole track" only existed as keys or a mouse wheel.

## Decision

* **The same panels, laid out again.** `body.compact` turns `#build-ui` into a grid: bar, 3D view, tools, timeline, drawer, tabs. The palette, inspector and world panel share the drawer, one at a time. The small `BuilderDock` adds the buttons a keyboard would otherwise give you. A separate mobile builder would have been a second copy of everything to keep in step.
* **One place decides.** `ui/compact.js` sets the class for touch devices and small windows; the stylesheet never repeats those sizes.
* **The canvas is cut to the space left**, not drawn full-screen behind the panels, so the selected piece is in the middle of what you can see. `World` watches the canvas's size, as a drawer changes it without the window changing.
* **One finger turns, two move and zoom**, as in most 3D viewers. The timeline uses the same gesture code.
* **The timeline has a window** (`TimelineWindow`). It shows the whole song on a desktop, as before, and opens close in on a phone. It follows the selected piece, and the playhead until you scroll away.

## Consequences

* A new control in the top bar lands in the ☰ sheet by itself. A new panel needs a tab in `builderDock.js`.
* An iPad gets the compact layout even though the desktop one would nearly fit: with no keyboard it needs the buttons.
* The timeline acts when you let go, not when you press, so that a drag can be told from a tap. That goes for the mouse too.
