# Starbirth

A browser sandbox of stochastic self-propagating star formation. Play it at
**https://makalaster.github.io/starbirth/**

Gravity pulls a nebula of gas into a web. Stars ignite in the densest gas, and
the hot ones heat their surroundings. When massive stars die they go nova and
blow bubbles in the gas; the compressed gas on each bubble's rim forms new stars,
which blow more bubbles. Cold gas shows blue and turns violet, magenta and orange
as it heats.

## Controls

- **Play:** paint heat, gas or stars onto the field; start a new nebula,
  starfield or galactic bar; set the simulation speed; toggle mass conservation,
  red-giant culling and edge wrapping.
- **Gas:** gravity strength and frequency, vortex gravity (swirl), gas
  pressure, gas and heat dissipation, global cooling.
- **Stars:** star temperature, lifespan, nova energy, max star count, and the
  mix of star classes (O, B, A, F, G, K, M) among new stars. Masses within a
  class follow a realistic lognormal initial mass function.
- **Look:** stats, star glow, vortex vectors, quad tree and contour overlays;
  gas opacity; color pickers and palettes.
- **Save:** copy your settings as text and paste them back later.

Keyboard: Space pauses, 1/2/3 pick the heat, gas or star tool.

## How it works

Everything runs in one HTML file with no dependencies. Gas and heat live on a
200x200 grid. Each tick, gravity (the gradient of smoothed density), gas
pressure and heat pressure update a damped velocity field; gas and heat are then
moved with a mass-conserving finite-volume (donor-cell) advection step, diffused
and cooled. Dense gas cools faster than thin gas, so bubbles stay hot while the
filaments around them stay blue.

## Credits

Inspired by *Gaslight*, one of the 2008 Spore prototypes by Maxis. This is an
independent reimplementation written from scratch, tuned by eye against a
recording of the original; it contains no code, art or other material from
Electronic Arts or Maxis, and isn't affiliated with or endorsed by them.

## License

MIT. See [LICENSE](LICENSE).
