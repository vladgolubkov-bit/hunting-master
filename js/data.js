/* Hunting Master: everything you may want to tune. Weapons, chests, tours, animals, prices. */
(function (root) {
  'use strict';
  const HM = root.HM;

  /* need: cards to unlock, then for each next level. gold: price of each upgrade. Both climb every time */
  HM.RARITY = {
    common: { name: 'Common', color: '#b7bfae', rank: 0, need: [8, 12, 24, 45, 80], gold: [0, 100, 250, 600, 1400], value: 14, sell: 5 },
    rare: { name: 'Rare', color: '#4fa9ea', rank: 1, need: [6, 9, 18, 32, 55], gold: [0, 200, 500, 1200, 2800], value: 60, sell: 22 },
    epic: { name: 'Epic', color: '#b372f2', rank: 2, need: [4, 6, 11, 19, 32], gold: [0, 400, 1000, 2400, 5600], value: 300, sell: 110 },
    legendary: { name: 'Legendary', color: '#ffb629', rank: 3, need: [2, 4, 7, 11, 17], gold: [0, 900, 2200, 5000, 11000], value: 1400, sell: 500 }
  };
  HM.MAX_LEVEL = 5;
  HM.START_GOLD = 150;

  /* tour: 0 to 3, the hunting ground that brings the weapon. Chests and the market only hold cards from
     tours the hunter has opened. dmg per shot, vel in m/s, draw or cycle and reload in seconds,
     noise in meters, pen in meters, spread in degrees, zero = distance where the shot meets the
     crosshair, marks = distances that get a drop mark in the sights. One is only drawn where it sits clear of
     the crosshair and of the next mark, so on a small screen a flat-shooting weapon shows few or none */
  /* act: how a gun is worked: by bolt, lever or pump, or hinged open. clip: its rounds sit in a box.
     load: what it really fires, as [bullet g, powder g, speed m/s, bore mm, gun kg]. Its bang and its kick come from this */
  HM.WEAPONS = [
    /* Whisperwood: wooden bows */
    { id: 'longbow', tour: 0, name: 'Ashwood Longbow', rarity: 'common', kind: 'bow', dmg: 46, vel: 42, draw: 1.1, reload: .55, ammo: 20, noise: 10, pen: .36, spread: .32, zero: 12, marks: [], zoom: 1.12, shaft: 'arrow', text: 'Your first bow. Quiet, slow, and the arrow drops hard past 20 meters.' },
    { id: 'shortbow', tour: 0, name: 'Bramble Shortbow', rarity: 'common', kind: 'bow', dmg: 37, vel: 45, draw: .58, reload: .4, ammo: 24, noise: 9, pen: .3, spread: .5, zero: 12, marks: [], zoom: 1.1, shaft: 'arrow', text: 'Draws in half the time. Made for rabbits and birds.' },
    { id: 'recurve', tour: 0, name: 'Hickory Recurve', rarity: 'common', kind: 'bow', dmg: 54, vel: 51, draw: .98, reload: .5, ammo: 20, noise: 10, pen: .42, spread: .24, zero: 14, marks: [], zoom: 1.15, shaft: 'arrow', text: 'Curved tips push the arrow faster and flatter than a longbow.' },
    { id: 'flatbow', tour: 0, name: 'Juniper Flatbow', rarity: 'rare', kind: 'bow', dmg: 58, vel: 57, draw: .72, reload: .42, ammo: 22, noise: 7, pen: .44, spread: .2, zero: 16, marks: [28], zoom: 1.18, shaft: 'arrow', text: 'Wide, light limbs. Quick to draw and easy on the ear.' },
    { id: 'composite', tour: 0, name: 'Horn Composite Bow', rarity: 'rare', kind: 'bow', dmg: 66, vel: 61, draw: .92, reload: .48, ammo: 20, noise: 9, pen: .5, spread: .18, zero: 18, marks: [30], zoom: 1.2, shaft: 'arrow', text: 'Horn, sinew and wood. The first bow that reaches 40 meters with ease.' },
    { id: 'kestrel', tour: 0, name: 'Kestrel Horsebow', rarity: 'epic', kind: 'bow', dmg: 69, vel: 73, draw: .48, reload: .3, ammo: 26, noise: 7, pen: .52, spread: .15, zero: 20, marks: [34], zoom: 1.2, shaft: 'arrow', text: 'Built to shoot from the saddle. Two arrows away before the first one lands.' },
    { id: 'warbow', tour: 0, name: 'Hollowhorn Warbow', rarity: 'epic', kind: 'bow', dmg: 94, vel: 66, draw: 1.22, reload: .55, ammo: 18, noise: 10, pen: .68, spread: .13, zero: 20, marks: [32], zoom: 1.25, shaft: 'arrow', text: 'Takes your whole back to draw. Bears notice when it lands.' },
    { id: 'whisper', tour: 0, name: 'Old Whisper', rarity: 'legendary', kind: 'bow', dmg: 106, vel: 81, draw: .8, reload: .42, ammo: 22, noise: 3, pen: .78, spread: .07, zero: 24, marks: [40, 55], zoom: 1.35, shaft: 'arrow', text: 'White ash, two hundred years old. Nothing in the woods has ever heard it.' },
    /* Redrock Canyon: crossbows, pulleys and the first small rifle */
    { id: 'crossbow', tour: 1, name: 'Homestead Crossbow', rarity: 'common', kind: 'crossbow', dmg: 72, vel: 66, reload: 2.4, ammo: 16, noise: 17, pen: .48, spread: .22, zero: 18, marks: [], zoom: 1.3, shaft: 'bolt', text: 'Stays drawn while you wait. Slow to load again.' },
    { id: 'compound', tour: 1, name: 'Ridgeline Compound', rarity: 'rare', kind: 'bow', dmg: 80, vel: 77, draw: .86, reload: .45, ammo: 20, noise: 7, pen: .58, spread: .1, zero: 22, marks: [35, 50], zoom: 1.45, shaft: 'carbon', text: 'Cams hold the weight for you, so your aim stays steady.' },
    { id: 'varmint', tour: 1, name: 'Varmint .22 Rifle', rarity: 'rare', kind: 'rifle', dmg: 50, vel: 330, cycle: .7, reload: 2.2, mag: 5, ammo: 30, noise: 58, pen: .5, spread: .05, zero: 60, marks: [120], zoom: 3.2, scope: 1, act: 'bolt', clip: 1, load: [2.6, .13, 335, 5.7, 2.9], text: 'Light and accurate. Small animals drop, big ones need the brain.' },
    { id: 'viper', tour: 1, name: 'Viper Carbon Compound', rarity: 'epic', kind: 'bow', dmg: 106, vel: 95, draw: .74, reload: .4, ammo: 20, noise: 5, pen: .72, spread: .05, zero: 28, marks: [40, 55, 70], zoom: 1.75, shaft: 'carbon', text: 'Almost silent, and flat enough that a kill at 70 meters is on the table.' },
    { id: 'stormbow', tour: 1, name: 'Stormstring', rarity: 'legendary', kind: 'bow', dmg: 148, vel: 118, draw: .7, reload: .38, ammo: 22, noise: 4, pen: 1, spread: .03, zero: 35, marks: [55, 80], zoom: 1.8, shaft: 'storm', text: 'Old stories say the string was cut from lightning. The arrow barely falls.' },
    /* Blackwater Bayou: heavy, close and fast */
    { id: 'single', tour: 2, name: 'Cypress Single .44', rarity: 'common', kind: 'rifle', dmg: 108, vel: 470, cycle: .5, reload: 1.9, mag: 1, ammo: 22, noise: 118, pen: .85, spread: .15, zero: 50, marks: [], zoom: 1.45, act: 'hinge', load: [15.6, 1.5, 490, 10.9, 3], text: 'One round at a time. Make it count, then make some room.' },
    { id: 'timber', tour: 2, name: 'Timberline Crossbow', rarity: 'rare', kind: 'crossbow', dmg: 118, vel: 94, reload: 2.3, ammo: 16, noise: 15, pen: .68, spread: .07, zero: 26, marks: [40, 55], zoom: 2.2, scope: 1, shaft: 'bolt', text: 'A scoped crossbow for patient hunters.' },
    { id: 'fowler', tour: 2, name: 'Fowler 20-Gauge', rarity: 'rare', kind: 'shotgun', dmg: 18, pellets: 9, vel: 320, cycle: .75, reload: 2.5, mag: 4, ammo: 24, noise: 115, pen: .34, spread: 2.3, zero: 40, marks: [], zoom: 1.25, act: 'pump', load: [29, 1.3, 370, 15.6, 3], text: 'Nine pellets a shot. Wrecks a charging boar and takes birds on the wing.' },
    { id: 'nightfall', tour: 2, name: 'Nightfall Crossbow', rarity: 'epic', kind: 'crossbow', dmg: 156, vel: 124, reload: 2, ammo: 16, noise: 11, pen: .82, spread: .04, zero: 35, marks: [55, 75], zoom: 3.2, scope: 1, shaft: 'nightbolt', text: 'Folded limbs, dark finish, and a bolt that goes straight through.' },
    { id: 'drover', tour: 2, name: 'Drover .30-30', rarity: 'epic', kind: 'rifle', dmg: 124, vel: 560, cycle: .5, reload: 2.8, mag: 6, ammo: 24, noise: 122, pen: .95, spread: .12, zero: 70, marks: [], zoom: 1.6, act: 'lever', load: [10, 2.3, 690, 7.8, 3.2], text: 'Lever-action. Six fast shots with open sights.' },
    { id: 'queen', tour: 2, name: 'Bayou Queen .45-70', rarity: 'legendary', kind: 'rifle', dmg: 212, vel: 540, cycle: .56, reload: 2.5, mag: 5, ammo: 20, noise: 128, pen: 1.5, spread: .07, zero: 60, marks: [], zoom: 1.75, act: 'lever', load: [21, 3.5, 600, 11.6, 3.5], text: 'Gold on the frame, thunder in the barrel. The gators remember her.' },
    /* Frostpeak: long rifles */
    { id: 'trapline', tour: 3, name: 'Trapline .243', rarity: 'common', kind: 'rifle', dmg: 136, vel: 790, cycle: 1.2, reload: 2.8, mag: 3, ammo: 20, noise: 135, pen: 1, spread: .05, zero: 90, marks: [160], zoom: 2.8, scope: 1, act: 'bolt', load: [6.5, 2.7, 890, 6.2, 3.5], text: 'A plain bolt-action with old glass. It has fed three winters.' },
    { id: 'ridgerunner', tour: 3, name: 'Ridgerunner .25-06', rarity: 'rare', kind: 'rifle', dmg: 156, vel: 850, cycle: 1.1, reload: 2.6, mag: 4, ammo: 20, noise: 138, pen: 1.1, spread: .035, zero: 100, marks: [180], zoom: 3.8, scope: 1, act: 'bolt', clip: 1, load: [7.6, 3.3, 900, 6.5, 3.6], text: 'Light enough to carry over the pass, flat enough to shoot across it.' },
    { id: 'backcountry', tour: 3, name: 'Backcountry .270', rarity: 'epic', kind: 'rifle', dmg: 188, vel: 780, cycle: 1.02, reload: 2.5, mag: 4, ammo: 20, noise: 142, pen: 1.25, spread: .022, zero: 100, marks: [180], zoom: 4.8, scope: 1, act: 'bolt', clip: 1, load: [8.4, 3.6, 930, 7, 3.7], text: 'A bolt-action that shoots flat across a whole valley.' },
    { id: 'longwatch', tour: 3, name: 'Longwatch .308', rarity: 'legendary', kind: 'rifle', dmg: 262, vel: 860, cycle: 1.15, reload: 2.4, mag: 5, ammo: 20, noise: 110, pen: 1.5, spread: .01, zero: 100, marks: [200], zoom: 7.5, scope: 1, act: 'bolt', clip: 1, load: [11.7, 3, 800, 7.8, 3.6], text: 'Seven-power glass and a heavy barrel. If you can see it, you can reach it.' },
    { id: 'thunder', tour: 3, name: 'Thunderhoof .470', rarity: 'legendary', kind: 'rifle', dmg: 350, vel: 600, cycle: .32, reload: 2.2, mag: 2, ammo: 20, noise: 170, pen: 2, spread: .1, zero: 60, marks: [], zoom: 1.5, act: 'hinge', load: [32.4, 7, 655, 12, 4.8], text: 'A double rifle for things that charge. Two barrels, two answers.' }
  ];
  HM.W = Object.fromEntries(HM.WEAPONS.map((w, i) => { w.i = i; w.model = w.id; return [w.id, w]; }));

  /* every card in a chest rolls on these odds by itself. No rarity is promised */
  HM.CHESTS = [
    { id: 'pack', name: 'Forager crate', price: 120, cards: 6, stacks: 3, odds: { common: .9, rare: .094, epic: .006, legendary: 0 } },
    { id: 'trapper', name: 'Trapper chest', price: 400, cards: 14, stacks: 4, odds: { common: .745, rare: .22, epic: .032, legendary: .003 } },
    { id: 'ranger', name: 'Ranger strongbox', price: 1200, cards: 26, stacks: 5, odds: { common: .58, rare: .335, epic: .075, legendary: .01 } },
    { id: 'warden', name: 'Warden vault', price: 3200, cards: 40, stacks: 6, odds: { common: .42, rare: .4, epic: .15, legendary: .03 } },
    { id: 'master', name: 'Master reliquary', price: 8000, cards: 60, stacks: 7, odds: { common: .3, rare: .4, epic: .23, legendary: .07 } }
  ];

  /* the daily market: one card of each rarity, dearer per card than any chest */
  HM.MARKET = [{ rarity: 'common', n: 4, price: 140, stock: 5 }, { rarity: 'rare', n: 2, price: 320, stock: 4 }, { rarity: 'epic', n: 1, price: 750, stock: 3 }];

  /* ---------- animals ----------
     pts: base score, hp, walk and run in m/s, sight in meters, hear is a multiplier,
     brave: chance to charge instead of running, hit: damage to a hunter */
  HM.KINDS = [
    { id: 'doe', name: 'White-tailed doe', tour: 0, role: 'main', pts: 170, hp: 92, walk: 1.05, run: 10.5, sight: 44, hear: 1.05 },
    { id: 'buck', name: 'White-tailed buck', tour: 0, role: 'main', pts: 240, hp: 122, walk: 1.05, run: 11, sight: 46, hear: 1.05 },
    { id: 'bear', name: 'Black bear', tour: 0, role: 'rare', pts: 900, hp: 330, walk: 1.1, run: 9.2, sight: 32, hear: 1, brave: .6, hit: 30, near: 13, prowl: 1 },
    { id: 'ghost', name: 'Ghost stag', tour: 0, role: 'legend', pts: 2200, hp: 300, walk: 1.2, run: 13, sight: 60, hear: 1.3 },
    { id: 'rabbit', name: 'Cottontail', tour: 0, role: 'critter', pts: 60, hp: 14, walk: .8, run: 8.5, sight: 22, hear: 1, zig: 1 },
    { id: 'pheasant', name: 'Pheasant', tour: 0, role: 'critter', pts: 95, hp: 14, walk: .7, run: 11, sight: 20, hear: 1, bird: 1 },
    { id: 'fox', name: 'Red fox', tour: 0, role: 'critter', pts: 140, hp: 36, walk: 1.3, run: 10, sight: 36, hear: 1.3, prowl: 1 },
    { id: 'pronghorn', name: 'Pronghorn', tour: 1, role: 'main', pts: 330, hp: 104, walk: 1.2, run: 15, sight: 68, hear: .8 },
    { id: 'ram', name: 'Bighorn ram', tour: 1, role: 'rare', pts: 1100, hp: 185, walk: 1, run: 9.5, sight: 54, hear: .9, brave: .2, hit: 24, near: 6, climb: 1 },
    { id: 'cougar', name: 'Sunfang cougar', tour: 1, role: 'legend', pts: 2900, hp: 250, walk: 1.2, run: 13, sight: 46, hear: 1.3, brave: .6, hit: 32, near: 20, prowl: 1 },
    { id: 'jack', name: 'Jackrabbit', tour: 1, role: 'critter', pts: 90, hp: 16, walk: .9, run: 11, sight: 30, hear: 1.2, zig: 1 },
    { id: 'quail', name: 'Desert quail', tour: 1, role: 'critter', pts: 110, hp: 10, walk: .8, run: 11, sight: 18, hear: 1, bird: 1 },
    { id: 'coyote', name: 'Coyote', tour: 1, role: 'critter', pts: 190, hp: 50, walk: 1.4, run: 11.5, sight: 42, hear: 1.3, prowl: 1 },
    { id: 'boar', name: 'Wild boar', tour: 2, role: 'main', pts: 420, hp: 200, walk: 1, run: 9, sight: 25, hear: 1.15, brave: .35, hit: 22, near: 7 },
    { id: 'gator', name: 'Alligator', tour: 2, role: 'rare', pts: 1500, hp: 330, walk: .5, run: 5.2, sight: 20, hear: .8, brave: 1, hit: 38, near: 8, water: 1 },
    { id: 'ironhide', name: 'Old Ironhide', tour: 2, role: 'legend', pts: 4000, hp: 620, walk: 1, run: 9.6, sight: 32, hear: 1.1, brave: 1, hit: 42, near: 24, prowl: 1 },
    { id: 'coon', name: 'Raccoon', tour: 2, role: 'critter', pts: 130, hp: 26, walk: .8, run: 6, sight: 20, hear: 1.1 },
    { id: 'duck', name: 'Mallard', tour: 2, role: 'critter', pts: 140, hp: 14, walk: .45, run: 13, sight: 24, hear: 1.1, bird: 1, float: 1 },
    { id: 'marsh', name: 'Swamp rabbit', tour: 2, role: 'critter', pts: 110, hp: 15, walk: .8, run: 9, sight: 22, hear: 1, zig: 1 },
    { id: 'elk', name: 'Bull elk', tour: 3, role: 'main', pts: 600, hp: 290, walk: 1.2, run: 11.5, sight: 50, hear: 1, brave: .15, hit: 28, near: 8 },
    { id: 'wolf', name: 'Timber wolf', tour: 3, role: 'rare', pts: 1500, hp: 175, walk: 1.5, run: 12, sight: 52, hear: 1.4, brave: .85, hit: 17, near: 30, prowl: 1 },
    { id: 'kodiak', name: 'Frostback kodiak', tour: 3, role: 'legend', pts: 6000, hp: 820, walk: 1.2, run: 10.5, sight: 40, hear: 1, brave: 1, hit: 50, near: 26, prowl: 1 },
    { id: 'hare', name: 'Snowshoe hare', tour: 3, role: 'critter', pts: 130, hp: 16, walk: .9, run: 11, sight: 26, hear: 1.1, zig: 1 },
    { id: 'ptarmigan', name: 'Ptarmigan', tour: 3, role: 'critter', pts: 170, hp: 12, walk: .7, run: 12, sight: 20, hear: 1, bird: 1 },
    { id: 'snowfox', name: 'Arctic fox', tour: 3, role: 'critter', pts: 230, hp: 34, walk: 1.3, run: 10.5, sight: 36, hear: 1.4, prowl: 1 }
  ];
  HM.K = Object.fromEntries(HM.KINDS.map((k, i) => { k.i = i; k.brave = k.brave || 0; return [k.id, k]; }));

  /* groups: [kinds, how many animals, group size, extra per added hunter]; rare: [kind, chance, group size];
     marks: the score for each medal; gold: what a point is worth */
  HM.TOURS = [
    { id: 'forest', n: 1, name: 'Whisperwood', place: 'Autumn pine forest', main: 'White-tailed deer', time: 300, marks: { bronze: 1000, silver: 2500, gold: 4500, master: 7000 }, gold: .024,
      groups: [[['doe', 'doe', 'buck'], 10, 3, 4], [['rabbit'], 6, 1, 2], [['pheasant'], 4, 2, 1], [['fox'], 2, 1, 1]], rare: [['bear', .6, 1], ['ghost', .14, 1]], arms: 'Wooden bows', accent: '#e08a2e', story: 'Mist, gold leaves and wary deer. Learn how your arrow falls.' },
    { id: 'canyon', n: 2, name: 'Redrock Canyon', place: 'High desert mesas', main: 'Pronghorn', time: 300, marks: { bronze: 1600, silver: 4000, gold: 7000, master: 11000 }, gold: .024,
      groups: [[['pronghorn'], 10, 4, 4], [['jack'], 6, 1, 2], [['quail'], 5, 3, 2], [['coyote'], 2, 1, 1]], rare: [['ram', .6, 1], ['cougar', .15, 1]], arms: 'Crossbows, compounds, a .22', accent: '#d6602f', story: 'Open ground and the sharpest eyes in the west. Stay low and use the rocks.' },
    { id: 'swamp', n: 3, name: 'Blackwater Bayou', place: 'Cypress swamp at dusk', main: 'Wild boar', time: 330, marks: { bronze: 3000, silver: 7000, gold: 12000, master: 19000 }, gold: .022,
      groups: [[['boar'], 9, 3, 4], [['coon'], 4, 1, 1], [['duck'], 6, 3, 2], [['marsh'], 3, 1, 1]], rare: [['gator', .65, 1], ['ironhide', .15, 1]], arms: 'Shotgun, lever-actions, scoped crossbows', accent: '#8fa04a', story: 'Boar charge when hurt. Something heavy moves under the lilies.' },
    { id: 'peak', n: 4, name: 'Frostpeak', place: 'Snow ridge under the aurora', main: 'Bull elk', time: 360, marks: { bronze: 8000, silver: 20000, gold: 40000, master: 70000 }, gold: .014,
      groups: [[['elk'], 9, 3, 4], [['hare'], 5, 1, 2], [['ptarmigan'], 4, 2, 1], [['snowfox'], 2, 1, 1]], rare: [['wolf', .6, 3], ['kodiak', .15, 1]], arms: 'Long-range rifles', accent: '#6fb7d8', story: 'Long shots across open snow. The wolves hunt in threes.' }
  ];
  /* this many hunts with a Master score open the next tour */
  HM.MASTERS = 10;
  /* bonus: gold for the medal in the first tour. Later tours pay more */
  HM.MEDALS = [{ id: 'master', name: 'Master', bonus: 120 }, { id: 'gold', name: 'Gold', bonus: 60 }, { id: 'silver', name: 'Silver', bonus: 30 }, { id: 'bronze', name: 'Bronze', bonus: 12 }];
  HM.PLAYER_COLORS = ['#ff6a1a', '#c6f432', '#35d0ff', '#ff5fa8'];
  HM.MAX_PARTY = 4;
})(typeof window !== 'undefined' ? window : globalThis);
