# Starbirth

A browser sandbox of stochastic self-propagating star formation. Play it at
**https://makalaster.github.io/starbirth/**

Found a problem or have an idea? [Report an issue](https://github.com/Makalaster/makalaster.github.io/issues/new/choose).

If you enjoy it, you can [support Starbirth on Ko-fi](https://ko-fi.com/makalaster).

Gravity pulls a nebula of gas into a web. Stars ignite in the densest gas, and
the hot ones heat their surroundings. When massive stars die they go nova and
blow bubbles in the gas; the compressed gas on each bubble's rim forms new stars,
which blow more bubbles. Cold gas shows blue and turns violet, magenta and orange
as it heats.

## Controls

- **Play:** Add or Remove (X switches) with the paint tools: paint heat (carves a hot cavity), a line of gas, or a line of
  stars, or tap to drop black holes that pull in gas and stars, swallow them
  and grow; start a new nebula, starfield, galactic bar or Big Bang (a lumpy
  fireball that expands and cools while a web of filaments fades in, with stars
  kindling along them); set
  the simulation
  speed; toggle mass conservation, red-giant culling and edge wrapping.
  **Reset** clears the field to flat gas: nothing happens until you seed it,
  and a stroke of gas sets off expanding waves of star formation.
- **Gas:** gravity strength; a center vortex that spins and gathers
  the gas into a growing spiral galaxy, even from flat gas, with 1 to 8 arms (4 by
  default); vortex pressure (−150 to 150, as in the original) sets the
  center vortex's spin and strength: positive spins clockwise, negative the same
  strength counterclockwise, and 0 turns it off; star vortices that whirl gas around each star, winding bubbles and
  outflows into curls (the two can be combined); gas pressure, eddies (slow whirls
  that stir gas and heat into swirls), gas spreading,
  heat dissipation, global cooling.
  **Drifting waves** (off by default) changes the physics so gas glides with little
  friction and heat trapped behind long ribbons pushes them across the field,
  sweeping up gas and lighting new stars as they go.
- **Stars:** gas per star (how much gas each new star takes from around it and gives back when it dies), star temperature, lifespan, nova energy (0 to 1: the default is 0.05, and near the top novas blast most of the field clear), max
  star count, and the
  mix of star classes (O, B, A, F, G, K, M) among new stars. Masses within a
  class follow a realistic lognormal initial mass function.
- **Black holes** (Objects tab): turn on spontaneous black holes, where the
  densest knots of gas sometimes collapse into one, set how likely that is,
  and set how long holes
  live. A dying hole flickers and shrinks, then bursts, throwing all its mass
  back out as a hot shell that slams into the gas around it.
- **Look:** stats (tap the panel's header to fold it down to the star count), star glow, vortex vectors, quad tree and contour overlays;
  gas opacity; color pickers and palettes; and which controls the full-screen
  bar shows.
- **Save:** copy your settings as text and paste them back later; restore
  the last settings you loaded (remembered between visits), or reset
  everything to the original defaults.

Full screen: the button on the field's corner or the F key; Esc exits. In full
screen the field takes your screen's shape, continuing the gas outward, and a
floating bar gives you swipeable pages of controls (Paint, New field, Settings,
View) that you can customize in the Look tab. The bar folds down into a small
pill (folded by default on phones).

Keyboard: Space pauses, 1/2/3/4 pick the heat, gas, star or black hole tool,
F toggles full screen.

## How it works

It is plain JavaScript modules with no dependencies and no build step. Gas and
heat live on a 200x200 grid. Each tick, gravity (the gradient of smoothed density), gas
pressure and heat pressure update a damped velocity field; gas and heat are then
moved with a mass-conserving finite-volume (donor-cell) advection step and
diffused. Heat rides the eddies and spreads at the heat dissipation rate, so
each new star clears a growing hole and each nova sends a front rolling through
the gas, as in the original. Stars have their own motion: gravity pulls them
toward dense gas and they swing through the filaments. The center vortex pulls
gas inward and spins it, fading where gas has already piled up so the disk grows
outward, and a slowly turning spiral density wave draws gas into arms. Swirls are
moved with a cubic back-trace, so they have no preferred grid direction. Gravity
only acts where gas is denser than the background, so flat gas stays calm until
something gathers it. Stars don't form in hot gas. The star mix and lifetimes,
heat levels and star motion were measured from the original running live.

### Exotic objects

- **Pulsars**: some massive stars leave a spinning neutron star when they go nova. Its two sweeping beams heat the gas and blow a wind bubble, then it spins down and fades. Off by default.
- **White holes**: a dying black hole may turn into a white hole instead of bursting. Nothing can enter it; it pushes gas and stars away and pours its mass back out until it is empty.
- **Rogue black holes**: a small share of black holes are born moving and drift across the field, eating a trail.
- **Black and white holes**: a black hole near a white hole is drawn in but shoved back by the outflow, so it hovers and feeds; once heavy enough it pushes through, and both vanish in a huge burst.
- **Mergers**: black holes pull on each other and spiral together. When two merge, a gravitational-wave ripple rolls out through the gas, and a hard recoil can fling the merged hole off as a rogue.

### Gas transport

Heat spreads at the Heat dissipation rate, sending fronts out through the gas, as in the 2008 prototype, and is carried along by the eddies. Hot gas cools fastest and faint warmth lingers, so the field neither runs away nor goes cold. With Conserve mass off, two toggles on the Play tab let the total gas mass breathe up and down as it does in the original: **Hot gas swells** (expanding hot gas gains mass) and **Stars burn gas** (each new star burns gas from around it for good). Each has a rate slider beneath it. As burning uses up the gas, what is left gets too thin to clump and star formation fades out; turn on **Thin gas keeps clumping** in the Gas tab to keep stars forming in thin gas.

### Settings between visits

Settings save automatically in your browser's local storage and come back next time you open Starbirth on the same device. Your settings are never sent anywhere. Turn off **Remember my settings in this browser** or use **Forget saved settings** in the Save tab to clear them.

### Visit counting

The public site at makalaster.github.io counts visits with [GoatCounter](https://www.goatcounter.com), an open source service, to show where people find Starbirth and what they enjoy. It uses no cookies.

- **Counted:** that the page was opened, and the site or link that brought the visitor (a link can carry a label, such as `?ref=reddit`); browser, system, language, screen width and rough location, such as country; and whether the visitor went full screen, turned on Drifting waves, placed a black hole, stayed a minute or tapped the Ko-fi link.
- **Never sent:** settings, colors, or anything made on the field.
- **Internet addresses:** GoatCounter sees them, as any site does. It says it keeps them in memory for up to 8 hours to avoid counting someone twice, and never stores them. See its [privacy details](https://www.goatcounter.com/help/privacy).
- **To opt out:** untick **Count my visits** in the Save tab. That browser then stops loading or sending anything to GoatCounter. Ad blockers stop it too, and Starbirth works the same either way.

Copies of this project, local servers and pages opened with `?debug` never count anything. The code is in [`js/analytics.js`](js/analytics.js); to count visits to your own copy, change the two addresses at the top.

Two other companies see an ordinary web request when the page loads: GitHub, which hosts it, and Google, which supplies the fonts. The Ko-fi link is a plain link, so Ko-fi only sees people who follow it.

### Randomize

**Randomize settings** in the Save tab rolls new physics, star mix and exotic objects within ranges that stay interesting, then starts a new nebula. Tick **Include colors** to roll a palette too, and use **Undo** to go back. It's also available on the full-screen bar.

### More objects

Each has its own toggle, in the Objects tab unless noted; tap the arrow beside it for details and options:

- **Planetary nebulae and white dwarfs:** medium stars blow off an expanding shell that sweeps gas into a dense rim, where new stars can form, and leave a tiny white dwarf. Black holes bend nearby shells toward them, tear off and eat the side that comes close, and swallow white dwarfs; white holes flatten the side of a shell facing them. Each has its own toggle.
- **White dwarf supernovae:** a white dwarf drifting through dense gas slowly gathers it until it blows up.
- **Jets from newborn stars** (Stars tab): some new stars fire twin jets that plough outward, sweeping gas into clumps at their tips that can collapse into new stars, so a jet can leave a short chain of stars behind it.
- **Quasar jets:** a black hole feeding hard fires twin beams across the field.
- **Magnetars:** some pulsars are born as magnetars that throw sudden flares.
- **Black holes devour pulsars:** a pulsar spirals into a black hole and is torn apart in a kilonova.
- **White holes revive pulsars:** a white hole pushes pulsars away and spins them back up.

### Objects acting on each other

Each of these has its own toggle in the Objects tab, inside the object it belongs to, unless noted:

- **Blasts and beams push objects:** explosions, beams, jets and ripples move stars, nebulae, white dwarfs and holes as well as gas. Light things move the most.
- **White holes push each other away**, and squeeze the gas between them.
- **Pulsars and magnetars merge:** two that meet may spiral together into a kilonova, sometimes leaving a black hole. Sliders set both chances; pairs that don't merge fly past each other.
- **White dwarfs merge** into a single supernova.
- **Pulsars tear white dwarfs apart:** a dwarf that strays close is shredded into a hot spiral, and the pulsar spins back up.
- **Close stars merge** (Stars tab): two that nearly touch sometimes spiral into one heavier, hotter, bluer star.
- **White dwarfs steal gas:** a dwarf captures a passing star and feeds on it. The star shrinks and reddens, and the dwarf flares each time the stolen gas ignites.
- **Nebula shells press together:** they flatten where they meet, and most of their new stars form along the seam.

A black or white hole nearby breaks up a pair before it merges.

Black holes also start dying early if they go hungry (little gas within reach, or moving too fast to feed), and with **Click a black hole to collapse it** on, a click sets one off. White hole pour speed is adjustable. Planetary nebulae, white dwarf supernovae, jets and magnetars each have a chance slider too.

In full screen the screen stays awake (turn off **Keep screen on in full screen** in the Look tab).

## Development

The code is in `js/`:

| Where | What |
|---|---|
| `main.js`, `app.js` | Entry point and animation loop |
| `analytics.js` | Visit counting, on the public site only |
| `settings.js`, `config.js` | Live settings and saved-settings upgrades; tables of controls, colors and star classes |
| `constants.js` | Every physics constant, with what it does |
| `grid.js`, `world.js` | The gas and heat fields; everything else on the field, and mass totals |
| `physics/` | One file per part of the simulation. `step.js` shows a whole tick in order |
| `render/` | Drawing |
| `ui/` | The panel, full-screen bar, paint tools, stats and saving |

`physics/` never touches the page, so it can be tested without a browser.

Browsers only load modules from a web server, so opening `index.html` as a file won't
work. With [Node.js](https://nodejs.org) installed:

```sh
npm install     # once
npm start       # serve it locally and open it
npm run check   # formatting, lint and tests
npm run format  # fix formatting
npm run stamp   # after changing the version, or adding, moving or removing a module
```

The version number lives in `js/version.js` and `package.json`; `CHANGELOG.md` lists what each
version changed. `npm run stamp` puts the version in the address of every file the page loads, so
browsers never mix a new version with files saved from an old one.

Add `?debug` to the address to get `window.starbirth` in the browser console, for stepping
the simulation, placing objects and changing constants while it runs.

## Credits

Inspired by *Gaslight*, one of the 2008 Spore prototypes by Maxis. This is an
independent reimplementation written from scratch, tuned by eye against
recordings of the original; it contains no code, art or other material from
Electronic Arts or Maxis, and isn't affiliated with or endorsed by them.

## License

MIT. See [LICENSE](LICENSE).
