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

  /* tour: 0 to 7, the hunting ground that brings the weapon. Chests and the market only hold cards from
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
    { id: 'thunder', tour: 3, name: 'Thunderhoof .470', rarity: 'legendary', kind: 'rifle', dmg: 350, vel: 600, cycle: .32, reload: 2.2, mag: 2, ammo: 20, noise: 170, pen: 2, spread: .1, zero: 60, marks: [], zoom: 1.5, act: 'hinge', load: [32.4, 7, 655, 12, 4.8], text: 'A double rifle for things that charge. Two barrels, two answers.' },
    /* Sunfire Savanna: what the old safari hunters carried */
    { id: 'bushveld', tour: 4, name: 'Bushveld .303', rarity: 'common', kind: 'rifle', dmg: 196, vel: 740, cycle: 1, reload: 2.6, mag: 5, ammo: 25, noise: 140, pen: 1.4, spread: .05, zero: 80, marks: [], zoom: 1.8, act: 'bolt', clip: 1, load: [11.3, 2.7, 745, 7.7, 3.9], text: 'Open sights, worn stock, honest steel. It has walked more miles than you have.' },
    { id: 'sundrum', tour: 4, name: 'Sundrum Bow', rarity: 'rare', kind: 'bow', dmg: 240, vel: 116, draw: .8, reload: .42, ammo: 32, noise: 6, pen: 1, spread: .07, zero: 30, marks: [48, 65], zoom: 1.55, shaft: 'arrow', text: 'Bound in gold cord and lion hide. The herd hears the string only when it is over.' },
    { id: 'thornveld', tour: 4, name: 'Thornveld Crossbow', rarity: 'rare', kind: 'crossbow', dmg: 240, vel: 136, reload: 2, ammo: 18, noise: 12, pen: 1.1, spread: .04, zero: 38, marks: [60, 80], zoom: 3, scope: 1, shaft: 'bolt', text: 'Made for lying still in tall grass until something walks past.' },
    { id: 'longgrass', tour: 4, name: 'Long Grass .375', rarity: 'epic', kind: 'rifle', dmg: 292, vel: 790, cycle: 1.02, reload: 2.5, mag: 4, ammo: 22, noise: 150, pen: 2, spread: .024, zero: 100, marks: [180], zoom: 4, scope: 1, act: 'bolt', load: [19.4, 4.9, 780, 9.5, 4.2], text: 'The one rifle for everything on the plain, from gazelle to buffalo.' },
    { id: 'sunking', tour: 4, name: 'Sunking .416', rarity: 'legendary', kind: 'rifle', dmg: 470, vel: 740, cycle: 1, reload: 2.4, mag: 4, ammo: 20, noise: 160, pen: 2.7, spread: .018, zero: 90, marks: [170], zoom: 5, scope: 1, act: 'bolt', load: [26, 6.3, 735, 10.6, 4.5], text: 'Made for one king, used against another. Elephants turn round for it.' },
    /* Tigerfall: quick guns for thick cover, and quiet ones */
    { id: 'monsoon', tour: 5, name: 'Monsoon .358', rarity: 'common', kind: 'rifle', dmg: 262, vel: 660, cycle: .5, reload: 2.7, mag: 5, ammo: 25, noise: 138, pen: 1.7, spread: .09, zero: 60, marks: [], zoom: 1.6, act: 'lever', load: [13, 2.8, 690, 9.1, 3.3], text: 'A short lever-action that swings fast between the trees and never minds the rain.' },
    { id: 'lotus', tour: 5, name: 'Lotus Repeater', rarity: 'rare', kind: 'crossbow', dmg: 185, vel: 112, reload: .74, ammo: 36, noise: 9, pen: .9, spread: .12, zero: 28, marks: [45], zoom: 1.6, shaft: 'bolt', text: 'One pull of the lever, one bolt. Ten bolts away before anything knows where you are.' },
    { id: 'kingfisher', tour: 5, name: 'Kingfisher 12-Gauge', rarity: 'rare', kind: 'shotgun', dmg: 58, pellets: 9, vel: 380, cycle: .7, reload: 2.5, mag: 5, ammo: 25, noise: 128, pen: .7, spread: 2, zero: 40, marks: [], zoom: 1.25, act: 'pump', load: [36, 1.8, 400, 18.5, 3.4], text: 'For the moment the bamboo opens and there are stripes in it.' },
    { id: 'jadebow', tour: 5, name: 'Jade Serpent', rarity: 'epic', kind: 'bow', dmg: 350, vel: 150, draw: .6, reload: .36, ammo: 32, noise: 3, pen: 1.4, spread: .035, zero: 38, marks: [58, 82], zoom: 1.85, shaft: 'carbon', text: 'Carved for the temple guard. It makes less noise than a falling leaf.' },
    { id: 'tigereye', tour: 5, name: 'Tiger Eye .300', rarity: 'legendary', kind: 'rifle', dmg: 402, vel: 930, cycle: .98, reload: 2.3, mag: 4, ammo: 22, noise: 126, pen: 2.4, spread: .009, zero: 110, marks: [210], zoom: 6, scope: 1, act: 'bolt', clip: 1, load: [11.7, 4.5, 930, 7.8, 3.8], text: 'Striped walnut and glass that drinks the last light. It sees them first.' },
    /* Mammoth Steppe: for hide as thick as a door */
    { id: 'bonebreaker', tour: 6, name: 'Bonebreaker .50', rarity: 'common', kind: 'rifle', dmg: 430, vel: 540, cycle: .5, reload: 2, mag: 1, ammo: 24, noise: 152, pen: 2.5, spread: .08, zero: 60, marks: [], zoom: 2, act: 'hinge', load: [29, 6.5, 520, 12.7, 4.6], text: 'A single barrel you could drop a thumb into. One shot is usually the end of it.' },
    { id: 'tuskbow', tour: 6, name: 'Mammoth Tusk Bow', rarity: 'rare', kind: 'bow', dmg: 400, vel: 132, draw: .92, reload: .45, ammo: 30, noise: 5, pen: 1.9, spread: .045, zero: 36, marks: [56, 76], zoom: 1.7, shaft: 'arrow', text: 'Two curves of old ivory. The first hunters took the giants with less.' },
    { id: 'whiteout', tour: 6, name: 'Whiteout .300', rarity: 'rare', kind: 'rifle', dmg: 378, vel: 900, cycle: 1.02, reload: 2.5, mag: 4, ammo: 22, noise: 140, pen: 2.3, spread: .02, zero: 110, marks: [200], zoom: 4.6, scope: 1, act: 'bolt', clip: 1, load: [11.7, 4.6, 905, 7.8, 3.7], text: 'Painted for snow. When the blizzard drops, you are already in place.' },
    { id: 'glacier', tour: 6, name: 'Glacier .338', rarity: 'epic', kind: 'rifle', dmg: 486, vel: 880, cycle: 1.05, reload: 2.4, mag: 4, ammo: 20, noise: 148, pen: 3, spread: .009, zero: 120, marks: [220], zoom: 7, scope: 1, act: 'bolt', clip: 1, load: [16.2, 5.6, 880, 8.6, 5], text: 'Heavy, cold and exact. It reaches from one end of the ice to the other.' },
    { id: 'frostcall', tour: 6, name: 'Frostcall', rarity: 'legendary', kind: 'crossbow', dmg: 610, vel: 205, reload: 1.5, ammo: 20, noise: 5, pen: 3.2, spread: .012, zero: 65, marks: [95, 125], zoom: 4.8, scope: 1, shaft: 'storm', text: 'Strung with something that never thaws. The bolt is there before the cold is.' },
    /* Emberfall Caldera: nothing smaller will do */
    { id: 'ashfall', tour: 7, name: 'Ashfall .375', rarity: 'common', kind: 'rifle', dmg: 520, vel: 790, cycle: 1, reload: 2.5, mag: 4, ammo: 24, noise: 150, pen: 2.8, spread: .03, zero: 100, marks: [180], zoom: 3, scope: 1, act: 'bolt', load: [19.4, 4.9, 790, 9.5, 4.3], text: 'Burnt stock, blued steel. Everyone who comes back from the crater carries one.' },
    { id: 'scorcher', tour: 7, name: 'Scorcher 10-Gauge', rarity: 'rare', kind: 'shotgun', dmg: 124, pellets: 9, vel: 390, cycle: .3, reload: 2, mag: 2, ammo: 24, noise: 150, pen: 1.3, spread: 1.9, zero: 40, marks: [], zoom: 1.25, act: 'hinge', load: [56, 2.7, 385, 19.7, 4.8], text: 'Two barrels for a raptor in the air. Keep two more shells in your teeth.' },
    { id: 'obsidian', tour: 7, name: 'Obsidian Recurve', rarity: 'epic', kind: 'bow', dmg: 720, vel: 176, draw: .68, reload: .38, ammo: 30, noise: 4, pen: 3, spread: .03, zero: 44, marks: [68, 92], zoom: 2, shaft: 'nightbolt', text: 'Black glass on the limbs, a hot edge on the arrow. It cuts where lead stops.' },
    { id: 'stampede', tour: 7, name: 'Stampede .577', rarity: 'epic', kind: 'rifle', dmg: 900, vel: 630, cycle: .32, reload: 2.1, mag: 2, ammo: 22, noise: 180, pen: 4, spread: .07, zero: 60, marks: [], zoom: 2, act: 'hinge', load: [48.6, 10.4, 630, 14.9, 6.2], text: 'When three horns and nine tons come at you, this is the other half of the talk.' },
    { id: 'lastword', tour: 7, name: 'Last Word .700', rarity: 'legendary', kind: 'rifle', dmg: 1350, vel: 640, cycle: .34, reload: 2.2, mag: 2, ammo: 20, noise: 192, pen: 5, spread: .03, zero: 70, marks: [], zoom: 2.4, act: 'hinge', load: [64.8, 14, 615, 17.8, 8.4], text: 'There is nothing larger. There has never been a need for a second opinion.' }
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
    { id: 'snowfox', name: 'Arctic fox', tour: 3, role: 'critter', pts: 230, hp: 34, walk: 1.3, run: 10.5, sight: 36, hear: 1.4, prowl: 1 },
    /* stalk: comes for a hunter from this far away, from behind if it can. pack: the others join an attack. mock: its first
       charge is a bluff. mob: what to call several of them */
    { id: 'wildebeest', name: 'Wildebeest', tour: 4, role: 'main', pts: 1050, hp: 620, walk: 1.2, run: 12.5, sight: 54, hear: .9, brave: .12, hit: 26, near: 7 },
    { id: 'zebra', name: 'Plains zebra', tour: 4, role: 'main', pts: 1200, hp: 560, walk: 1.2, run: 14, sight: 60, hear: 1.05, brave: .08, hit: 24, near: 6 },
    { id: 'gazelle', name: 'Gazelle', tour: 4, role: 'critter', pts: 420, hp: 110, walk: 1.1, run: 15, sight: 60, hear: 1.1, zig: 1 },
    { id: 'warthog', name: 'Warthog', tour: 4, role: 'critter', pts: 470, hp: 200, walk: 1, run: 11, sight: 32, hear: 1, brave: .4, hit: 16, near: 7 },
    { id: 'guinea', name: 'Guinea fowl', tour: 4, role: 'critter', pts: 280, hp: 14, walk: .8, run: 11, sight: 24, hear: 1, bird: 1 },
    { id: 'hyena', name: 'Spotted hyena', mob: 'A hyena pack', tour: 4, role: 'rare', pts: 2000, hp: 300, walk: 1.4, run: 12.5, sight: 52, hear: 1.5, brave: .85, hit: 16, near: 28, prowl: 1, stalk: 62, pack: 1, note: 'Comes in fours and follows you from behind' },
    { id: 'lioness', name: 'Lioness', mob: 'A pride of lions', tour: 4, role: 'rare', pts: 3100, hp: 520, walk: 1.2, run: 14, sight: 50, hear: 1.3, brave: .85, hit: 32, near: 26, prowl: 1, stalk: 72, pack: 1, note: 'Creeps up while you look away' },
    { id: 'lion', name: 'Lion', tour: 4, role: 'rare', pts: 4200, hp: 780, walk: 1.15, run: 13.2, sight: 48, hear: 1.2, brave: 1, hit: 40, near: 28, prowl: 1, stalk: 60, pack: 1, note: 'Creeps up while you look away' },
    { id: 'elephant', name: 'African elephant', mob: 'Elephants', tour: 4, role: 'rare', pts: 6800, hp: 2600, walk: 1.1, run: 9.6, sight: 36, hear: 1.2, brave: .75, hit: 58, near: 20, mock: 1, note: 'Its first charge is a warning. The second is not' },
    { id: 'kingmane', name: 'Kingmane', tour: 4, role: 'legend', pts: 12500, hp: 1500, walk: 1.25, run: 14.6, sight: 54, hear: 1.3, brave: 1, hit: 52, near: 32, prowl: 1, stalk: 90, note: 'Follows you from far away' },
    { id: 'oldtusk', name: 'Grandfather Tusk', tour: 4, role: 'legend', pts: 18000, hp: 4800, walk: 1.05, run: 9.8, sight: 38, hear: 1.3, brave: 1, hit: 70, near: 26, mock: 1, note: 'Warns you once' },
    { id: 'sambar', name: 'Sambar stag', tour: 5, role: 'main', pts: 1650, hp: 860, walk: 1.1, run: 12, sight: 40, hear: 1.25, brave: .1, hit: 28, near: 7 },
    { id: 'buffalo', name: 'Water buffalo', tour: 5, role: 'main', pts: 2000, hp: 1250, walk: .95, run: 10, sight: 32, hear: 1, brave: .45, hit: 36, near: 9, wade: .9, note: 'Turns on whoever wounds it' },
    { id: 'muntjac', name: 'Muntjac', tour: 5, role: 'critter', pts: 620, hp: 110, walk: 1, run: 11.5, sight: 34, hear: 1.3, zig: 1 },
    { id: 'peacock', name: 'Peacock', tour: 5, role: 'critter', pts: 700, hp: 24, walk: .7, run: 10, sight: 26, hear: 1.1, bird: 1 },
    { id: 'monitor', name: 'Dragon lizard', mob: 'Dragon lizards', tour: 5, role: 'rare', pts: 2900, hp: 480, walk: .7, run: 7.2, sight: 26, hear: .8, brave: .9, hit: 20, near: 13, prowl: 1, venom: 7, note: 'Its bite is poisonous' },
    { id: 'croc', name: 'Temple crocodile', tour: 5, role: 'rare', pts: 4700, hp: 1000, walk: .5, run: 6.4, sight: 24, hear: .9, brave: 1, hit: 50, near: 10, water: 1, note: 'Waits in the ponds' },
    { id: 'panther', name: 'Black panther', tour: 5, role: 'rare', pts: 5400, hp: 520, walk: 1.3, run: 14.2, sight: 46, hear: 1.5, brave: .9, hit: 36, near: 22, prowl: 1, stalk: 80, note: 'Hard to see, silent, and right behind you' },
    { id: 'tiger', name: 'Tiger', tour: 5, role: 'rare', pts: 7200, hp: 1000, walk: 1.25, run: 14, sight: 48, hear: 1.4, brave: 1, hit: 46, near: 26, prowl: 1, stalk: 95, note: 'Stops when you look at it, comes closer when you do not' },
    { id: 'moonfang', name: 'Moonfang', tour: 5, role: 'legend', pts: 21000, hp: 2100, walk: 1.3, run: 15, sight: 54, hear: 1.5, brave: 1, hit: 58, near: 30, prowl: 1, stalk: 110, note: 'Stops when you look at it, comes closer when you do not' },
    { id: 'bison', name: 'Steppe bison', tour: 6, role: 'main', pts: 2100, hp: 1900, walk: 1, run: 11, sight: 42, hear: 1, brave: .35, hit: 38, near: 10 },
    { id: 'giantelk', name: 'Giant elk', tour: 6, role: 'main', pts: 2400, hp: 1450, walk: 1.2, run: 12.6, sight: 54, hear: 1.1, brave: .2, hit: 36, near: 9 },
    { id: 'saiga', name: 'Saiga', tour: 6, role: 'critter', pts: 720, hp: 160, walk: 1.1, run: 15.5, sight: 56, hear: 1, zig: 1 },
    { id: 'grouse', name: 'Steppe grouse', tour: 6, role: 'critter', pts: 680, hp: 24, walk: .7, run: 12, sight: 22, hear: 1, bird: 1 },
    { id: 'direwolf', name: 'Dire wolf', mob: 'A dire wolf pack', tour: 6, role: 'rare', pts: 3600, hp: 560, walk: 1.5, run: 12.8, sight: 54, hear: 1.5, brave: .9, hit: 24, near: 30, prowl: 1, stalk: 70, pack: 1, note: 'Comes in fours and follows you from behind' },
    { id: 'woollyrhino', name: 'Woolly rhino', tour: 6, role: 'rare', pts: 7600, hp: 3000, walk: 1, run: 11.2, sight: 22, hear: 1.3, brave: .95, hit: 60, near: 17, note: 'Hardly sees, but hears you well' },
    { id: 'sabertooth', name: 'Sabertooth', mob: 'Sabertooths', tour: 6, role: 'rare', pts: 8800, hp: 1350, walk: 1.2, run: 13.4, sight: 48, hear: 1.3, brave: 1, hit: 54, near: 26, prowl: 1, stalk: 85, pack: 1, note: 'Two of them, and one is behind you' },
    { id: 'mammoth', name: 'Woolly mammoth', mob: 'Mammoths', tour: 6, role: 'rare', pts: 11000, hp: 4600, walk: 1.05, run: 9.4, sight: 36, hear: 1.2, brave: .7, hit: 66, near: 20, mock: 1, note: 'Its first charge is a warning. The second is not' },
    { id: 'frosttusk', name: 'Frosttusk', tour: 6, role: 'legend', pts: 28000, hp: 7600, walk: 1.1, run: 10, sight: 42, hear: 1.3, brave: 1, hit: 76, near: 30, mock: 1, note: 'Warns you once' },
    { id: 'parasaur', name: 'Parasaur', tour: 7, role: 'main', pts: 4200, hp: 2500, walk: 1.2, run: 12, sight: 52, hear: 1.3, brave: .12, hit: 40, near: 9 },
    { id: 'compy', name: 'Compy', tour: 7, role: 'critter', pts: 1100, hp: 60, walk: 1.1, run: 9.5, sight: 26, hear: 1.2, zig: 1 },
    { id: 'ptero', name: 'Pterosaur', tour: 7, role: 'critter', pts: 1900, hp: 260, walk: .6, run: 13, sight: 34, hear: 1, bird: 1 },
    { id: 'triceratops', name: 'Triceratops', mob: 'Triceratops', tour: 7, role: 'rare', pts: 13000, hp: 7000, walk: 1, run: 10.4, sight: 30, hear: 1, brave: .8, hit: 68, near: 18, note: 'Keep away from the front' },
    { id: 'raptor', name: 'Raptor', mob: 'A raptor pack', tour: 7, role: 'rare', pts: 6500, hp: 1250, walk: 1.5, run: 14.5, sight: 56, hear: 1.5, brave: .95, hit: 34, near: 30, prowl: 1, stalk: 85, pack: 1, note: 'Comes in fours, from both sides' },
    { id: 'rex', name: 'The Last King', tour: 7, role: 'legend', pts: 50000, hp: 12000, walk: 1.6, run: 11.4, sight: 60, hear: 1.3, brave: 1, hit: 82, near: 42, prowl: 1, stalk: 100, roar: 1, note: 'The ground tells you when it walks' }
  ];
  HM.K = Object.fromEntries(HM.KINDS.map((k, i) => { k.i = i; k.brave = k.brave || 0; return [k.id, k]; }));
  /* what a rare encounter is called: 'A hyena pack', 'Tiger' */
  HM.herd = k => { const r = HM.TOURS[k.tour].rare.find(x => [].concat(x[0]).includes(k.id)); return r && r[2] > 1 && k.mob || k.name; };
  /* 'a bull elk', 'an elephant', 'Kingmane' */
  HM.one = k => k.role === 'legend' ? k.name : (/^[aeiou]/i.test(k.name) ? 'an ' : 'a ') + k.name.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase());

  /* groups: [kinds, how many animals, group size, extra per added hunter]; rare: [kind or list of kinds, chance, group size];
     marks: the score for each medal; gold: what a point is worth */
  HM.TOURS = [
    { id: 'forest', n: 1, name: 'Whisperwood', place: 'Autumn pine forest', main: 'White-tailed deer', time: 300, marks: { bronze: 1000, silver: 2500, gold: 4500, master: 7000 }, gold: .024,
      groups: [[['doe', 'doe', 'buck'], 10, 3, 4], [['rabbit'], 6, 1, 2], [['pheasant'], 4, 2, 1], [['fox'], 2, 1, 1]], rare: [['bear', .6, 1], ['ghost', .14, 1]], arms: 'Wooden bows', accent: '#e08a2e', story: 'Mist, gold leaves and wary deer. Learn how your arrow falls.' },
    { id: 'canyon', n: 2, name: 'Redrock Canyon', place: 'High desert mesas', main: 'Pronghorn', time: 300, marks: { bronze: 1600, silver: 4000, gold: 7000, master: 11000 }, gold: .024,
      groups: [[['pronghorn'], 10, 4, 4], [['jack'], 6, 1, 2], [['quail'], 5, 3, 2], [['coyote'], 2, 1, 1]], rare: [['ram', .6, 1], ['cougar', .15, 1]], arms: 'Crossbows, compounds, a .22', accent: '#d6602f', story: 'Open ground and the sharpest eyes in the west. Stay low and use the rocks.' },
    { id: 'swamp', n: 3, name: 'Blackwater Bayou', place: 'Cypress swamp at dusk', main: 'Wild boar', time: 330, marks: { bronze: 3000, silver: 7000, gold: 12000, master: 19000 }, gold: .022,
      groups: [[['boar'], 9, 3, 4], [['coon'], 4, 1, 1], [['duck'], 6, 3, 2], [['marsh'], 3, 1, 1]], rare: [['gator', .65, 1], ['ironhide', .15, 1]], arms: 'Shotgun, lever-actions, scoped crossbows', accent: '#8fa04a', story: 'Boar charge when hurt. Something heavy moves under the lilies.' },
    { id: 'peak', n: 4, name: 'Frostpeak', place: 'Snow ridge under the aurora', main: 'Bull elk', time: 360, marks: { bronze: 8000, silver: 20000, gold: 40000, master: 70000 }, gold: .014,
      groups: [[['elk'], 9, 3, 4], [['hare'], 5, 1, 2], [['ptarmigan'], 4, 2, 1], [['snowfox'], 2, 1, 1]], rare: [['wolf', .6, 3], ['kodiak', .15, 1]], arms: 'Long-range rifles', accent: '#6fb7d8', story: 'Long shots across open snow. The wolves hunt in threes.' },
    { id: 'savanna', n: 5, name: 'Sunfire Savanna', place: 'Golden plains in the dry season', main: 'Wildebeest and zebra', time: 360, marks: { bronze: 12000, silver: 27000, gold: 50000, master: 80000 }, gold: .0095,
      groups: [[['wildebeest'], 10, 5, 4], [['zebra'], 5, 3, 2], [['gazelle'], 6, 3, 2], [['warthog'], 3, 1, 1], [['guinea'], 4, 2, 1]], rare: [['hyena', .6, 4], [['lioness', 'lioness', 'lion'], .5, 3], ['elephant', .5, 2], ['kingmane', .13, 1], ['oldtusk', .07, 1]], arms: 'Safari rifles, a bow, a crossbow', accent: '#e0a33a', story: 'Every trail leads to the water. The dry river gets you close, and you are not the only one who knows it.' },
    { id: 'jungle', n: 6, name: 'Tigerfall', place: 'Drowned temple in the rain', main: 'Sambar and water buffalo', time: 360, marks: { bronze: 15000, silver: 34000, gold: 62000, master: 100000 }, gold: .0085,
      groups: [[['sambar'], 7, 2, 3], [['buffalo'], 6, 3, 2], [['muntjac'], 5, 1, 2], [['peacock'], 4, 2, 1]], rare: [['tiger', .65, 1], ['panther', .5, 1], ['croc', .55, 1], ['monitor', .5, 2], ['moonfang', .13, 1]], arms: 'Jungle guns and silent bows', accent: '#5fae62', story: 'Rain hides your steps. It hides theirs too. When the birds stop, look behind you.' },
    { id: 'steppe', n: 7, name: 'Mammoth Steppe', place: 'Ice-age plain below a glacier', main: 'Steppe bison and giant elk', time: 390, marks: { bronze: 30000, silver: 68000, gold: 124000, master: 200000 }, gold: .0056,
      groups: [[['bison'], 8, 4, 3], [['giantelk'], 5, 2, 2], [['saiga'], 7, 3, 2], [['grouse'], 4, 2, 1]], rare: [['mammoth', .5, 2], ['direwolf', .55, 4], ['sabertooth', .45, 2], ['woollyrhino', .4, 1], ['frosttusk', .13, 1]], arms: 'Big-bore rifles and tusk bows', accent: '#8fc3e0', story: 'The herds still walk here, and so does what eats them. Blizzards come without a word.' },
    { id: 'caldera', n: 8, name: 'Emberfall Caldera', place: 'Lost valley inside a volcano', main: 'Parasaurs', time: 420, marks: { bronze: 36000, silver: 80000, gold: 148000, master: 240000 }, gold: .006,
      groups: [[['parasaur'], 9, 3, 4], [['compy'], 7, 3, 2], [['ptero'], 4, 2, 1]], rare: [['raptor', .6, 4], ['triceratops', .55, 2], ['rex', .18, 1]], arms: 'The largest guns ever made', accent: '#f0642a', story: 'Time stopped here. Lava burns, the ground shakes, and the last king is still on his throne.' }
  ];
  /* this many hunts with a Master score open the next tour */
  HM.MASTERS = 10;
  /* bonus: gold for the medal in the first tour. Later tours pay more */
  HM.MEDALS = [{ id: 'master', name: 'Master', bonus: 120 }, { id: 'gold', name: 'Gold', bonus: 60 }, { id: 'silver', name: 'Silver', bonus: 30 }, { id: 'bronze', name: 'Bronze', bonus: 12 }];
  HM.PLAYER_COLORS = ['#ff6a1a', '#c6f432', '#35d0ff', '#ff5fa8'];
  HM.MAX_PARTY = 4;
})(typeof window !== 'undefined' ? window : globalThis);
