# Hunting Master

A 3D first-person hunting game that runs in the browser, on a computer or a phone. Earn gold by placing clean shots, open chests for weapon cards, and work up from a longbow to the largest rifles ever made across eight hunting grounds, from an autumn forest to a valley inside a volcano. Up to four hunters can share a hunt.

There is nothing to install or build. It is plain JavaScript and WebGL2 with no libraries.

## Try it on your computer

Open `index.html` in a browser. Profiles are saved in that browser.

## Put it online with GitHub Pages

1. Push these files to a repository. On a free GitHub plan the repository has to be public.
2. Open the repository's **Settings**, then **Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Choose your branch and the `/ (root)` folder, then **Save**.

After a minute or two the game is at `https://YOUR-NAME.github.io/hunting-master/`. Anyone can now play alone. To play together and to keep profiles across devices, add Firebase.

## Turn on co-op and online profiles with Firebase

This uses Firebase's free Spark plan.

1. In the [Firebase console](https://console.firebase.google.com), create a project.
2. On the project overview page, click the **Web** icon, give the app a nickname and click **Register app**. It shows a block of configuration values. You can find them again under **Project settings**, in the **Your apps** card.
3. Go to **Databases & Storage > Realtime Database** and click **Create database**. Pick a location and **Locked mode**.
4. Open the database's **Rules** tab, replace everything with the contents of `database.rules.json`, and click **Publish**.
5. Go to **Security > Authentication**, open **Sign-in method**, and enable **Anonymous**. Players never see this. It only lets the game talk to your database.
6. Copy the values from step 2 into `firebase-config.js`. For `databaseURL`, copy the address shown at the top of the Realtime Database page.
7. Push the change.

If something is missing, the game's **Party** screen says what to fix.

The values in `firebase-config.js` identify your project and are meant to be public. The rules in `database.rules.json` decide what players may do.

**Free limits.** The Spark plan allows 100 players connected at once and 10 GB of downloads a month. In testing, a five-minute hunt with four hunters used roughly 15 to 35 MB, which leaves room for about 300 full parties a month. Smaller parties use much less.

## Playing together

Open **Party** and copy the invite link. Anyone who opens it lands in your party after they type a username. The leader picks the hunt, and friends can drop in while it is running. More hunters bring more animals.

The first hunter in a party wears orange, the second lime, the third blue and the fourth pink. Each has a face and clothes of their own.

One hunter's browser runs the animals for everybody. If that hunter leaves, another takes over and the hunt goes on.

## Usernames have no password

A username opens its profile, on any device. Anyone who types the same username opens the same profile, so pick one that nobody would guess, and don't treat a profile as private. The hunter name that others see can be changed at any time.

## Controls

| | Computer | Phone |
|---|---|---|
| Walk | W A S D | Left thumb |
| Run | Shift | Push the stick all the way up |
| Look | Mouse | Right thumb |
| Shoot a bow | Hold the left button to draw, let go | Hold the crosshair button, slide to aim, let go |
| Put the arrow back | Right button | Slide to the small button in the bottom right corner, let go |
| Zoom in with a gun or crossbow | Hold the right button | Hold the crosshair button |
| Shoot a gun or crossbow | Click the left button | Let go of the crosshair button |
| Crouch | C | Crouch button. You stay down until you tap it again |
| Swap weapon | Q | Swap button |
| Reload | R | Automatic |
| Open the map | M | Map button |
| Mark a spot for you and the party | F marks where you aim | Tap the open map |
| Pause | P or Esc | Pause button |

Bushes and cacti slow you down when you run into them, so go around them to keep your speed.

## The eight tours

| Tour | Main target | Weapons it brings | Bronze | Silver | Gold | Master |
|---|---|---|---|---|---|---|
| 1. Whisperwood | White-tailed deer | Wooden bows | 1,000 | 2,500 | 4,500 | 7,000 |
| 2. Redrock Canyon | Pronghorn | Crossbows, compounds, a .22 | 1,600 | 4,000 | 7,000 | 11,000 |
| 3. Blackwater Bayou | Wild boar | Shotgun, lever-actions, scoped crossbows | 3,000 | 7,000 | 12,000 | 19,000 |
| 4. Frostpeak | Bull elk | Long-range rifles | 8,000 | 20,000 | 40,000 | 70,000 |
| 5. Sunfire Savanna | Wildebeest and zebra | Safari rifles | 12,000 | 27,000 | 50,000 | 80,000 |
| 6. Tigerfall | Sambar and water buffalo | Jungle guns and silent bows | 15,000 | 34,000 | 62,000 | 100,000 |
| 7. Mammoth Steppe | Steppe bison and giant elk | Big-bore rifles and tusk bows | 30,000 | 68,000 | 124,000 | 200,000 |
| 8. Emberfall Caldera | Parasaurs | The largest guns ever made | 36,000 | 80,000 | 148,000 | 240,000 |

| Tour | Dangerous and rare | What the land does |
|---|---|---|
| 5. Sunfire Savanna | Hyena packs, lions, elephants, Kingmane, Grandfather Tusk | Herds drift to the waterhole. The dry riverbed hides you, and the rock hill gives a view over the plain |
| 6. Tigerfall | Tigers, black panthers, temple crocodiles, dragon lizards, Moonfang | Rain covers the noise you make, and the noise behind you |
| 7. Mammoth Steppe | Mammoths, dire wolves, sabertooths, woolly rhinos, Frosttusk | Blizzards take the view from everybody for about twenty seconds. The hot spring stays green, so animals gather there |
| 8. Emberfall Caldera | Raptor packs, triceratops, The Last King | Lava burns, geysers scald and hide you, and tremors make the herds bolt |

How the dangerous ones behave:

- Cats, hyenas, dire wolves and raptors follow you and try to get behind you. They stop while you look at them.
- Packs attack together.
- Elephants and mammoths bluff once. The second charge is real.
- The dragon lizard's bite is poisonous for a few seconds.

Ten hunts with a Master score open the next tour. The tour's card and the results show how many you have. Tours that were open before this rule stay open. Whoever already had a Master in Frostpeak when tours 5 to 8 arrived starts with Sunfire Savanna open.

A locked tour can be scouted: two minutes alone in it, and nothing that happens there counts.

A hunt pays gold for its score, its medal, its accuracy and its vital shots. Points past the Master score are worth a quarter, so one huge hunt does not pay for everything.

Chests and the daily market only hold cards for weapons from tours the hunter has opened. Each card in a chest rolls on that chest's odds by itself, so nothing is promised: a chest can come out all common, or all legendary.

Every tour shows how many hunts ended with a bronze, silver, gold or master score.

## Weapons and upgrades

Cards unlock a weapon. After that, each level takes more cards and more gold than the one before. A weapon you don't carry is shown next to one you do: green is better, red is worse. The effect of an upgrade appears once you have the cards and the gold for it.

## Sound, music and recoil

There are no sound files. `js/sounds.js` and `js/calls.js` build each animal's calls from its voice: pitch, breath, roughness and the shape of its throat. The extinct ones are guesses from their skulls, crests and living relatives. It builds each gunshot from what the gun fires. The speaker button on an animal in the field guide, or on a weapon's page, plays it.

The music in `js/music.js` is written out as notes, and the instruments are made by code as well. Every place has its own piece. The music thins out and a low pulse starts when a predator stalks you, drums join in when it charges, and the last minute of a hunt has a part of its own. Pause, then Settings, sets how loud it is.

Every gun in `js/data.js` has a `load`: bullet weight and powder weight in grams, speed in meters per second, bore in millimeters, and the weight of the gun in kilograms. The sound of the shot and the recoil both come from those five numbers. A heavier bullet, more powder or a lighter gun kicks harder. The weapon page shows recoil in foot-pounds, the unit recoil charts use.

## Put a new version online

Upload the new files on the repository's page (Add file, Upload files) and commit. GitHub Pages shows them a minute or two later.

Nobody has to reload. While a player is in camp, the game looks at `index.html` every two minutes and after each hunt. When `HM_VERSION` in it has changed, the game downloads the new files, shows "Updating" for a moment, and signs the player back in, in the same party. It never does this during a hunt. Inside Claude the number is missing and the check is off, because Claude reloads the page by itself.

If you change a file by hand on GitHub, change `HM_VERSION` in `index.html` too. Any other letters and numbers will do. Without that, open pages keep the old version until someone reloads them.

## Change the game

Almost every number is in `js/data.js`: weapons and their tour (`tour: 0` is the first), cards and gold per level (`HM.RARITY`), damage, arrow speed, chest prices and odds, the daily market, animals, points, the score for each medal (`marks`), how many Master hunts open a tour (`HM.MASTERS`) and the gold a hunt pays (`gold`, `HM.MEDALS`).

| File | What it does |
|---|---|
| `js/data.js` | Weapons, chests, animals, tours and prices |
| `js/rules.js` | Scoring, gold, cards, chests and the daily market |
| `js/hunt.js` | The hunt itself: shots, hits and how animals behave |
| `js/world.js` | The first four hunting grounds and the camp |
| `js/lands.js` | Tours 5 to 8: the land, its plants, ruins, ice, lava and weather |
| `js/fauna.js`, `js/arms.js`, `js/mesh.js` | Animals, weapons and plants, all drawn by code |
| `js/hide.js` | Skin and bones of every animal: cuts each body in one piece from its measurements, gives it muscles, a face, feet, a coat, a mane or feathers |
| `js/beasts.js` | The animals of tours 5 to 8 |
| `js/leaves.js` | Paints the leaves, needles and moss that the trees and bushes are covered with |
| `js/rocks.js` | Shapes the rocks, ruins, statues and standing stones, and the fallen trunks and stumps, and paints their grain and carvings |
| `js/turf.js` | The ground and what grows on it: soil, sand, snow, fallen leaves, grass, flowers and footprints |
| `js/gear.js` | The tools that weapons and hunters are shaped with, and their scrolls and emblems |
| `js/hunter.js` | The four hunters: faces, clothes and kit, and hands that close around each weapon |
| `js/motion.js` | How animals walk, run and fall |
| `js/gl.js`, `js/shaders.js`, `js/view.js` | Drawing |
| `js/net.js`, `js/party.js` | Saving and playing together |
| `js/ui.js`, `js/hud.js`, `css/style.css` | Menus, controls and layout |
| `js/sounds.js` | How each animal, gunshot and echo sounds, made by code |
| `js/calls.js` | The voices of the animals in tours 5 to 8, and the echo there |
| `js/music.js` | The music: one piece for the camp and one for each tour, with the instruments that play them |
| `js/audio.js` | Plays the sounds and the music, with distance, direction and echo |
| `js/main.js` | Starts everything and moves between screens |
| `firebase-config.js`, `database.rules.json` | Your Firebase settings and its access rules |
