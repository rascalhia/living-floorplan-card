# Living Floorplan Card

A 3D floorplan of your home for Home Assistant dashboards. Lights glow and spill through doorways, windows and doors slide open, air conditioners blow, and a pawn shows who is where.

![Example apartment at night](docs/example.png)

*(The apartment above is made up. It is the example you get when you add the card.)*

[Leia em português](#em-português)

## Features

- **Lights**: track, profile, strip, spot, sconce and pendant, each with its own entity. The glow is a precomputed light map, so it stays light on tablets.
- **Presence, climate, TV, doors and windows**, all from your own entities.
- **Day and night** from `sun.sun`, and panel colors from your theme.
- **Touch**: the first tap selects a room, the second turns its lights on or off. Rotation only works after tapping *Rotate*, so it does not fight with view swiping.
- **Made for wall tablets**: draws only when something changes, stops when hidden, and frees WebGL when you leave the view.
- **Private**: no tokens, no network calls. Your plan lives in your dashboard configuration, not in this file.
- **Drawing editor**: draw rooms with your finger or mouse; the card builds the walls. English and Portuguese.

## Install

Needs Home Assistant 2026.12 or newer.

[![Open your Home Assistant instance and open a repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=rascalhia&repository=living-floorplan-card&category=plugin)

Use the button above, or go to **Settings → Marketplace → Add from link** and enter `rascalhia/living-floorplan-card`. Then install it and reload the browser. The Marketplace is the former HACS, built into Home Assistant since 2026.11.

Manual: copy `dist/living-floorplan-card.js` to `/config/www/` and add `/local/living-floorplan-card.js?v=1` as a *JavaScript module* in Settings → Dashboards → Resources.

Add the **Living Floorplan** card to a view. It starts with the example apartment, and lights respond to touch before you choose any entity. In a *Sections* view, make the section two columns wide to fill a portrait tablet.

## Draw your plan

Edit the card and tap **Draw the floorplan**. It works on a phone and is roomier on a computer.

![Drawing editor](docs/editor.png)

- **Rooms**: drag to draw, drag the dots to resize, or type the sizes. Edges snap to the neighbors, leaving room for the wall. *Join a rectangle* makes L-shaped rooms.
- **Openings, lights and climate units**: pick the kind and tap the place. They move with the room.
- **Photo guide**: load a picture of your floorplan, mark a wall you know the size of and trace over it. The picture stays in your browser and is never saved.
- **See in 3D** shows the result. Nothing is sent to your devices there.
- **Done** returns to the card editor, where you save. Saving from the visual editor drops YAML comments outside `plan`.

Furniture is still edited in the code editor. So is anything else you prefer to type: see [examples/apartment.yaml](examples/apartment.yaml) and the options below.

### Walls written by hand

With `walls: auto` the card builds the walls from the rooms and cuts a hole for each opening. Plans with walls listed by hand keep working and the editor does not change them: rooms there move without their walls. *Rebuild walls* switches such a plan to `auto`, turning its doors, windows and thresholds into openings. Niches and columns may be lost, and you can undo it.

Units are meters. `x` grows to the right and `y` grows down, as on paper. A rectangle is `x0 y0 x1 y1`. Lists inside one value are separated by commas.

| Option | Description |
|---|---|
| `height` | `auto` fills the screen, or a number in px |
| `bottom_gap` | px left free at the bottom with `height: auto` |
| `rotation` | `auto`, `0`, `90`, `180`, `270` |
| `initial_room` | id of the room selected at start |
| `animate_airflow` | `false` keeps the airflow still |
| `pause_airflow` | list of `{entity, state}` that stop the airflow, such as a screen switch |
| `sun` | defaults to `sun.sun` |
| `tv` | `entity`, `position: "x y z"`, `width` |

**`rooms`**: `id`, `name`, `rects`, `floor: tile`, `area`, `presence`, `marker` (where the pawn stands), `light_targets` (points the wall lights aim at).

**`lights`**: `id`, `room`, `name`, `type` (`track`, `profile`, `strip`, `spot`, `sconce`, `pendant`), `entity`, `primary` (turns on with the room), `points`, `lines`, `height`, `cabinet_lines`, `cabinet_height`.

**`climates`**: `room`, `entity`, `box`, `direction` (`"1 0"` blows right, `"0 1"` blows down).

**`openings`**: `id`, `room`, `name`, `entity`, `type`.
- All types: `axis` (`x` for a horizontal wall, `y` for a vertical one), `from`, `to`, `offset` (the middle of the wall).
- `window` and `sliding`: also `sill` and `side` (`1` or `-1`, the way it slides).
- `door`: also `hinge_at` (`start` or `end`) and `side` (`1` opens down or right, `-1` up or left). An inner door without a sensor is drawn open.
- `gap`: an open passage, with no door.
- `cut: true` makes the opening cut a wall written by hand. With `walls: auto` this always happens.
- A `door` can also use `hinge`, `length` and `blocks` (rectangle that stops the light), as in 1.0. The leaf closes toward the top of the plan.

**`plan`**: one item per line, `//` starts a comment.

| Key | Line |
|---|---|
| `walls` | `auto`, or lines of `x0 y0 x1 y1` |
| `vents`, `thresholds`, `glass` | `x0 y0 x1 y1` |
| `windows` | `x0 y0 x1 y1 sill`, plus `sensor` when an opening draws the glass |
| `doors` | `x y length angle` (0 = right, 90 = down) |
| `inside` | rectangles of the indoor area; light outside them is dimmed |
| `furniture` | see below |

| Furniture | Line |
|---|---|
| `box` | `x0 y0 x1 y1 z0 z1 color [radius]` |
| `cylinder` | `x y r_bottom r_top z0 z1 color [sides]` |
| `bed` | `x0 y0 x1 y1 west\|south` (headboard side) |
| `chair` | `x y angle color [height]` |
| `armchair`, `office_chair`, `stool`, `cushion` | `x y angle` |
| `plant` | `x y z radius [color]` |

Colors: `wall`, `wood`, `beige`, `black`, `white`, `gray`, `linen`, `green`, `dark` or any `#rrggbb`.

## Development

`npm ci`, `npm test`, `npm run build`. The source comments are in Portuguese.

`npm run test:ha` builds the card and tests it inside a real Home Assistant, with the example apartment and made-up entities. It needs [uv](https://docs.astral.sh/uv/) and port 8123 free. Screenshots go to `test/ha/.shots`. Set `HA_CHANNEL=newest` to test on the latest Home Assistant, betas included.

Changes reach `main` through pull requests. To publish, raise the version in `package.json` (also in the build banner) and `src/card.js`, rebuild, merge, and run the *Release* workflow.

## Em português

Planta 3D da casa para o Home Assistant: luzes, presença, ar-condicionado, portas e janelas. O card e o editor aparecem em português quando o HA está em português. A instalação é pelo Marketplace (o antigo HACS): **Configurações → Marketplace → Adicionar por link**, com `rascalhia/living-floorplan-card`. Ao adicionar o card, você vê um apartamento de exemplo; toque em **Desenhar planta** no editor do card para desenhar a sua, no celular ou no computador. Os móveis ainda são editados no editor de código.

Sua planta fica só na configuração do seu painel. Não publique o seu YAML.

## License

[MIT](LICENSE). Includes [three.js](https://threejs.org), also MIT; see [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
