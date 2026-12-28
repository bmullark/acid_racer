# Touch controls and fullscreen

Racing on the bus, basically. The game, its menus and the [track builder](track-builder.md#on-a-phone-or-tablet) all work on a phone or tablet.

## What the player sees

In a race on a touch device (a coarse pointer, or `?touch` on the address for testing on a desktop), steering is all left thumb and the actions are all right thumb. The middle of the screen is left clear for the road.

| Where | Control | Same as key |
|---|---|---|
| left half, anywhere | a floating stick: it appears where the thumb lands. Sideways steers, by degrees; pull down firmly to brake | arrows (analog), Down |
| bottom-right corner | DRIFT (largest, where the thumb rests), HOP, ORB, REAR | Z, Space, F (tap), F + Down (REAR sends a virtual `RearFire` code, so it does not brake) |
| top right | EXIT, ⛶ | Esc |

The throttle is held for you. The AI always holds it and the tracks are timed at that pace, so a GAS button would only keep the right thumb busy. Braking takes it off. The boost on touch is the same as on the keyboard: hold DRIFT through a corner and let go.

HOP in the air spins, as with Space. DRIFT never does, so holding it as you come in to land is safe. It takes touches from a ring around the button too, as thumbs land on it without looking.

Braking needs a pull that is more down than sideways. A thumb steering hard swings in an arc, and that used to brake you out of your drift. The controls are see-through and scale down on short phones. The stick rests faintly in the bottom-left until touched, and its base follows a thumb that slides past the rim, so it never runs out of travel mid-corner. The keyboard hint is hidden. The HUD shrinks: one row along the top, and speed, drift and boost in a slim bar at the bottom centre, between the thumbs. In portrait a "turn your phone sideways" screen covers the game.

## How it works

* `race/playerInput.js` has `setKey(code, down)`. The keyboard handler calls it, and so do the buttons. Nothing downstream knows touch exists.
* `race/playerInput.js` also has `setAnalogSteer(-1..1)`, which the stick uses (an arrow key held overrides it), and `autoThrottle`, which `setActive` turns on for touch races.
* `ui/touchStick.js` is the stick. Its math (`stickInput`: dead zone, analog steer, brake threshold; `followFinger`) is pure and tested in `test/touchStick.test.mjs`.
* `ui/touchControls.js` composes the stick and the buttons. Each one captures its own pointer, so the two thumbs work independently. `setActive` shows them only for a race on a touch device (called from `app.setMode`), and lets go of anything held when the race ends.
* `ui/fullscreen.js` wraps the Fullscreen API and asks for landscape on entry. The button is hidden where the API is missing.
* `styles/touch.css` holds the layout, safe-area insets for notches, and disables page zoom, scroll and long-press menus.

## The menus

`styles/small-screens.css` refits the menu and the results card for a narrow (portrait) or short (landscape) screen:

* Portrait is one column, and the racer cards fold up apart from the one you've picked. Landscape spreads out sideways.
* The button that moves you on (**RACE**, **JOIN ROOM**) sticks to the bottom of the screen, however long the list above it.
* Screens are centred with auto margins. `align-items: center` looks the same until a screen is taller than the phone, and then it cuts the top off where you can't scroll to it. We learned that one the hard way.

## iPhone

iPhone Safari has no Fullscreen API for pages, so the button is not shown there. Share, then Add to Home Screen, and it launches fullscreen (the `apple-mobile-web-app-capable` tags in `index.html`). iPad and Android Chrome use the button.

## Not done

* Tilt steering.
* Holding DRIFT and tapping HOP at the same time takes two fingers on the right.
* Tested in unit tests and a phone-sized browser frame with synthetic touches, not yet on a real phone.
