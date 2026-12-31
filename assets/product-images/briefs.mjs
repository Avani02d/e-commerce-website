/**
 * What each product image must show. `npm run images:prompts` turns this into manifest.json and the
 * prompt files. The design text is repeated word for word in all three prompts of a product, because
 * that is what keeps the same item looking the same.
 *
 * design:    shape, parts and proportions
 * materials: surfaces
 * colours:   named colours with hex values
 * shots:     [primary, alternative, lifestyle], each { view, camera, alt }
 * check:     what to look at before accepting the pictures
 */
const GRAPHITE = "graphite grey #3A3A3C";
const COPPER = "muted copper #B5653F";
const CREAM = "warm cream #E9E2D3";
const STONE = "stone grey #B9B5AC";
const CLAY = "clay #B4694A";
const ESPRESSO = "espresso brown #4A3A31";

export const PILOT = ["insulated-travel-tumbler", "commuter-backpack", "trail-grip-sneakers"];

/** Pictures for the remaining products, a few at a time. The first two also become 3D models. */
export const BATCHES = [
  ["palm-bluetooth-speaker", "pocket-wireless-earbuds", "quiet-over-ear-headphones", "weatherproof-laptop-sleeve", "double-wall-glass-mug", "campus-backpack"],
  ["shelf-bluetooth-speaker", "everyday-quiet-earbuds", "listening-room-headphones", "canvas-low-sneakers", "long-arm-task-lamp", "zip-work-tote"],
  ["outdoor-carry-speaker", "trackside-sport-earbuds", "commute-on-ear-headphones", "wool-felt-laptop-sleeve", "roll-top-backpack", "court-leather-sneakers"],
  ["hard-shell-laptop-case", "fold-away-market-tote", "enamel-camp-mug", "clip-on-reading-lamp", "knit-slip-on-sneakers"]
];

