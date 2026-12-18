# Starbirth

A browser sandbox of stochastic self-propagating star formation. Play it at
**https://makalaster.github.io/starbirth/**

Gravity pulls a nebula of gas into a web. Stars ignite in the densest gas, and
the hot ones heat their surroundings. When massive stars die they go nova and
blow bubbles in the gas; the compressed gas on each bubble's rim forms new stars,
which blow more bubbles. Cold gas shows blue and turns violet, magenta and orange
as it heats.

## Controls

- **Play:** paint heat (carves a hot cavity), a line of gas, or a line of
  stars; start a new nebula, starfield or galactic bar; set the simulation
  speed; toggle mass conservation, red-giant culling and edge wrapping.
  **Reset** clears the field to flat gas: nothing happens until you seed it,
  and a stroke of gas sets off expanding waves of star formation.
- **Gas:** gravity strength and frequency, vortex gravity (0 to 10). Its
  center is the middle of the field by default: it spins and gathers the gas
  into a growing four-armed spiral galaxy, even from flat gas. It can instead
  whirl gas around each star, winding bubbles and outflows into curls, or both.
  gas pressure, gas and heat dissipation, global cooling.
- **Stars:** star temperature, lifespan, nova energy (0 to 10: above about
  0.5 the field floods with hot gas, and near 10 it blows itself out), max
  star count, and the
  mix of star classes (O, B, A, F, G, K, M) among new stars. Masses within a
  class follow a realistic lognormal initial mass function.
- **Look:** stats, star glow, vortex vectors, quad tree and contour overlays;
  gas opacity; color pickers and palettes.
- **Save:** copy your settings as text and paste them back later; restore
  the last settings you loaded (remembered between visits), or reset
  everything to the original defaults.

Keyboard: Space pauses, 1/2/3 pick the heat, gas or star tool.

## How it works

Everything runs in one HTML file with no dependencies. Gas and heat live on a
200x200 grid. Each tick, gravity (the gradient of smoothed density), gas
pressure and heat pressure update a damped velocity field; gas and heat are then
moved with a mass-conserving finite-volume (donor-cell) advection step, diffused
and cooled. Dense gas cools faster than thin gas, so bubbles stay hot while the
filaments around them stay blue. The center vortex pulls gas inward and spins it, fading where gas has already
piled up so the disk grows outward, and a slowly turning four-armed spiral
density wave draws gas into arms. Swirls are moved with a cubic back-trace, so
they have no preferred grid direction. Gravity only acts where gas is denser
than the background, so flat gas stays calm until something gathers it. Stars don't form in hot
gas, and gas in very hot regions churns and mixes.

## Credits

Inspired by *Gaslight*, one of the 2008 Spore prototypes by Maxis. This is an
independent reimplementation written from scratch, tuned by eye against
recordings of the original; it contains no code, art or other material from
Electronic Arts or Maxis, and isn't affiliated with or endorsed by them.

## License

MIT. See [LICENSE](LICENSE).
