/**
 * Physics and drawing constants: the fixed numbers behind the simulation. Values people can change
 * while it runs live in settings.js instead.
 *
 * Distances are in grid cells and times in ticks (60 ticks a second at speed 1). Most values were found by
 * measuring recordings of the original, so change them one at a time and watch the result.
 */
import { settings } from './settings.js';

export const K = {
  // ---- Gravity and pressure ----
  /** Pull of dense gas at Gravity strength 1 */
  G: 0.19,
  /** Density below which gas has no pull, so flat gas stays calm */
  gth: 0.42,
  /** How gradually the pull switches on above gth */
  gw: 0.06,
  /** Smoothing passes for the gas that gravity sees; more gives larger clumps */
  gblur: 8,
  /** Strength of gas pressure */
  PV: 0.075,
  /** Gas pressure that thin gas still has */
  PL: 0.12,
  /** Smoothing passes for gas pressure */
  pblur: 3,
  /** Strength of heat pressure */
  PH: 0.06,
  /** Heat pressure gain */
  oPG: 20,
  /** Heat at which its pressure starts to level off */
  oHs: 1,
  /** Smoothing passes for heat pressure; more gives a wider push */
  hblur: 1,
  /** Share of its speed that gas keeps each tick */
  damp: 0.8,
  /** Top gas speed, in cells per tick */
  vmax: 0.9,
  /** Mean density below which "Thin gas keeps clumping" starts to help */
  thinRef: 0.32,
  /** Limit on how far it helps */
  thinMin: 0.03,

  // ---- Heat and spreading ----
  /** Gas spreading per slider unit */
  gdS: 0.0003,
  /** Heat dissipation per slider unit */
  oHS: 0.15,
  /** Cooling at Global cooling rate 1 */
  oCS: 0.00067,
  /** Temperature below which cooling eases off, so faint warmth lingers */
  coolT: 0.3,
  /** Extra cooling of very hot gas */
  rad: 0.002,
  /** Temperature where that extra cooling takes hold */
  radT: 4,
  /** How much faster empty space cools than gas (0 turns this off) */
  ins: 0,
  /** Share of its heat that moving gas carries along (0 turns this off) */
  hadv: 0,
  /** Extra mass that hot-gas swelling may add, as a share of the starting mass */
  swCap: 0.7,
  /** Temperature at which swelling reaches half strength */
  swT: 2,
  /** Density above which gas no longer swells */
  leakMax: 2,

  // ---- Eddies ----
  /** Number of overlapping whirl patterns */
  edModes: 9,
  /** Size of the largest whirls, in cells */
  edL0: 110,
  /** Size of the smallest whirls */
  edL1: 28,
  /** Stirring speed at Eddies 1 */
  edV: 0.18,
  /** How fast the whirls drift and change */
  edOm: 0.0025,
  /** Distance over which they fade out at closed edges */
  edEdge: 14,

  // ---- Center vortex ----
  /** Spin strength */
  ct: 0.13,
  /** Inward pull strength */
  cg: 0.0052,
  /** Sideways share of the pull */
  ctf: 1.5,
  /** Radius where the pull is strongest */
  crs: 10,
  /** Radius beyond which the pull and arms fade */
  cro: 22,
  /** Radius of the slow-turning core */
  crc: 8,
  /** Radius beyond which the spin fades */
  crT: 60,
  /** Strength of the spiral arms */
  sa: 0.8,
  /** Density at which the pull stops, so the disk grows outward */
  capD: 0.9,
  /** How tightly the arms are wound */
  pitch: 3,
  /** How fast the arm pattern turns */
  cps: 0.004,

  // ---- Star vortices ----
  /** Whirl strength */
  VGs: 0.45,
  /** Reach of each star's whirl */
  wR: 14,
  /** Softening close to the star */
  wr0: 2,

  // ---- Star birth ----
  /** Density needed to form stars */
  thr: 0.55,
  /** How often dense gas forms them */
  rate: 0.0011,
  /** How much more readily very dense knots ignite */
  boost: 10,
  /** Most heat allowed per unit of density */
  tform: 3,
  /** Most heat allowed outright */
  hmax: 20,
  /** Radius a new star gathers its gas from */
  starTakeR: 4,
  /** Radius a new star burns gas from */
  burnR: 6,
  /** Largest share of that gas it may burn */
  burnCap: 0.4,
  /** Gas burned per star */
  cSink: 3,
  /** The same while Hot gas swells is on */
  oSink: 8,

  // ---- Star life ----
  /** Typical lifetime, in ticks */
  lifeM: 3000,
  /** Heat given off */
  lum: 0.05,
  /** How steeply heat rises with a star's temperature */
  lpow: 4,
  /** Pull of dense gas on stars */
  sG: 0.015,
  /** Share of its speed a star keeps each tick */
  sDamp: 0.995,
  /** How strongly gas drags stars along */
  sDrag: 0.02,
  /** Top star speed */
  sVmax: 0.4,

  // ---- Novas ----
  /** Mass above which a nova gets no stronger */
  novaM: 4,
  /** Heat released */
  novaHeat: 13000,
  /** Outward push */
  novaPush: 0.25,
  /** Largest blast radius */
  novaRmax: 30,
  /** How long a flash shows, in ticks */
  flashLife: 90,

  // ---- Black holes ----
  /** Starting mass */
  bhM0: 20,
  /** Smallest radius */
  bhR0: 1.3,
  /** How radius grows with mass */
  bhRg: 0.12,
  /** Pull on gas */
  bhG: 0.2,
  /** Softening of the pull close in */
  bhSoft: 4,
  /** Sideways share of the pull, which makes gas spiral */
  bhSpin: 0.7,
  /** Reach of the pull */
  bhReach: 26,
  /** Share of the gas inside the edge swallowed each tick */
  bhEat: 0.25,
  /** Heat made per unit of gas swallowed */
  bhHeat: 0.5,
  /** Pull on stars */
  bhS: 0.25,
  /** Speed of rogue holes */
  rogueV: 0.22,
  /** Most holes that can form on their own */
  bhMax: 6,
  /** Ticks between chances to form */
  bhEvery: 30,
  /** Cells checked each time for the densest knot */
  bhTries: 200,
  /** Density needed */
  bhDense: 1.2,
  /** Scales the Collapse chance slider */
  bhSpScale: 0.4,
  /** Least distance to another hole */
  bhGap: 20,
  /** Share of all matter at which a hole starts dying */
  bhGlut: 0.9,
  /** Food, relative to the average density, below which a hole is hungry */
  bhStarve: 0.07,
  /** Ticks of hunger before it starts dying */
  bhStarveT: 960,
  /** Age before hunger counts */
  bhStarveGrace: 240,
  /** Speed at which a hole can no longer feed */
  bhVcrit: 0.6,
  /** Length of the dying sequence, in ticks */
  bhWarn: 180,
  /** Largest burst radius */
  bhBurstRmax: 45,
  /** How burst radius grows with mass */
  bhBurstGrow: 1.2,
  /** Burst heat per unit of mass */
  bhBurstHeat: 60,
  /** Burst push */
  bhBurstPush: 1.2,

  // ---- Pairs of black holes ----
  /** Distance at which holes attract each other */
  bmReach: 90,
  /** Strength of that attraction */
  bmG: 0.01,
  /** Softening close in */
  bmSoft: 10,
  /** Sideways share, which makes them orbit */
  bmSpin: 0.6,
  /** Share of its speed a hole keeps each tick */
  bmDrag: 0.99,
  /** Top speed */
  bmVmax: 0.5,
  /** Distance at which they start to shed speed */
  bmClose: 30,
  /** How strongly they shed it */
  bmCloseDrag: 0.06,
  /** Recoil of a merged hole */
  bmKick: 0.5,
  /** Ticks over which the recoil builds up */
  isKickT: 30,
  /** Strength of the ripple from a merger */
  bmWave: 0.05,
  /** How far a ripple travels */
  bmWaveR: 110,
  /** Ripple speed */
  bmWaveV: 1.2,
  /** Slowest closing speed once two holes touch */
  cv0: 0.12,
  /** Fastest closing speed */
  cvMax: 0.9,
  /** How quickly they speed up */
  cAcc: 0.035,
  /** Closeness, relative to their size, at which they become one */
  cEnd: 0.45,
  /** Longest a merger may take, in ticks */
  isMax: 90,
  /** How much a touching pair turns */
  swirl: 0.2,
  /** Least turn */
  swMin: 0.35,
  /** Sideways speed that gives a full turn */
  swV: 0.3,
  /** Share of the turn the merged hole keeps */
  swKeep: 0.6,
  /** How quickly that dies away */
  swDecay: 0.95,
  /** Wobble speed after a merger */
  wW: 0.2,
  /** Wobble length, in ticks */
  wTau: 32,
  /** Wobble size */
  wKick: 0.35,

  // ---- Black and white holes ----
  /** Distance at which they affect each other */
  bwReach: 80,
  /** Attraction from afar */
  bwG: 0.012,
  /** Push back up close */
  bwPush: 0.06,
  /** Share of its mass a survivor must keep to live on */
  bwKeep: 0.15,
  /** Mass scale for the size of the collision */
  csRef: 8,
  /** Length of the lead-in, in ticks */
  csT: 45,
  /** How quickly the pair closes in */
  csShrink: 0.95,
  /** Slowest turning speed */
  csW0: 0.06,
  /** Extra turning speed as they close */
  csW1: 0.8,
  /** Heat building up between them */
  csHeat: 6,

  // ---- White holes ----
  /** Lifetime, in ticks */
  whLife: 2400,
  /** Reach of the outflow */
  whReach: 16,
  /** Push on gas */
  whPush: 0.06,
  /** Push on stars */
  whS: 0.12,
  /** Heat per unit of gas poured out */
  whHeat: 25,

  // ---- Pulsars and magnetars ----
  /** Most of them at once */
  pulMax: 12,
  /** Top speed of the kick at birth */
  pulKick: 0.08,
  /** Share of its speed one keeps each tick */
  pulDrag: 0.998,
  /** Starting spin */
  pulW0: 0.045,
  /** How quickly the spin slows */
  pulSpin: 0.00025,
  /** Spin at which it fades out */
  pulWmin: 0.006,
  /** Pulsar lifetime, in ticks */
  pulLife: 4800,
  /** Beam length */
  pulL: 34,
  /** Beam heat */
  pulHeat: 0.3,
  /** Beam push */
  pulPush: 0.1,
  /** Magnetar lifetime, in ticks */
  magLife: 4200,
  /** Flare radius */
  magR: 8,
  /** Flare heat */
  magHeat: 400,
  /** How long before a flare its field lines start to tighten, in ticks */
  magWarn: 100,
  /** Reach of a black hole's pull on them */
  bpReach: 80,
  /** Strength of that pull */
  bpG: 0.005,
  /** Sideways nudge that makes them orbit */
  bpSpin: 1.5,
  /** Kilonova radius */
  knR: 12,
  /** Kilonova heat */
  knHeat: 2500,
  /** Reach of a white hole's effect on them */
  wpReach: 40,
  /** How hard it pushes them away */
  wpPush: 0.006,
  /** How quickly it spins them back up */
  wpSpin: 0.004,
  /** Fastest spin it can give */
  wpMaxW: 0.12,

  // ---- Planetary nebulae ----
  /** Lifetime, in ticks */
  pnLife: 360,
  /** Starting radius */
  pnR: 9,
  /** Heat released at the start */
  pnHeat: 0.08,
  /** Points tracked around each shell */
  pnS: 32,
  /** Push on gas at the shell */
  pnPush: 0.04,
  /** Share of the gas swept outward each tick */
  pnSweep: 0.05,
  /** Gas needed to form a star on the rim */
  pnKnot: 46,
  /** Share of the fresh gas that gathers into clumps */
  pnKnotF: 0.3,
  /** Distance at which holes affect a shell */
  pnReach: 40,
  /** How strongly a black hole stretches it */
  pnBendG: 0.03,
  /** How strongly a white hole flattens it */
  pnWhiteG: 0.03,
  /** How much a torn-off side brightens the hole that eats it */
  pnFeedF: 0.3,

  // ---- White dwarfs ----
  /** Most at once; the oldest turns back into gas */
  wdMax: 120,
  /** Share of the gas around it gathered each tick */
  wdAcc: 0.0015,
  /** Density needed to gather gas */
  wdAccD: 0.9,
  /** Gas gathered before it can explode */
  wdLimit: 3,
  /** Least ticks between white dwarf supernovae */
  wdGap: 1500,
  /** Supernova heat */
  wdHeat: 1500,
  /** Supernova radius */
  wdR: 22,
  /** Reach of a black hole's pull on them */
  wdReach: 30,
  /** Strength of that pull */
  wdG: 0.004,

  // ---- Newborn star jets ----
  /** Lifetime, in ticks */
  jetLife: 300,
  /** Longest reach */
  jetL: 18,
  /** How fast the heads advance */
  jetV: 0.25,
  /** Share of the gas swept up each tick */
  jetSweep: 0.06,
  /** Push along the beam */
  jetPush: 0.04,
  /** Heat along the beam */
  jetHeat: 0.004,
  /** Unheated length behind each head */
  jetCool: 4,
  /** Gas needed to form a star at the head */
  jetKnot: 6,
  /** Share of the swept gas that gathers there */
  jetKnotF: 0.5,

  // ---- Quasar jets ----
  /** Beam length */
  qL: 55,
  /** Beam heat */
  qHeat: 0.12,
  /** Beam push */
  qPush: 0.06,

  // ---- Big Bang ----
  /** Starting heat */
  bbT: 40,
  /** How far apart the first lumps are */
  bbSpread: 15,
  /** How fast space stretches */
  bbE: 0.0068,
  /** Tick when the stretching ends */
  bbHubT: 600,
  /** Extra cooling while it expands */
  bbCool: 0.012,
  /** Tick when that ends */
  bbCoolT: 900,
  /** Tick when pressure reaches full strength */
  bbP1: 900,
  /** Tick when gravity starts to fade in */
  bbG0: 200,
  /** Tick when it reaches full strength */
  bbG1: 1100,
  /** Tick when the web pattern starts to appear */
  bbI0: 150,
  /** Tick when it stops */
  bbI1: 900,
  /** How strongly it is worked in */
  bbIA: 0.0022,
  /** Tick when stars can first form */
  bbF0: 550,
  /** Tick when they form at the full rate */
  bbF1: 2400,
  /** Tick when the Big Bang rules end */
  bbEnd: 2400,

  // ---- Objects acting on each other ----
  /** Hole mass at which a push moves it half as much */
  pushHoleM: 15,
  /** Top speed a push can give, in cells per tick */
  pushVmax: 0.6,
  /** Half the width of a beam, for pushing objects */
  beamHalfWidth: 1.5,
  /** Push of a magnetar flare on objects */
  magPush: 0.15,
  /** Distance at which white holes push each other away */
  wwReach: 45,
  /** Strength of that push */
  wwPush: 0.06,
  /** Push of a white hole's outflow on white dwarfs */
  wdPush: 0.008,
  /** Distance at which neutron stars attract each other */
  nsReach: 70,
  /** Strength of that attraction */
  nsG: 0.07,
  /** Distance at which two neutron stars lock into a pair */
  nsLock: 10,
  /** How long they circle before merging, in ticks */
  nsTurns: 600,
  /** Mass of the black hole they may leave */
  nsHoleM: 12,
  /** Distance at which two white dwarfs pair up */
  wdLock: 4,
  /** How long they circle, in ticks */
  wdTurns: 480,
  /** Distance at which a white dwarf and a neutron star pair up */
  wnLock: 9,
  /** How long they circle, in ticks */
  wnTurns: 540,
  /** Heat of the gas torn off the dwarf */
  wnHeat: 1.2,
  /** Least ticks between new pairs with a white dwarf */
  wdPairGap: 1200,
  /** Turning speed of a pair at nsLock cells apart */
  pairSpin: 0.03,
  /** Heat building up between a pair */
  pairHeat: 3,
  /** Ticks between chances for stars to merge or a dwarf to capture one */
  meetEvery: 120,
  /** Distance at which two stars can merge */
  smLock: 1.6,
  /** Least combined mass of a pair that merges */
  smMass: 0.9,
  /** How long they circle, in ticks */
  smTurns: 300,
  /** Heat of the merger */
  smHeat: 250,
  /** Distance at which a white dwarf can capture a star */
  stealLock: 4,
  /** Most white dwarfs feeding at once */
  stealMax: 4,
  /** How long one feeds, in ticks */
  stealTurns: 1800,
  /** Distance it keeps from the star */
  stealOrbit: 3.5,
  /** How fast they turn */
  stealSpin: 0.03,
  /** Share of the star's gas taken each tick */
  stealRate: 0.0006,
  /** Ticks between outbursts */
  stealBurst: 360,
  /** Heat of an outburst */
  stealHeat: 300,
  /** Reach of an outburst's push */
  stealR: 8,
  /** Distance at which a hole breaks up a pair */
  pairBreak: 24,

  // ---- Paint tools ----
  /** Heat painted */
  heatTool: 8,
  /** Scales painted heat to the current heat units */
  oTool: 0.25,
  /** Gas painted */
  gasTool: 4,
  /** Share of gas removed by the brush */
  eraseGas: 0.12,
  /** Share of heat removed by the brush */
  eraseHeat: 0.15,

  // ---- Drawing ----
  /** How quickly gas brightens with density */
  gasShow: 1.3,
  /** Temperature shown halfway along the color ramp */
  heatShow: 0.8,
  /** Extra brightness of hot gas */
  hotShow: 2.5,
  /** Haze over hot areas */
  glow: 0.06,
  /** Length of the flow arrows */
  vecS: 30,
  /** Distance, relative to size, at which two holes start to blend */
  mbFar: 1.7,
  /** Distance at which they are fully blended */
  mbNear: 1.15,
  /** Largest resolution for drawing a blended pair */
  blobMax: 360,
  /** Converts heat to the temperature shown in the stats */
  tempScale: 4,
};