export const BRIEFS = {
  "insulated-travel-tumbler": {
    design: "A slim insulated travel tumbler, 19 cm tall and 7.5 cm wide at the top, tapering gently to a slightly narrower base so it fits a car cup holder. Straight clean sides with no handle. A low round press-on lid with one small sliding opening near the edge. One thin copper ring sits exactly where the lid meets the body.",
    materials: "Fine powder-coated steel body with a very light texture, matte plastic lid, brushed copper ring, bare brushed steel at the base edge",
    colours: ["body " + GRAPHITE, "lid charcoal #2B2B2D", "ring " + COPPER],
    shots: [
      { view: "The whole tumbler standing upright, lid on, sliding opening closed and facing the camera.", camera: "Three-quarter front view, camera slightly above the lid, 85 mm lens look, whole product in frame with generous space around it", alt: "Insulated Travel Tumbler in graphite with a copper ring, standing upright" },
      { view: "The top third of the tumbler, close up: the lid, the sliding opening half open and the copper ring.", camera: "Close-up from about 40 degrees above, 100 mm macro lens look, shallow but sufficient focus so lid and ring are both sharp", alt: "Close-up of the tumbler lid with its sliding opening and copper ring" },
      { view: "The same tumbler standing on a light oak café table beside a closed plain notebook, lid on. Morning window light. No people.", camera: "Eye level with the table, 50 mm lens look, tumbler sharp and in the centre, background softly out of focus", alt: "Insulated Travel Tumbler on an oak table beside a notebook in morning light" }
    ],
    check: ["No handle in any picture", "One copper ring, in the same place", "Same lid with one sliding opening", "No logo or writing"]
  },
  "commuter-backpack": {
    design: "A structured rectangular commuter backpack, 47 cm tall, 31 cm wide and 16 cm deep, with softly rounded top corners. It stands upright by itself. One large main compartment with a zip that runs around three sides, so it can open flat like a suitcase. On the front, one vertical zip pocket on the right side and one wide horizontal zip pocket low down. One slim bottle pocket on each side. Padded shoulder straps, a short padded carrying handle on top.",
    materials: "Tightly woven matte recycled polyester, smooth dark webbing, matte black zips, small copper-coloured woven zip pullers",
    colours: ["body " + GRAPHITE, "straps and base charcoal #2B2B2D", "zip pullers " + COPPER],
    shots: [
      { view: "The whole backpack standing upright and closed, front facing the camera, both front pockets visible.", camera: "Three-quarter front view from the left, camera at the height of the middle of the bag, 85 mm lens look, whole product in frame with generous space around it", alt: "Commuter Backpack in graphite with copper zip pullers, standing upright" },
      { view: "The upper right corner of the backpack, close up: the main zip, the vertical pocket zip, a copper woven puller and the weave of the fabric.", camera: "Close-up at a slight angle, 100 mm macro lens look, fabric weave and zip teeth sharp", alt: "Close-up of the backpack's zips, copper pullers and woven fabric" },
      { view: "The same backpack standing closed on a pale wooden bench in a bright hallway, a folded grey scarf beside it. Soft window light. No people.", camera: "Slightly above bench height, 50 mm lens look, backpack sharp and in the centre, background softly out of focus", alt: "Commuter Backpack on a wooden bench in a bright hallway" }
    ],
    check: ["Same two front pockets in pictures 1 and 3", "Copper pullers only, no other coloured parts", "Zips run in lines that make sense", "Two shoulder straps where straps are visible", "No logo, label or writing"]
  },
  "trail-grip-sneakers": {
    design: "A pair of low-cut trail shoes. A mesh upper with thin protective overlays along the sides, a rubber cap that covers the toe, flat laces through five pairs of eyelets, a padded collar and a fabric pull loop at the heel. A medium-height midsole and an outsole with deep, well-separated V-shaped rubber lugs that are visible from the side.",
    materials: "Coated technical mesh, matte rubber toe cap and outsole, foam midsole, woven laces",
    colours: ["upper olive green #5C6148", "midsole " + CREAM, "outsole and toe cap charcoal #2B2B2D", "heel loop and lace tips " + COPPER],
    shots: [
      { view: "The whole pair, side by side and slightly staggered, both pointing to the left.", camera: "Three-quarter side view, camera low and slightly above the shoes, 85 mm lens look, both shoes fully in frame with generous space around them", alt: "Trail Grip Sneakers in olive with charcoal soles and copper heel loops" },
      { view: "One shoe lying on its side so the complete outsole faces the camera, showing the deep V-shaped lugs, with the toe cap visible at the edge.", camera: "Straight view of the sole, 100 mm lens look, all lugs sharp", alt: "Sole of a Trail Grip Sneaker with deep V-shaped rubber lugs" },
      { view: "The same pair standing on a flat damp grey rock beside a gravel forest path, a few drops of water on the toe caps. Overcast soft daylight. No people.", camera: "Low angle close to the ground, 50 mm lens look, shoes sharp and in the centre, forest softly out of focus", alt: "Trail Grip Sneakers on a damp rock beside a forest path" }
    ],
    check: ["One left and one right shoe", "Five pairs of eyelets, laces look natural", "Same V-shaped lugs in pictures 1 and 2", "Copper on the heel loop and lace tips only", "No logo, stripe pattern or writing that recalls a real brand"]
  },
  "commute-on-ear-headphones": {
    design: "Small on-ear headphones with a thin padded headband and two round ear cups 6.5 cm wide that sit on the ear. Each cup hangs on a slim arm with a hinge so it can turn flat. Three small buttons on the edge of the right cup.",
    materials: "Matte plastic, soft foam cushions covered in smooth fabric", colours: ["body " + STONE, "cushions slightly darker grey #8F8B83"],
    shots: [
      { view: "The whole headphones standing upright, cups turned slightly towards the camera.", camera: "Three-quarter front view, 85 mm lens look, whole product in frame", alt: "Commute On-Ear Headphones in stone grey" },
      { view: "The same headphones lying with both ear cups turned flat.", camera: "Directly from above, 85 mm lens look", alt: "Commute On-Ear Headphones folded flat" },
      { view: "The same headphones lying on a folded denim jacket on a bench. Soft daylight. No people.", camera: "About 45 degrees from above, 50 mm lens look", alt: "Commute On-Ear Headphones on a folded denim jacket" }
    ], check: ["Cups sit on the ear and are clearly smaller than over-ear cups", "Three buttons on one cup only"]
  },
  "quiet-over-ear-headphones": {
    design: "Over-ear headphones with oval ear cups, deep soft cushions and a wide smooth headband. The outer face of each cup is a plain, slightly domed oval with one thin groove around it. Four tiny microphone openings along the lower edge of each cup.",
    materials: "Matte soft-touch plastic, soft-grain cushion covers", colours: ["body " + ESPRESSO, "cushions darker brown #35291F"],
    shots: [
      { view: "The whole headphones standing upright, cups turned slightly towards the camera.", camera: "Three-quarter front view, 85 mm lens look, whole product in frame", alt: "Quiet Over-Ear Headphones in espresso brown" },
      { view: "One ear cup close up: the deep cushion, the thin groove and the microphone openings.", camera: "Close-up at a slight angle, 100 mm macro lens look", alt: "Close-up of the deep cushion and microphone openings" },
      { view: "The same headphones resting on a closed laptop on an oak desk by a window. No people.", camera: "Slightly above the desk, 50 mm lens look", alt: "Quiet Over-Ear Headphones on an oak desk by a window" }
    ], check: ["Oval cups in all pictures", "Clearly different from the graphite Studio Wireless Headphones: no copper ring"]
  },
  "listening-room-headphones": {
    design: "Large over-ear headphones with round ear cups. The outer face of each cup is a turned walnut-look disc set in a thin black metal ring. A wide padded headband hangs under two slim black metal rods. A detachable 3.5 mm cable plugs into the left cup.",
    materials: "Black powder-coated metal, walnut-look ear cups with visible fine grain, soft black cushions", colours: ["metal and cushions black #1F1E1D", "ear cups walnut #6B4A33"],
    shots: [
      { view: "The whole headphones standing upright without the cable, cups turned slightly towards the camera.", camera: "Three-quarter front view, 85 mm lens look, whole product in frame", alt: "Listening Room Headphones in black with walnut-look ear cups" },
      { view: "The left ear cup close up: the grain of the disc, the metal ring and the cable plugged in at the bottom.", camera: "Close-up at a slight angle, 100 mm macro lens look", alt: "Close-up of the walnut-look ear cup with the cable plugged in" },
      { view: "The same headphones hanging over the arm of a linen armchair in a calm living room, evening lamp light. No people.", camera: "Eye level with the chair arm, 50 mm lens look", alt: "Listening Room Headphones on the arm of a linen chair" }
    ], check: ["Cable only on the left cup", "Two metal rods above the headband"]
  },
  "pocket-wireless-earbuds": {
    design: "Two very small round earbuds without stems, each with one soft silicone tip, and a pebble-shaped charging case 5 cm wide and 2.5 cm tall with a hinged lid and one tiny status light on the front.",
    materials: "Matte plastic, soft silicone tips", colours: ["case and earbuds " + STONE, "tips light grey #D5D2CB"],
    shots: [
      { view: "The open case with both earbuds sitting inside it.", camera: "Three-quarter front view from slightly above, 85 mm lens look", alt: "Pocket Wireless Earbuds in their open stone grey case" },
      { view: "Both earbuds lying in front of the closed case, one showing its silicone tip and one showing its outer face.", camera: "Close-up from slightly above, 100 mm macro lens look", alt: "Both earbuds beside the closed case" },
      { view: "The closed case beside a set of plain keys and a coin on a light stone shelf by the door. Soft daylight. No people.", camera: "About 45 degrees from above, 50 mm lens look", alt: "The small earbud case beside keys and a coin" }
    ], check: ["Two earbuds, one left and one right", "No stems", "Case the same pebble shape in all pictures"]
  },
  "everyday-quiet-earbuds": {
    design: "Two earbuds with short straight stems 2 cm long and oval silicone tips, and a flat rectangular charging case with rounded corners, 6 cm wide, lid hinged along the long side.",
    materials: "Satin plastic, soft silicone tips", colours: ["case and earbuds " + GRAPHITE, "tips black #1F1E1D"],
    shots: [
      { view: "The open case with both earbuds sitting inside it.", camera: "Three-quarter front view from slightly above, 85 mm lens look", alt: "Everyday Quiet Earbuds in their open graphite case" },
      { view: "Both earbuds standing side by side, one turned to show the tip, one showing the stem with a small microphone slot.", camera: "Close-up at product height, 100 mm macro lens look", alt: "Both earbuds showing the tips and short stems" },
      { view: "The open case with the earbuds inside on a small train table by a window, a plain paper cup behind it. No people.", camera: "Slightly above the table, 50 mm lens look", alt: "Everyday Quiet Earbuds on a train table by the window" }
    ], check: ["Short stems, not long ones", "Case is flat and rectangular"]
  },
  "trackside-sport-earbuds": {
    design: "Two sport earbuds, each with a flexible hook that curves over the ear and a silicone tip, and a wide oval charging case 8 cm wide with a hinged lid.",
    materials: "Matte plastic, soft rubber hooks, silicone tips", colours: ["earbuds and case black #1F1E1D", "one thin line on each earbud " + COPPER],
    shots: [
      { view: "Both earbuds standing upright side by side, hooks fully visible.", camera: "Three-quarter front view, 85 mm lens look", alt: "Trackside Sport Earbuds in black with copper lines and ear hooks" },
      { view: "The open case with both earbuds lying in their shaped spaces.", camera: "From above at about 60 degrees, 85 mm lens look", alt: "Trackside Sport Earbuds in their open case" },
      { view: "Both earbuds lying on a folded grey towel on a wooden gym bench, a few drops of water on them. No people.", camera: "Close to the bench, 50 mm lens look", alt: "Trackside Sport Earbuds on a towel on a gym bench" }
    ], check: ["One hook per earbud, mirrored left and right", "Copper line only on the earbuds"]
  },
  "palm-bluetooth-speaker": {
    design: "A small round speaker shaped like a thick disc, 8.5 cm wide and 4.5 cm deep, standing on its edge on two tiny rubber feet. The whole front is covered in woven fabric. A silicone band runs around the edge with three round buttons on top and a short cord loop on the right.",
    materials: "Woven fabric front, matte silicone band, braided cord", colours: ["fabric and band " + CLAY, "cord dark brown #4A3A31"],
    shots: [
      { view: "The whole speaker standing on its edge, front facing the camera, cord loop visible.", camera: "Three-quarter front view, slightly above, 85 mm lens look", alt: "Palm Bluetooth Speaker in clay with a woven front and cord loop" },
      { view: "The top edge close up: the three round buttons, the silicone band and the weave of the front.", camera: "Close-up from above, 100 mm macro lens look", alt: "Close-up of the speaker's three buttons and woven fabric" },
      { view: "The same speaker on a kitchen shelf between a small plant and a stack of plain bowls. Morning light. No people.", camera: "Eye level with the shelf, 50 mm lens look", alt: "Palm Bluetooth Speaker on a kitchen shelf" }
    ], check: ["Three buttons", "Cord loop on the same side", "Same depth in all pictures"]
  },
  "shelf-bluetooth-speaker": {
    design: "A low rectangular shelf speaker, 22 cm wide, 11 cm tall and 9 cm deep, with softly rounded edges. An oak-look wooden body, a flat fabric front and one round metal volume dial on the top right.",
    materials: "Oak-look wood with fine grain, woven fabric, brushed metal dial", colours: ["wood light oak #C8A679", "fabric " + STONE, "dial brushed steel #A9A8A5"],
    shots: [
      { view: "The whole speaker, front facing the camera, dial visible on top.", camera: "Three-quarter front view, slightly above, 85 mm lens look", alt: "Shelf Bluetooth Speaker with an oak-look body and stone grey fabric" },
      { view: "The top right corner close up: the dial, the wood grain and the edge of the fabric.", camera: "Close-up from above, 100 mm macro lens look", alt: "Close-up of the volume dial and wood grain" },
      { view: "The same speaker on a white shelf beside a few plain linen-bound books. Soft afternoon light. No people.", camera: "Eye level with the shelf, 50 mm lens look", alt: "Shelf Bluetooth Speaker beside linen-bound books" }
    ], check: ["One dial, top right", "No text on the books"]
  },
  "outdoor-carry-speaker": {
    design: "A barrel-shaped portable speaker lying on its side, 24 cm long and 10 cm thick. Woven fabric around the whole body, thick ribbed rubber caps at both ends, a row of four raised buttons along the top and a webbing carrying strap fixed at both ends.",
    materials: "Dense woven fabric, ribbed matte rubber, webbing strap", colours: ["fabric " + GRAPHITE, "rubber black #1F1E1D", "strap fixings " + COPPER],
    shots: [
      { view: "The whole speaker lying on its side, strap resting behind it.", camera: "Three-quarter front view, slightly above, 85 mm lens look", alt: "Outdoor Carry Speaker in graphite with a carrying strap" },
      { view: "One end close up: the ribbed rubber cap, the strap fixing and the weave.", camera: "Close-up at a slight angle, 100 mm macro lens look", alt: "Close-up of the ribbed rubber end and copper strap fixing" },
      { view: "The same speaker on a flat stone beside a calm lake, some water drops on the fabric. Overcast daylight. No people.", camera: "Low angle, 50 mm lens look", alt: "Outdoor Carry Speaker on a stone beside a lake" }
    ], check: ["Strap fixed at both ends", "Four buttons in one row"]
  },
  "wool-felt-laptop-sleeve": {
    design: "A thin laptop sleeve, 33 cm wide and 24 cm tall, landscape format. A flap folds over the top third of the front and closes with one narrow strap tucked through a loop. No zip anywhere. A small flat cable pocket on the back.",
    materials: "Thick wool-blend felt with visible fibres, one smooth leather-look strap", colours: ["felt " + STONE, "strap " + ESPRESSO],
    shots: [
      { view: "The whole sleeve, closed, standing slightly tilted.", camera: "Three-quarter front view, 85 mm lens look", alt: "Wool Felt Laptop Sleeve in stone grey with a strap closure" },
      { view: "The flap and strap close up with the felt fibres visible.", camera: "Close-up at a slight angle, 100 mm macro lens look", alt: "Close-up of the strap closure and felt fibres" },
      { view: "The sleeve lying on an oak desk with a plain unbranded silver laptop sliding halfway out. Window light. No people.", camera: "About 45 degrees from above, 50 mm lens look", alt: "A laptop sliding out of the Wool Felt Laptop Sleeve" }
    ], check: ["No zip", "Laptop has no logo"]
  },
  "weatherproof-laptop-sleeve": {
    design: "A padded laptop sleeve, 39 cm wide and 28 cm tall, landscape format, visibly thicker than a slim sleeve. A zip across the top hidden under a narrow covering strip, one flat front pocket with its own covered zip.",
    materials: "Smooth coated polyester with a slight sheen, matte zip pullers", colours: ["body deep olive #474B3A", "zip pullers black #1F1E1D"],
    shots: [
      { view: "The whole sleeve, closed, standing slightly tilted.", camera: "Three-quarter front view, 85 mm lens look", alt: "Weatherproof Laptop Sleeve in deep olive" },
      { view: "The upper corner close up with round water drops sitting on the coated fabric beside the covered zip.", camera: "Close-up at a slight angle, 100 mm macro lens look", alt: "Water drops on the coated fabric beside the covered zip" },
      { view: "The same sleeve leaning against a bicycle wheel on a wet pavement. Overcast light. No people.", camera: "Low angle, 50 mm lens look", alt: "Weatherproof Laptop Sleeve beside a bicycle on a wet pavement" }
    ], check: ["Zip covered by a strip", "Front pocket in pictures 1 and 3"]
  },
  "hard-shell-laptop-case": {
    design: "A moulded hard laptop case, 41 cm wide, 30 cm tall and 5 cm thick, landscape format, with rounded corners and three shallow horizontal ridges on the front. A zip around three sides and a carrying handle centred on the top edge. Inside, an elastic strap across each of four corners.",
    materials: "Matte moulded EVA with a fine texture, webbing handle, soft fleece lining", colours: ["shell " + GRAPHITE, "lining light grey #C9C6BF"],
    shots: [
      { view: "The whole case, closed, standing upright on its long edge.", camera: "Three-quarter front view, 85 mm lens look", alt: "Hard-Shell Laptop Case in graphite with a carrying handle" },
      { view: "The case lying open like a book and empty, showing the lining and four corner straps.", camera: "About 50 degrees from above, 50 mm lens look", alt: "Hard-Shell Laptop Case open, showing corner straps" },
      { view: "The closed case on an airport-style bench beside a folded coat. Soft daylight. No people, no signs.", camera: "Eye level with the bench, 50 mm lens look", alt: "Hard-Shell Laptop Case on a bench beside a coat" }
    ], check: ["Three ridges", "Four corner straps", "No readable signs"]
  },
  "campus-backpack": {
    design: "A simple soft backpack, 44 cm tall, 30 cm wide and 15 cm deep, with a rounded top. Two main zip compartments, one zip pocket on the lower front and one mesh bottle pocket on each side. Padded shoulder straps and a webbing loop on top.",
    materials: "Plain woven polyester, matte zips", colours: ["body navy #2C3547", "zips and straps darker navy #1F2633"],
    shots: [
      { view: "The whole backpack standing upright and closed.", camera: "Three-quarter front view, 85 mm lens look", alt: "Campus Backpack in navy, standing upright" },
      { view: "The back of the backpack: padded straps and back panel.", camera: "Three-quarter back view, 85 mm lens look", alt: "Back of the Campus Backpack with padded straps" },
      { view: "The same backpack on a library chair with plain unprinted books beside it. Daylight. No people.", camera: "Eye level with the seat, 50 mm lens look", alt: "Campus Backpack on a library chair beside books" }
    ], check: ["One front pocket, two side pockets", "No text on the books"]
  },
  "roll-top-backpack": {
    design: "A tall roll-top backpack, 46 cm tall when rolled, 30 cm wide. The top is rolled down three turns and held by one vertical strap with a flat metal hook. One slim vertical zip on the left side reaches the laptop. One flat open pocket on the front. Padded shoulder straps.",
    materials: "Coated cotton canvas with a dry, slightly waxed look, webbing strap, dark metal hook", colours: ["canvas sand #C9B48F", "straps " + ESPRESSO, "hook gunmetal #55534F"],
    shots: [
      { view: "The whole backpack standing upright with the top rolled and hooked.", camera: "Three-quarter front view, 85 mm lens look", alt: "Roll-Top Backpack in sand canvas, rolled closed" },
      { view: "The metal hook, the strap and the rolled top close up.", camera: "Close-up at a slight angle, 100 mm macro lens look", alt: "Close-up of the metal hook and rolled canvas" },
      { view: "The same backpack hanging on a wall hook beside a bicycle in a white hallway. Daylight. No people.", camera: "Eye level, 50 mm lens look", alt: "Roll-Top Backpack hanging beside a bicycle" }
    ], check: ["One hook and one vertical strap", "Side zip on the same side"]
  },
  "fold-away-market-tote": {
    design: "A thin shopping tote, 40 cm wide and 38 cm tall, with two wide shoulder straps made from the same fabric and one small flat pocket sewn inside the top edge that the bag folds into.",
    materials: "Light ripstop nylon with a visible fine grid", colours: ["everything " + CLAY],
    shots: [
      { view: "The open bag standing lightly filled so that its shape is visible, straps up.", camera: "Straight front view, 85 mm lens look", alt: "Fold-Away Market Tote in clay" },
      { view: "The bag folded into its own small pocket, beside the open bag.", camera: "From above at about 50 degrees, 85 mm lens look", alt: "The tote folded into its own small pocket" },
      { view: "The same bag on a kitchen counter with leafy vegetables and a loaf of bread showing at the top. Morning light. No people.", camera: "Eye level with the counter, 50 mm lens look", alt: "Fold-Away Market Tote with groceries on a kitchen counter" }
    ], check: ["Two straps", "Folded size looks believable"]
  },
  "zip-work-tote": {
    design: "A structured work tote, 42 cm wide, 32 cm tall and 14 cm deep, with a zip across the whole top, two long shoulder handles fixed with stitched leather-look patches and four small metal feet.",
    materials: "Waxed canvas with natural light marks, leather-look handles, brushed metal feet", colours: ["canvas " + ESPRESSO, "handles dark brown #2F241D", "metal muted brass #A88A55"],
    shots: [
      { view: "The whole tote standing upright and zipped, handles up.", camera: "Three-quarter front view, 85 mm lens look", alt: "Zip Work Tote in espresso waxed canvas" },
      { view: "The open top from above, showing the zip and the padded laptop pocket holding a plain silver laptop.", camera: "From above at about 60 degrees, 50 mm lens look", alt: "The open tote with a laptop in its padded pocket" },
      { view: "The same tote on an office chair beside a desk, window behind it. No people.", camera: "Eye level with the seat, 50 mm lens look", alt: "Zip Work Tote on an office chair" }
    ], check: ["Zip runs across the whole top", "Laptop has no logo"]
  },
  "enamel-camp-mug": {
    design: "A straight round camping mug, 8 cm tall and 8.5 cm wide, with a rolled rim and one simple C-shaped handle.",
    materials: "Glossy enamel on steel with very slight natural unevenness", colours: ["body " + CREAM, "rim and handle edge " + GRAPHITE],
    shots: [
      { view: "The whole empty mug, handle to the right.", camera: "Three-quarter view, slightly above, 85 mm lens look", alt: "Enamel Camp Mug in cream with a graphite rim" },
      { view: "The rim and the top of the handle close up.", camera: "Close-up from above, 100 mm macro lens look", alt: "Close-up of the graphite rolled rim" },
      { view: "The same mug with black coffee on a tree stump at a campsite, soft morning mist. No people.", camera: "Eye level with the mug, 50 mm lens look", alt: "Enamel Camp Mug with coffee on a tree stump" }
    ], check: ["Handle to the right in picture 1", "Rim colour the same in all pictures"]
  },
  "double-wall-glass-mug": {
    design: "A clear double-wall glass mug, 10 cm tall and 8.5 cm wide. A rounded inner bowl floats inside a straight outer wall with a visible air gap. One clear glass loop handle.",
    materials: "Thin clear borosilicate glass with clean reflections", colours: ["clear glass with no tint"],
    shots: [
      { view: "The whole mug filled two thirds with a latte in visible layers, handle to the right.", camera: "Straight side view at product height, 85 mm lens look", alt: "Double-Wall Glass Mug with a layered latte" },
      { view: "The empty mug close up, showing the air gap between the two walls.", camera: "Close-up from slightly above, 100 mm macro lens look", alt: "Close-up of the air gap between the two glass walls" },
      { view: "The same mug with tea on a linen cloth by a bright window. No people.", camera: "Slightly above the table, 50 mm lens look", alt: "Double-Wall Glass Mug with tea by a window" }
    ], check: ["Inner bowl and outer wall both visible", "Handle clear, same shape"]
  },
  "clip-on-reading-lamp": {
    design: "A small reading lamp: a padded spring clip at the bottom, a thin bendable neck and a flat oval lamp head 6 cm wide. 32 cm tall when straight. One round button on the clip.",
    materials: "Matte plastic, smooth silicone neck", colours: ["everything " + CREAM, "clip pads " + STONE],
    shots: [
      { view: "The whole lamp clipped to the edge of a plain pale board, neck in a gentle curve, light on.", camera: "Three-quarter side view, 85 mm lens look", alt: "Clip-On Reading Lamp in cream, switched on" },
      { view: "The clip close up: padded jaws, spring and round button.", camera: "Close-up at a slight angle, 100 mm macro lens look", alt: "Close-up of the padded clip and button" },
      { view: "The same lamp clipped to a wooden headboard, lighting an open book with blurred unreadable pages. Evening. No people.", camera: "Slightly above the pillow, 50 mm lens look", alt: "Clip-On Reading Lamp lighting a book in bed" }
    ], check: ["No cable", "One button, on the clip"]
  },
  "long-arm-task-lamp": {
    design: "A tall desk lamp, 78 cm high, with a heavy round base, a two-part arm with one round joint in the middle and a second at the head, and a wide shallow round lamp head. One round dial on the base and a fabric-covered cable leaving the back of the base.",
    materials: "Fine powder-coated metal, fabric cable", colours: ["everything " + GRAPHITE, "joints " + COPPER],
    shots: [
      { view: "The whole lamp with the arm bent in a wide angle, light on.", camera: "Side view, slightly turned, 85 mm lens look, whole product in frame", alt: "Long-Arm Task Lamp in graphite with copper joints" },
      { view: "The base close up with the round dial, the start of the arm and the cable.", camera: "Close-up from slightly above, 100 mm macro lens look", alt: "Close-up of the dial on the lamp base" },
      { view: "The same lamp reaching over a wide wooden drawing table with plain paper and pencils. Evening light. No people.", camera: "Eye level with the table, 50 mm lens look", alt: "Long-Arm Task Lamp over a drawing table" }
    ], check: ["Two arm parts, two joints", "One dial on the base"]
  },
  "canvas-low-sneakers": {
    design: "A pair of low plain canvas shoes with a rounded toe without a cap, six pairs of small metal eyelets, flat cotton laces and a flat even rubber sole.",
    materials: "Cotton canvas with a visible weave, matte rubber", colours: ["canvas and laces " + CREAM, "sole off-white #EFEBE2", "eyelets brushed steel #A9A8A5"],
    shots: [
      { view: "The whole pair, side by side and slightly staggered, both pointing to the left.", camera: "Three-quarter side view, slightly above, 85 mm lens look", alt: "Canvas Low Sneakers in cream" },
      { view: "The laces, eyelets and canvas weave of one shoe close up.", camera: "Close-up from above, 100 mm macro lens look", alt: "Close-up of the laces, eyelets and canvas weave" },
      { view: "The same pair on sunny stone steps. No people.", camera: "Low angle, 50 mm lens look", alt: "Canvas Low Sneakers on stone steps" }
    ], check: ["One left and one right shoe", "No toe cap, star, stripe or side patch"]
  },
  "knit-slip-on-sneakers": {
    design: "A pair of slip-on shoes without laces. A one-piece stretch-knit upper with a ribbed collar, a small fabric pull tab at the heel and a thick, smooth, light foam sole that curves up slightly at the toe.",
    materials: "Fine ribbed knit, matte foam", colours: ["knit " + STONE, "sole off-white #EFEBE2", "pull tab darker grey #8F8B83"],
    shots: [
      { view: "The whole pair, side by side and slightly staggered, both pointing to the left.", camera: "Three-quarter side view, slightly above, 85 mm lens look", alt: "Knit Slip-On Sneakers in stone grey" },
      { view: "The ribbed collar and heel tab of one shoe close up.", camera: "Close-up from behind and above, 100 mm macro lens look", alt: "Close-up of the ribbed collar and heel tab" },
      { view: "The same pair on a woven mat beside a small suitcase in a bright hallway. No people.", camera: "Low angle, 50 mm lens look", alt: "Knit Slip-On Sneakers beside a suitcase" }
    ], check: ["No laces anywhere", "Clearly different from the Cloud Knit Sneakers"]
  },
  "court-leather-sneakers": {
    design: "A pair of low leather court shoes with a plain smooth upper, a slim padded collar, six pairs of punched eyelets, flat laces and a flat rubber cupsole with one visible line of stitching around it.",
    materials: "Smooth full-grain leather, matte rubber", colours: ["leather and laces off-white #EFEBE2", "sole cream #E6DFD0", "heel patch " + STONE],
    shots: [
      { view: "The whole pair, side by side and slightly staggered, both pointing to the left.", camera: "Three-quarter side view, slightly above, 85 mm lens look", alt: "Court Leather Sneakers in off-white" },
      { view: "The toe of one shoe close up: leather grain and the stitching around the sole.", camera: "Close-up from the front, 100 mm macro lens look", alt: "Close-up of the leather grain and stitched sole" },
      { view: "The same pair on a pale wooden floor beside the leg of a linen chair. Soft window light. No people.", camera: "Low angle, 50 mm lens look", alt: "Court Leather Sneakers on a pale wooden floor" }
    ], check: ["One left and one right shoe", "No stripes, perforated shapes or side marks that recall a real brand"]
  }
};
