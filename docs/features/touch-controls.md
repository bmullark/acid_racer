# Touch controls and fullscreen

Racing on a phone or tablet. The builder is still a desktop tool.

## What the player sees

In a race on a touch device (a coarse pointer, or `?touch` on the address for testing on a desktop):

| Where | Button | Same as key |
|---|---|---|
| left / right half of the screen | touch and hold | arrows: steer (slide across the middle to switch) |
| right, upper | GAS (+25% speed), BRAKE | Up, Down |
| bottom right | HOP, DRIFT, ORB, REAR | Space, Shift, F (tap), F + Down (REAR sends a virtual `RearFire` code, so it does not brake) |
| top right | ✕ EXIT, ⛶ FULLSCREEN | Esc |

HOP in the air spins, as with Space. DRIFT while steering is the drift boost. The keyboard hint is hidden. Speed, drift and boost are compact in the bottom left, out of the road's way. In portrait a "turn your phone sideways" screen covers the game.

## How it works

* `race/playerInput.js` has `setKey(code, down)`. The keyboard handler calls it, and so do the buttons. Nothing downstream knows touch exists.
* `ui/touchControls.js` builds the buttons. Each button captures its own pointer, so several can be held together (steer and hop and drift). `setActive` shows them only for a race on a touch device (called from `app.setMode`).
* `ui/fullscreen.js` wraps the Fullscreen API and asks for landscape on entry. The button is hidden where the API is missing.
* `styles/touch.css` holds the layout, safe-area insets for notches, and disables page zoom, scroll and long-press menus.

## iPhone

iPhone Safari has no Fullscreen API for pages, so the button is not shown there. Share, then Add to Home Screen, and it launches fullscreen (the `apple-mobile-web-app-capable` tags in `index.html`). iPad and Android Chrome use the button.

## Not done

* Tilt steering.
* A touch-friendly builder (the track builder needs a mouse and keyboard).
* Tested only in lint, build and unit tests (`test/playerInput.test.mjs`). It has not been tried on a real phone yet.