/**
 * Drifting waves: a second set of physics, tuned against a recording of the original at its default settings.
 * Gas glides with little friction, gravity is weak, and heat pushes over a wide area while empty space cools
 * quickly. So the heat trapped behind a ribbon of gas drives it forward into the cold, where it sweeps up more
 * gas and lights more stars.
 */
const WAVE_PHYSICS = {
  G: 0.02918,
  gth: 0.1139,
  gw: 0.8194,
  gblur: 2,
  PV: 0.005,
  PL: 0.2193,
  PH: 0.23406,
  oPG: 1,
  oHs: 3.3333,
  hblur: 9,
  damp: 0.985,
  vmax: 0.95,
  coolT: 1e-5,
  rad: 0.012,
  radT: 25,
  oCS: 4.34e-5,
  oHS: 0.611,
  gdS: 0.0009475,
  lum: 0.056583,
  lpow: 2.484,
  tform: 0.17883,
  rate: 0.02,
  // Must stay above GAS_MEAN, or a freshly reset field would light up all by itself.
  thr: 0.43,
  ins: 8,
  hadv: 0.1036,
  lifeM: 2062.5,
  gasShow: 1.3,
  novaHeat: 500,
  heatShow: 0.6,
  hotShow: 0.35,
};

/** The usual values of everything WAVE_PHYSICS replaces. */
const USUAL_PHYSICS = Object.fromEntries(Object.keys(WAVE_PHYSICS).map((k) => [k, K[k]]));

let wavesOn = false;

/** Swap the constants over when the Drifting waves setting has changed. */
export function choosePhysics() {
  if (settings.waves === wavesOn) {
    return;
  }
  wavesOn = settings.waves;
  Object.assign(K, wavesOn ? WAVE_PHYSICS : USUAL_PHYSICS);
}
