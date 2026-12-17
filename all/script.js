/* ============================================================
   SCIENCE QUEST – The Lost Knowledge of Planet Earth
   Contents:  1 Helpers & save   2 Sound   3 Science content
              4 Puzzles & labs   5 Characters & scenery
              6 Level building   7 Game engine   8 Screens
   ============================================================ */
'use strict';

/* ---------- 1. HELPERS & SAVE ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const hash = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const spr = (n, cls = '') => `<img class="sp ${cls}" src="assets/sprites/${n}.svg" alt="" draggable="false">`;
const IMG = {};
const image = n => { if (!IMG[n]) { IMG[n] = new Image(); IMG[n].src = `assets/sprites/${n}.svg`; } return IMG[n]; };
function drawSprite(c, n, x, y, s) { const i = image(n); if (i.complete && i.naturalWidth) c.drawImage(i, x - s / 2, y - s / 2, s, s); }

const SAVE_KEY = 'scienceQuest.v1';
const freshSave = () => ({ name: '', look: 0, xp: 0, stars: {}, crystals: [], badges: [], cards: {}, squashed: 0, orbs: 0, exam: {}, examBest: null, sfx: true, unlockAll: false, at: null });
let save = freshSave();
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && typeof s === 'object') save = { ...freshSave(), ...s }; } catch (e) { /* no saved game */ }
function store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* storage is blocked: the game still works */ } }
const level = () => Math.floor(save.xp / 300) + 1;
const RANKS = ['Cadet', 'Scout', 'Explorer', 'Investigator', 'Researcher', 'Inventor', 'Scientist', 'Professor', 'Genius'];
const rank = () => RANKS[Math.min(RANKS.length - 1, Math.floor((level() - 1) / 2))];
const starsOf = w => WORLDS[w].missions.reduce((n, _, m) => n + (save.stars[w + '-' + m] || 0), 0);
const isOpen = w => save.unlockAll || (w === 9 ? save.crystals.length >= 9 : w === 0 || save.crystals.includes(w - 1) || save.crystals.includes(w));

function toast(html, cls = '') {
  const t = document.createElement('div'); t.className = 'toast ' + cls; t.innerHTML = html;
  $('#toasts').append(t); setTimeout(() => t.remove(), 3200);
}
function addXp(n) {
  const before = level(), was = rank(); save.xp += n;
  if (level() > before) { toast(`Level ${level()}!${rank() !== was ? ` Your new rank: ${rank()}.` : ''}`, 'gold'); SFX.win(); }
  store(); updateHud();
}
function award(name, sprite) {
  if (save.badges.some(b => b[0] === name)) return;
  save.badges.push([name, sprite]); store(); toast(`New badge: ${name}`, 'gold');
}

/* ---------- 2. SOUND (made with Web Audio, no files needed) ---------- */
let AC = null, master = null;
function audio() {
  if (!AC) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; AC = new A(); master = AC.createGain(); master.gain.value = save.sfx ? .5 : 0; master.connect(AC.destination); }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, d = .15, type = 'sine', v = .2, to = 0, at = 0) {
  if (!save.sfx || !AC) return;
  const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .02);
}
function noise(d = .2, v = .2, freq = 1200) {
  if (!save.sfx || !AC) return;
  const n = AC.sampleRate * d, b = AC.createBuffer(1, n, AC.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = v; s.connect(f); f.connect(g); g.connect(master); s.start();
}
const SFX = {
  jump: () => tone(300, .16, 'square', .07, 620), orb: () => { tone(880, .07, 'triangle', .15); tone(1320, .12, 'triangle', .13, 0, .06); },
  good: () => [523, 659, 784].forEach((f, i) => tone(f, .16, 'triangle', .2, 0, i * .07)), bad: () => { tone(230, .16, 'sawtooth', .08, 170); },
  hurt: () => tone(380, .25, 'sawtooth', .12, 90), stomp: () => { tone(200, .14, 'square', .12, 70); noise(.1, .2); },
  open: () => tone(500, .12, 'sine', .15, 760), click: () => tone(640, .05, 'triangle', .12), talk: () => tone(rnd(320, 430), .05, 'triangle', .08),
  gate: () => [196, 262, 330, 392].forEach((f, i) => tone(f, .3, 'triangle', .16, 0, i * .09)), spring: () => tone(160, .3, 'sine', .28, 620),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .24, 'triangle', .2, 0, i * .11))
};
const INSTR = {
  drum: (v = 1) => { tone(150, .35, 'sine', .7 * v, 55); noise(.08, .25 * v, 900); },
  guitar: (v = 1, f = 220) => { tone(f, 1.1, 'triangle', .35 * v); tone(f * 2, .6, 'sine', .12 * v); },
  bell: (v = 1) => { [784, 1568, 2360].forEach((f, i) => tone(f, 1.8 - i * .4, 'sine', .25 * v / (i + 1))); },
  speaker: (v = 1) => [262, 330, 392, 523].forEach((f, i) => tone(f, .2, 'square', .09 * v, 0, i * .16)),
  band: (v = 1, f = 330) => tone(f, .4, 'sawtooth', .14 * v, f * .96), flute: (v = 1, f = 520) => { tone(f, .9, 'sine', .3 * v); noise(.25, .04 * v, 3000); }
};
/* gentle background music: a different scale for every world */
const SCALES = [[262, 294, 330, 392, 440], [220, 247, 294, 330, 370], [294, 330, 370, 440, 494], [262, 330, 349, 392, 523], [196, 247, 294, 330, 392], [247, 277, 330, 370, 494], [262, 311, 392, 466, 523], [294, 349, 392, 440, 587], [220, 262, 330, 349, 440], [196, 233, 262, 311, 392]];
let beat = 0;
setInterval(() => {
  if (!AC || !save.sfx || document.hidden || G.mode !== 'play' || G.paused) return;
  const s = SCALES[G.w] || SCALES[0], i = beat++;
  if (i % 4 === 0) tone(s[(i / 4) % 5 | 0] / 2, 1.1, 'sine', .07);
  if (hash(i * 1.7 + G.w) > .42) tone(s[hash(i * 3.1 + G.w * 7) * 5 | 0] * (hash(i) > .7 ? 2 : 1), .34, 'triangle', .035);
}, 300);
function toggleSound() { save.sfx = !save.sfx; audio(); if (master) master.gain.value = save.sfx ? .5 : 0; store(); $('#btnSound').classList.toggle('muted', !save.sfx); toast(save.sfx ? 'Sound on' : 'Sound off'); }

/* ---------- 3. SCIENCE CONTENT ----------
   Teachers: every fact, question and hint in the game is in this section.
   Quiz options: the FIRST option is always the right one (the game shuffles them). */
const Q = (q, o, h, w, s) => ({ q, o, h, w, s });
const IT = (s, t, b, h) => ({ s, t, b, h });

const ANIMAL_BINS = [
  { id: 'mam', t: 'Mammals', d: 'Fur or hair. Feed babies milk.' }, { id: 'bird', t: 'Birds', d: 'Feathers, wings and a beak.' },
  { id: 'fish', t: 'Fish', d: 'Gills and fins. Live in water.' }, { id: 'rep', t: 'Reptiles', d: 'Dry, scaly skin.' },
  { id: 'amp', t: 'Amphibians', d: 'Smooth, moist skin. Water, then land.' }, { id: 'inv', t: 'Invertebrates', d: 'No backbone.' }];
const CHAINS = [
  { name: 'Grassland chain', items: [['grass', 'Grass', 'It makes its own food from sunlight. It is the producer.'], ['grasshopper', 'Grasshopper', 'It eats grass.'], ['frog', 'Frog', 'It eats grasshoppers.'], ['snake', 'Snake', 'It eats frogs.'], ['eagle', 'Eagle', 'It eats snakes. Nothing here eats it.']] },
  { name: 'Woodland chain', items: [['leaves', 'Leaves', 'Leaves are part of a plant, the producer.'], ['caterpillar', 'Caterpillar', 'It munches leaves.'], ['bluebird', 'Bird', 'It eats caterpillars.'], ['hawk', 'Hawk', 'It hunts smaller birds.']] },
  { name: 'Ocean chain', items: [['algae', 'Algae', 'Algae make their own food from sunlight.'], ['smallfish', 'Small fish', 'It nibbles algae.'], ['bigfish', 'Large fish', 'It eats the small fish.']] }];
const FOODS = {
  bread: ['Bread', 'carb'], rice: ['Rice', 'carb'], pasta: ['Pasta', 'carb'], chicken: ['Chicken', 'pro'], egg: ['Egg', 'pro'], trout: ['Fish', 'pro'], beans: ['Beans', 'pro'], nuts: ['Nuts', 'pro'],
  milk: ['Milk', 'dairy'], cheese: ['Cheese', 'dairy'], carrot: ['Carrot', 'veg'], broccoli: ['Broccoli', 'veg'], apple: ['Apple', 'veg'], orange: ['Orange', 'veg'], banana: ['Banana', 'veg'],
  water: ['Water', 'water'], cola: ['Fizzy cola', 'sweet'], cake: ['Cake', 'sweet'], lollipop: ['Lollipop', 'sweet'], crisps: ['Crisps', 'sweet']
};
const FGROUPS = { carb: 'Carbohydrates', pro: 'Protein', veg: 'Fruit and vegetables', dairy: 'Dairy', water: 'Water' };

const ORGAN_INFO = {
  mouth: 'Mouth: teeth chew food into small pieces. Saliva (spit) makes it soft and starts digestion.',
  oesophagus: 'Oesophagus: a stretchy food pipe. Its muscles squeeze food down to the stomach.',
  stomach: 'Stomach: a strong bag that churns food and mixes it with digestive juices.',
  smallint: 'Small intestine: a long, thin tube. Nutrients pass through its walls into the blood.',
  largeint: 'Large intestine: a wider tube. It takes water back from the leftover food.',
  rectum: 'Rectum: it stores the solid waste (faeces) until you go to the toilet.',
  anus: 'Anus: the opening where waste leaves the body.'
};
const ORGAN_SEQ = [['mouth', 'Mouth'], ['oesophagus', 'Oesophagus'], ['stomach', 'Stomach'], ['smallint', 'Small intestine'], ['largeint', 'Large intestine'], ['rectum', 'Rectum'], ['', 'Anus']];
const CYCLE_LABELS = {
  q: 'Drag each label to its place on the water cycle.', svg: 'cycle', w: 'min(760px, calc((100vh - 350px) * 1.66))',
  labels: [
    { id: 'heat', t: 'Sun heats water', x: 22, y: 13, h: 'Find the place where the heat energy comes from.' },
    { id: 'evap', t: 'Evaporation', x: 25, y: 47, h: 'Look for water rising up from the sea as vapour.' },
    { id: 'cond', t: 'Condensation', x: 50, y: 10, h: 'Look where the vapour cools high up and makes a cloud.' },
    { id: 'prec', t: 'Precipitation', x: 73, y: 37, h: 'Look for water falling from the cloud.' },
    { id: 'coll', t: 'Collection', x: 63, y: 87, h: 'Look where rivers carry water back to the sea.' }]
};

const WORLDS = [
/* ================= 1 ================= */
{ name: 'Classification Forest', topic: 'Plants and animals', color: '#5cc653', gem: 0, badge: ['Master Classifier', 'fox'],
  npc: { name: 'Dr Fern, Forest Scientist', hat: 'leaf', coat: '#f4f7ff', trim: '#3fa34d', skin: '#b87a4b', hair: '#3a2216' },
  intro: ['Welcome, explorer! I am Dr Fern. Professor Chaos has muddled up all our forest creatures!', 'Scientists sort living things into groups by looking at their features. We call this classification.', 'Walk through the forest. Press E near each animal to study it. Jump on the purple Muddles, or jump over them!'],
  outro: 'You did it! Every living thing is back in its group. Take the crystal!',
  recap: ['Vertebrates have a backbone. Invertebrates do not.', 'Mammals, birds, fish, reptiles and amphibians are the five vertebrate groups.', 'Some plants have flowers. Conifers, ferns and mosses do not.'],
  cards: {
    fox: ['Fox', 'Mammal', ['It has fur.', 'It has a backbone.', 'The mother feeds her cubs milk.']],
    owl: ['Owl', 'Bird', ['It has feathers, wings and a beak.', 'It has a backbone.', 'It lays eggs with hard shells.']],
    trout: ['Trout', 'Fish', ['It breathes under water with gills.', 'It has fins and scales.', 'It has a backbone.']],
    snake: ['Snake', 'Reptile', ['It has dry, scaly skin.', 'It has a backbone, with hundreds of bones!', 'Most snakes lay soft, leathery eggs on land.']],
    frog: ['Frog', 'Amphibian', ['It has smooth, moist skin.', 'It starts life in water as a tadpole.', 'It has a backbone.']],
    butterfly: ['Butterfly', 'Invertebrate', ['It has no backbone.', 'It is an insect with six legs.', 'Most animals on Earth are invertebrates.']],
    sunflower: ['Sunflower', 'Flowering plant', ['It has bright petals.', 'Its flower makes seeds.', 'Bees visit it to collect nectar.']],
    pine: ['Pine tree', 'Non-flowering plant', ['It never grows flowers.', 'It makes its seeds inside cones.', 'Its leaves are thin needles.']],
    fern: ['Fern', 'Fern', ['It has feathery leaves called fronds.', 'It has no flowers and no seeds.', 'It makes tiny spores under its fronds.']],
    moss: ['Moss', 'Moss', ['It is small, soft and grows in damp places.', 'It has no real roots and no flowers.', 'It also makes spores.']],
    bat: ['Bat', 'Tricky mammal', ['It can fly, but it is not a bird.', 'It has fur, not feathers.', 'It feeds its babies milk, so it is a mammal.']],
    penguin: ['Penguin', 'Tricky bird', ['It cannot fly, but it is a bird.', 'It has feathers and a beak.', 'It lays eggs.']]
  },
  missions: [
    { t: 'Classify the animals', find: ['fox', 'owl', 'trout', 'snake', 'frog', 'butterfly'], go: 'Study the forest animals', brief: 'Great work! Now drag each animal into its group. Tap an animal first if you want a clue.',
      acts: [{ k: 'sort', q: 'Drag each animal into the correct group. Look at its features!', bins: ANIMAL_BINS, items: [
        IT('fox', 'Fox', 'mam', 'It has fur and feeds its cubs milk.'), IT('rabbit', 'Rabbit', 'mam', 'It is covered in soft fur.'), IT('owl', 'Owl', 'bird', 'It has feathers and a beak.'), IT('duck', 'Duck', 'bird', 'It swims, but it has feathers and a beak.'),
        IT('trout', 'Trout', 'fish', 'It has fins and breathes with gills.'), IT('goldfish', 'Goldfish', 'fish', 'It has fins and breathes with gills.'), IT('snake', 'Snake', 'rep', 'It has dry, scaly skin and lives on land.'), IT('tortoise', 'Tortoise', 'rep', 'It has dry, scaly skin and a hard shell.'),
        IT('frog', 'Frog', 'amp', 'It has moist skin and starts life in water.'), IT('newt', 'Newt', 'amp', 'It looks like a lizard, but its skin is moist. It starts life in water.'), IT('butterfly', 'Butterfly', 'inv', 'It is an insect. It has no backbone.'), IT('snail', 'Snail', 'inv', 'It has a soft body and no backbone.')] }] },
    { t: 'Plant classification', find: ['sunflower', 'pine', 'fern', 'moss'], go: 'Study the forest plants', brief: 'Plants have groups too. Look for flowers, cones, fronds or soft cushions.',
      acts: [{ k: 'sort', q: 'Sort the plants into four groups.', bins: [{ id: 'flo', t: 'Flowering plants', d: 'Grow flowers that make seeds.' }, { id: 'con', t: 'Non-flowering plants', d: 'Conifers: seeds grow in cones.' }, { id: 'fer', t: 'Ferns', d: 'Feathery fronds. Make spores.' }, { id: 'mos', t: 'Mosses', d: 'Tiny, soft cushions. Make spores.' }], items: [
        IT('sunflower', 'Sunflower', 'flo', 'Look at its big yellow petals.'), IT('rose', 'Rose', 'flo', 'It has red petals.'), IT('appletree', 'Apple tree', 'flo', 'It has white blossom in spring. Blossom is a flower!'), IT('pine', 'Pine tree', 'con', 'It has needles and cones, never flowers.'), IT('cone', 'Pine cone branch', 'con', 'Seeds grow inside this cone.'), IT('fern', 'Fern', 'fer', 'It has feathery fronds.'), IT('moss', 'Moss', 'mos', 'It makes a low, soft cushion on rocks.')] },
        { k: 'quiz', qs: [Q('A plant has no flowers. It makes spores under its feathery fronds. What is it?', ['A fern', 'A rose', 'A pine tree', 'A sunflower'], 'Fronds are the feathery leaves of one plant group.', 'Yes! Ferns have fronds and make spores.', 'fern')] }] },
    { t: 'The classification laboratory', find: ['bat', 'penguin'], go: 'Study the tricky animals', brief: 'This is a classification key. Answer yes or no, and follow the path to the group.',
      acts: [{ k: 'key', q: 'Use the key to name the group of each mystery animal.', items: [['bat', 'Bat', 'mam', 'It has a backbone and fur.'], ['penguin', 'Penguin', 'bird', 'It has a backbone and feathers. It has no fur.'], ['shark', 'Shark', 'fish', 'It has a backbone. It breathes with gills all its life.'], ['newt', 'Newt', 'amp', 'It has a backbone and moist skin. Adults breathe air.'], ['lizard', 'Lizard', 'rep', 'It has a backbone and dry, scaly skin.'], ['spider', 'Spider', 'inv', 'It has eight legs and no backbone.']] }] },
    { t: 'Chaos in the forest', boss: 1, go: 'Face Professor Chaos', brief: 'Professor Chaos has mixed up 10 plants and animals! Sort them all to break the shield.',
      acts: [{ k: 'sort', q: 'Classify all 10 living things to break the shield!', bins: [...ANIMAL_BINS, { id: 'flo', t: 'Flowering plants', d: 'Grow flowers.' }, { id: 'non', t: 'Non-flowering plants', d: 'Conifers, ferns and mosses.' }], items: [
        IT('squirrel', 'Squirrel', 'mam', 'It is covered in fur.'), IT('eagle', 'Eagle', 'bird', 'It has feathers and lays eggs.'), IT('shark', 'Shark', 'fish', 'It has gills and fins.'), IT('lizard', 'Lizard', 'rep', 'Its skin is dry and scaly.'), IT('newt', 'Newt', 'amp', 'Its skin is moist, not scaly.'), IT('bee', 'Bee', 'inv', 'It is an insect.'), IT('worm', 'Worm', 'inv', 'It has no bones at all.'), IT('rose', 'Rose', 'flo', 'Look at the petals.'), IT('fern', 'Fern', 'non', 'It makes spores, not flowers.'), IT('pine', 'Pine tree', 'non', 'It makes cones, not flowers.')] }] }]
},
/* ================= 2 ================= */
{ name: 'Digestion Cave', topic: 'The digestive system', color: '#ff7f93', gem: 1, badge: ['Digestion Doctor', 'stomach'],
  npc: { name: 'Doctor Digestion', hat: 'doctor', coat: '#ffffff', trim: '#e0475e', skin: '#f3c19b', hair: '#6b4423' },
  intro: ['Hello! We are now as small as a crumb. We are inside a human body!', 'Our friend Munch the apple bite must travel through the digestive system. Munch will follow you.', 'Digestion breaks food into tiny pieces that the body can use. Scan every organ on the way!'],
  outro: 'Perfect! The food had a safe journey. The crystal is yours!',
  recap: ['Food goes: mouth, oesophagus, stomach, small intestine, large intestine, rectum, anus.', 'Nutrients pass into the blood from the small intestine.', 'Water is taken back in the large intestine.'],
  cards: {
    mouth: ['Mouth', 'Stop 1', ['Teeth chew food into small pieces.', 'Saliva makes food soft and easy to swallow.', 'Saliva also starts to digest starchy food.']],
    oesophagus: ['Oesophagus', 'Stop 2', ['Say it: ee-SOF-a-gus.', 'It is a stretchy food pipe.', 'Muscles squeeze the food down, like toothpaste in a tube.']],
    stomach: ['Stomach', 'Stop 3', ['Strong muscles churn the food.', 'Digestive juices mix with it and kill many germs.', 'Food becomes a thick soup.']],
    smallint: ['Small intestine', 'Stop 4', ['It is thin but very long, about 6 metres!', 'Digestion finishes here.', 'Nutrients pass through its walls into the blood.']],
    largeint: ['Large intestine', 'Stop 5', ['It is wider but shorter than the small intestine.', 'It takes water back into the body.', 'The leftovers become solid waste.']],
    rectum: ['Rectum and anus', 'Last stop', ['The rectum stores the waste.', 'The waste leaves through the anus.', 'Then you wash your hands!']],
    juices: ['Digestive juices', 'Helper', ['Juices contain special chemicals called enzymes.', 'Enzymes break big bits of food into tiny bits.', 'Without juices, we could not use our food.']],
    villi: ['Villi', 'Helper', ['Villi are tiny fingers inside the small intestine.', 'They give lots of space for nutrients to pass through.', 'Blood carries the nutrients around the body.']]
  },
  missions: [
    { t: 'The journey of food', find: ['mouth', 'oesophagus', 'stomach', 'smallint', 'largeint', 'rectum'], go: 'Guide Munch and scan the organs', brief: 'You found every organ. Now label the body map. Tap an organ to hear what it does.',
      acts: [{ k: 'label', q: 'Drag each name to the correct organ. Tap an organ to learn its job.', svg: 'body', w: 'min(500px, calc((100vh - 260px) * .9))', side: 1, info: ORGAN_INFO, labels: [
        { id: 'mouth', t: 'Mouth', x: 81, y: 12, h: 'Food goes in here first.' }, { id: 'oesophagus', t: 'Oesophagus', x: 19, y: 26, h: 'It is the long pipe from the throat to the stomach.' }, { id: 'stomach', t: 'Stomach', x: 83, y: 41, h: 'It is shaped like a bag, under the food pipe.' },
        { id: 'smallint', t: 'Small intestine', x: 17, y: 69, h: 'It is the long, thin, curly tube in the middle.' }, { id: 'largeint', t: 'Large intestine', x: 83, y: 58, h: 'It is the wide tube around the outside.' }, { id: 'rectum', t: 'Rectum', x: 83, y: 80, h: 'It is the last part of the tube. It stores waste.' }, { id: 'anus', t: 'Anus', x: 19, y: 93, h: 'It is the opening at the very end.' }] },
        { k: 'seq', q: 'Put the organs in order. Where does food go first?', items: ORGAN_SEQ, hints: ['Where do you put food?', 'What pipe comes after the mouth?', 'Which bag does the pipe lead to?', 'The long, thin tube comes next.', 'The wide tube comes after the thin tube.', 'Waste is stored here.', 'Waste leaves here.'] }] },
    { t: 'What happens to food?', find: ['juices', 'villi'], go: 'Find the two digestion helpers', brief: 'Let us watch one bite of food. At each organ, choose what the body should do.',
      acts: [{ k: 'digest', q: 'Choose the correct action to move the food along.' },
        { k: 'blanks', q: 'Drag the words into the story.', text: 'Teeth {chew|The teeth do this.} food in the mouth. The stomach mixes it with digestive {juices|These liquids break food down.}. In the small intestine, {nutrients|These are the useful parts of food.} pass into the {blood|It flows all around your body.}. The large intestine takes back {water|You drink it.}.', extra: ['bones', 'air'] }] },
    { t: 'The final journey', boss: 1, go: 'Face Professor Chaos', brief: 'Chaos has mixed up the organs! Show him how digestion really works.',
      acts: [{ k: 'match', q: 'Match each organ to its job.', pairs: [['mouth', 'Mouth', 'Chews food and adds saliva', 'Think about your teeth.'], ['oesophagus', 'Oesophagus', 'Squeezes food down to the stomach', 'It is a pipe with muscles.'], ['stomach', 'Stomach', 'Churns food with digestive juices', 'It is a strong bag.'], ['smallint', 'Small intestine', 'Passes nutrients into the blood', 'Villi are found here.'], ['largeint', 'Large intestine', 'Takes water back into the body', 'It is the wide tube.'], ['rectum', 'Rectum', 'Stores waste', 'It is near the end.']] },
        { k: 'quiz', qs: [Q('Sam has not drunk enough. Which organ works hard to save water?', ['Large intestine', 'Mouth', 'Oesophagus', 'Stomach'], 'It is the wide tube after the small intestine.', 'Right! The large intestine takes back water.', 'largeint'), Q('Why is the small intestine so long?', ['To give more time and space to absorb nutrients', 'To store lots of air', 'To chew food again', 'To keep food cold'], 'What passes through its walls?', 'Yes! A long tube with villi absorbs lots of nutrients.', 'smallint')] }] }]
},
/* ================= 3 ================= */
{ name: 'Tooth Kingdom', topic: 'Teeth and their functions', color: '#ffb3c6', gem: 2, badge: ['Tooth Guardian', 'molar'],
  npc: { name: 'Captain Tooth', hat: 'helmet', coat: '#3f7ff0', trim: '#ffffff', skin: '#e0a878', hair: '#2a1a12' },
  intro: ['Halt! Oh, it is you, explorer. I am Captain Tooth, guardian of this mouth.', 'Sugar Monsters are attacking! Bacteria feed on sugar and make acid. The acid makes holes in teeth.', 'First, find my four tooth statues and learn their jobs. Jump on the Sugar Monsters!'],
  outro: 'The Sugar Monsters are gone. The kingdom sparkles again!',
  recap: ['Incisors cut. Canines tear. Premolars crush. Molars grind.', 'Sugar feeds bacteria. They make acid that damages teeth.', 'Brush twice a day, clean between teeth and visit the dentist.'],
  cards: {
    incisor: ['Incisor', 'Front teeth', ['Shape: flat and sharp, like a chisel.', 'Job: to cut and bite food.', 'Adults have 8 incisors.']],
    canine: ['Canine', 'Beside the incisors', ['Shape: pointed, like a small fang.', 'Job: to grip and tear food.', 'Adults have 4 canines.']],
    premolar: ['Premolar', 'Behind the canines', ['Shape: wide with two bumps.', 'Job: to crush food.', 'Adults have 8 premolars.']],
    molar: ['Molar', 'At the back', ['Shape: big, wide and bumpy.', 'Job: to grind food into tiny bits.', 'Adults can have 12 molars. Four are wisdom teeth.']],
    apple: ['Crunchy apple', 'Cut it!', ['You bite into an apple with your front teeth.', 'Sharp incisors slice a piece off.']],
    chicken: ['Chicken leg', 'Tear it!', ['Meat is tough.', 'Pointed canines grip it and tear it.']],
    nuts: ['Hard nuts', 'Crush and grind!', ['Premolars crush hard food.', 'Then molars grind it until it is safe to swallow.']],
    toothbrush: ['Toothbrush', 'Dental defence', ['Brush twice a day for two minutes.', 'Use fluoride toothpaste.', 'Brush before bed every night.']],
    floss: ['Floss', 'Dental defence', ['Food gets stuck between teeth.', 'Floss cleans where a brush cannot reach.']],
    dentist: ['Dentist mirror', 'Dental defence', ['Visit the dentist for regular check-ups.', 'The dentist can find small problems early.']]
  },
  missions: [
    { t: 'Identify the teeth', find: ['incisor', 'canine', 'premolar', 'molar'], go: 'Find the tooth statues', brief: 'Here is a model of a lower jaw. Tap the teeth to learn about them. Then label them.',
      acts: [{ k: 'label', q: 'Drag the names to the teeth. Tap a tooth to learn about it.', svg: 'jaw', w: 'min(560px, calc(100vh - 260px))', side: 1, info: { incisor: 'Incisors are at the front. They are flat and sharp for cutting.', canine: 'Canines are next to the incisors. They are pointed for tearing.', premolar: 'Premolars are behind the canines. They have two bumps for crushing.', molar: 'Molars are at the back. They are wide and bumpy for grinding.' }, labels: [
        { id: 'incisor', t: 'Incisors', x: 50, y: 7, h: 'These are the flat teeth at the very front.' }, { id: 'canine', t: 'Canine', x: 86, y: 22, h: 'Look for a pointed tooth beside the front teeth.' }, { id: 'premolar', t: 'Premolars', x: 12, y: 45, h: 'These come after the pointed tooth.' }, { id: 'molar', t: 'Molars', x: 88, y: 91, h: 'These are the biggest teeth, right at the back.' }] }] },
    { t: 'The food cutting challenge', find: ['apple', 'chicken', 'nuts'], go: 'Collect the three test foods', brief: 'Time to eat! Choose the best tooth for each job and watch it work.',
      acts: [{ k: 'chew', q: 'Which tooth is best for this job?', rounds: [['apple', 'Cut a bite from this apple', 'incisor', 'You need a flat, sharp edge.'], ['chicken', 'Tear meat off this bone', 'canine', 'You need a pointed tooth.'], ['carrot', 'Crush this crunchy carrot', 'premolar', 'You need two bumps, just behind the canines.'], ['nuts', 'Grind these nuts into tiny bits', 'molar', 'You need the widest, bumpiest tooth.'], ['bread', 'Cut through this slice of bread', 'incisor', 'Think of the teeth at the front.']] }] },
    { t: 'Defeat the Sugar Monsters', find: ['toothbrush', 'floss', 'dentist'], go: 'Find the dental defence tools', brief: 'Which habits protect teeth? Which habits help the Sugar Monsters?',
      acts: [{ k: 'sort', q: 'Choose habits that protect the kingdom.', bins: [{ id: 'y', t: 'Protects teeth', d: 'Shields up!' }, { id: 'n', t: 'Helps Sugar Monsters', d: 'Oh no!' }], items: [
        IT('toothbrush', 'Brush twice a day', 'y', 'Brushing removes plaque and bacteria.'), IT('lollipop', 'Suck sweets all day', 'n', 'Sugar feeds bacteria all day long.'), IT('floss', 'Clean between teeth', 'y', 'This removes trapped food.'), IT('cola', 'Sip fizzy drinks often', 'n', 'Fizzy drinks have sugar and acid.'), IT('dentist', 'Have regular check-ups', 'y', 'A dentist finds problems early.'), IT('water', 'Drink water', 'y', 'Water has no sugar and washes food away.'), IT('moon', 'Go to bed without brushing', 'n', 'Bacteria have all night to make acid.'), IT('cake', 'Eat sugary snacks rarely', 'y', 'Eating less sugar gives bacteria less food.')] }] },
    { t: 'Battle for the kingdom', boss: 1, go: 'Face Professor Chaos', brief: 'Chaos leads the Sugar Monsters! Match each tooth to its job to beat them.',
      acts: [{ k: 'match', q: 'Match each tooth to its job.', pairs: [['incisor', 'Incisor', 'Cuts food like scissors', 'It is flat and sharp.'], ['canine', 'Canine', 'Grips and tears food', 'It is pointed.'], ['premolar', 'Premolar', 'Crushes food with two bumps', 'It is behind the canine.'], ['molar', 'Molar', 'Grinds food into tiny bits', 'It is the widest tooth.']] },
        { k: 'quiz', qs: [Q('What makes holes (cavities) in teeth?', ['Acid made by bacteria that feed on sugar', 'Drinking cold water', 'Brushing every day', 'Chewing carrots'], 'What do bacteria make from sugar?', 'Yes! Acid from bacteria damages the hard enamel.', 'bacteria'), Q('Maya brushes well but food gets stuck between her teeth. What should she use?', ['Floss', 'More sweets', 'Fizzy drinks', 'Nothing at all'], 'Think of something thin that fits in small gaps.', 'Right! Floss cleans between teeth.', 'floss'), Q('A lion eats meat. Which teeth are extra long and sharp?', ['Canines', 'Molars', 'Premolars', 'Milk teeth'], 'Which teeth tear food?', 'Yes! Long canines help a lion grip and tear meat.', 'lion')] }] }]
},
/* ================= 4 ================= */
{ name: 'Nutrition City', topic: 'Balanced diet', color: '#ff9f43', gem: 3, badge: ['Junior Nutritionist', 'broccoli'],
  npc: { name: 'Chef Nutrition', hat: 'chef', coat: '#ffffff', trim: '#ff7b1f', skin: '#8d5a3a', hair: '#1f1410' },
  intro: ['Bonjour! Our citizens feel tired and poorly. Their meals are not balanced!', 'No single food gives us everything. We need different nutrients, each with its own job.', 'Go to the supermarket street and collect seven foods. Each one teaches you a nutrient.'],
  outro: 'Magnifique! The whole city is full of energy again!',
  recap: ['Carbohydrates give energy. Proteins help us grow and repair.', 'We need small amounts of healthy fats, plus vitamins, minerals, fibre and water.', 'A balanced diet has many different foods in the right amounts.'],
  cards: {
    bread: ['Bread', 'Carbohydrates', ['Carbohydrates give us energy.', 'Find them in bread, rice, pasta and potatoes.']],
    chicken: ['Chicken', 'Protein', ['Protein helps the body grow and repair itself.', 'Find it in meat, fish, eggs, beans and nuts.']],
    oil: ['Olive oil', 'Fats', ['Fats store energy and help keep us warm.', 'We only need a small amount.', 'Oils, nuts and fish have healthy fats.']],
    orange: ['Orange', 'Vitamins', ['Vitamins keep the body healthy.', 'Vitamin C helps the body heal cuts.', 'Fruit and vegetables have lots of vitamins.']],
    milk: ['Milk', 'Minerals', ['Milk has a mineral called calcium.', 'Calcium makes bones and teeth strong.', 'Iron is another mineral. It helps our blood.']],
    broccoli: ['Broccoli', 'Fibre', ['Fibre helps food move through the gut.', 'Find it in vegetables, fruit, beans and brown bread.']],
    water: ['Water', 'Water', ['About two thirds of your body is water!', 'Water carries nutrients around the body.', 'It helps you stay cool when you sweat.']],
    rice: ['Bowl of rice', 'Meal base', ['Start a meal with a starchy food.', 'It gives you energy that lasts.']],
    apple: ['Apple', 'Five a day', ['Eat at least five portions of fruit and vegetables a day.', 'Try to eat many colours!']],
    cola: ['Fizzy drink', 'Treat food', ['It has lots of sugar and few nutrients.', 'Treats are fine sometimes, but not every day.']],
    egg: ['Egg', 'Detective clue', ['Eggs are full of protein.', 'Too little protein means slow growth and slow healing.']]
  },
  missions: [
    { t: 'Food group supermarket', find: ['bread', 'chicken', 'oil', 'orange', 'milk', 'broccoli', 'water'], go: 'Collect the seven foods', brief: 'Your basket is full! What does each nutrient do for the body?',
      acts: [{ k: 'match', q: 'Match each nutrient to its job.', pairs: [['bread', 'Carbohydrates', 'Give us energy', 'Runners eat lots of pasta. Why?'], ['chicken', 'Protein', 'Helps us grow and repair', 'It builds muscles.'], ['oil', 'Fats', 'Store energy and keep us warm', 'Whales have a thick layer of it.'], ['orange', 'Vitamins', 'Help us stay healthy and heal cuts', 'An orange is full of one called C.'], ['milk', 'Minerals', 'Make bones and teeth strong', 'Calcium is one of these.'], ['broccoli', 'Fibre', 'Helps food move through the gut', 'It is the tough part of plants.'], ['water', 'Water', 'Carries nutrients and keeps us cool', 'You lose it when you sweat.']] },
        { k: 'sort', q: 'Put the shopping on the correct shelf.', bins: [{ id: 'carb', t: 'Carbohydrates', d: 'Starchy foods for energy' }, { id: 'pro', t: 'Protein', d: 'Growth and repair' }, { id: 'veg', t: 'Fruit and vegetables', d: 'Vitamins and fibre' }, { id: 'dairy', t: 'Dairy', d: 'Calcium for bones' }], items: ['rice', 'pasta', 'egg', 'beans', 'trout', 'carrot', 'banana', 'cheese', 'milk'].map(f => IT(f, FOODS[f][0], FOODS[f][1], { carb: 'It is a starchy food that gives energy.', pro: 'This food helps muscles to grow.', veg: 'It grows on a plant and has lots of vitamins.', dairy: 'It comes from milk.' }[FOODS[f][1]])) }] },
    { t: 'Build a balanced meal', find: ['rice', 'apple', 'cola'], go: 'Talk to the food stalls', brief: 'My customer wants lunch! Put foods on the plate. Try to fill every food group.',
      acts: [{ k: 'plate', q: 'Make a balanced lunch. Drag foods to the plate. Tap a food on the plate to take it off.', plates: ['Lunch'], need: ['carb', 'pro', 'veg', 'dairy', 'water'], max: 7, foods: ['rice', 'bread', 'egg', 'chicken', 'trout', 'beans', 'nuts', 'milk', 'cheese', 'broccoli', 'carrot', 'apple', 'water', 'cola', 'cake'] }] },
    { t: 'Nutrition detective', find: ['egg'], go: 'Find the detective clue', brief: 'Four citizens feel unwell. Read the clues and find what is missing from their diets.',
      acts: [{ k: 'quiz', qs: [
        Q('Omar never eats fruit or vegetables. His gums bleed and cuts heal slowly. What is missing?', ['Vitamin C', 'Sugar', 'Fat', 'Salt'], 'Oranges are full of it.', 'Case solved! Omar needs fruit and vegetables for vitamin C.', 'person:0'),
        Q('Lily never has milk, cheese or other calcium foods. What may become weak?', ['Her bones and teeth', 'Her hair colour', 'Her eyelashes', 'Her voice'], 'What does calcium build?', 'Case solved! Calcium makes strong bones and teeth.', 'person:1'),
        Q('Ben skips breakfast and all starchy food. He feels tired in PE. What does he need?', ['Carbohydrates for energy', 'More fizzy drinks', 'Less water', 'Only vegetables'], 'Which nutrient is the main fuel for the body?', 'Case solved! Carbohydrates give Ben energy.', 'person:2'),
        Q('Zara eats only white bread and cheese. She finds it hard to go to the toilet. What is missing?', ['Fibre', 'Fat', 'Calcium', 'Sugar'], 'Which nutrient helps food move through the gut?', 'Case solved! Zara needs fibre from vegetables, beans and brown bread.', 'person:3')] }] },
    { t: 'A day of healthy meals', boss: 1, go: 'Face Professor Chaos', brief: 'Chaos serves only sweets! Beat him with a balanced plan for the whole day.',
      acts: [{ k: 'plate', q: 'Plan three meals. Each meal needs 3 food groups. The whole day needs all 5.', plates: ['Breakfast', 'Lunch', 'Dinner'], each: 3, need: ['carb', 'pro', 'veg', 'dairy', 'water'], max: 5, foods: ['bread', 'rice', 'pasta', 'egg', 'chicken', 'trout', 'beans', 'nuts', 'milk', 'cheese', 'banana', 'orange', 'broccoli', 'carrot', 'water', 'cola', 'lollipop', 'crisps'] },
        { k: 'quiz', qs: [Q('Which lunch is the most balanced?', ['Chicken, rice, broccoli, yoghurt and water', 'Cake, crisps and cola', 'A big bowl of plain pasta', 'Only apples'], 'Count the food groups in each lunch.', 'Yes! It has energy, protein, vitamins, calcium and water.', 'rice,chicken,broccoli')] }] }]
},
/* ================= 5 ================= */
{ name: 'Habitat Jungle', topic: 'Habitats and food chains', color: '#38c99b', gem: 4, badge: ['Wildlife Ranger', 'lion'],
  npc: { name: 'Ranger Willow', hat: 'ranger', coat: '#b98a4b', trim: '#3c7a3a', skin: '#c98d5e', hair: '#5a2f14' },
  intro: ['Thank goodness you are here! Professor Chaos moved the animals to the wrong homes!', 'A habitat is the natural home of a living thing. It gives food, water, shelter and space.', 'Press E to carry an animal. Take it to its habitat sign and press E again.'],
  outro: 'Every animal is home and the food chains work again. Thank you!',
  recap: ['A habitat gives living things food, water and shelter.', 'Adaptations are special features that help living things survive.', 'Arrows in a food chain show the way energy moves, from the food to the eater.'],
  cards: {
    squirrel: ['Squirrel', 'Forest', ['Sharp claws help it climb trees.', 'It hides nuts for winter.', 'Trees give it food and shelter.']],
    camel: ['Camel', 'Desert', ['It stores fat in its humps for energy.', 'Wide feet do not sink in sand.', 'Long eyelashes keep out the sand.']],
    clownfish: ['Clownfish', 'Ocean', ['Gills let it breathe in salty water.', 'Fins help it swim.', 'It hides safely in sea anemones.']],
    lion: ['Lion', 'Grassland', ['Its sandy colour hides it in dry grass.', 'Sharp teeth and claws help it hunt.', 'It lives where zebras and antelopes graze.']],
    frog: ['Frog', 'Pond', ['Webbed feet help it swim.', 'Its skin must stay moist.', 'It lays its eggs in water.']],
    polarbear: ['Polar bear', 'Polar region', ['Thick fur and fat keep it warm.', 'White fur hides it in the snow.', 'It hunts seals on the ice.']],
    grass: ['Grass', 'Producer', ['Producers are plants and algae.', 'They use sunlight to make their own food.', 'Every food chain starts with a producer.']],
    grasshopper: ['Grasshopper', 'Primary consumer', ['A consumer gets energy by eating other living things.', 'A primary consumer eats producers.']],
    bluebird: ['Small bird', 'Secondary consumer', ['A secondary consumer eats primary consumers.', 'This bird eats insects.']],
    hawk: ['Hawk', 'Tertiary consumer', ['A tertiary consumer eats secondary consumers.', 'It is a predator. Its food is called prey.']],
    mushroom: ['Mushroom', 'Decomposer', ['Decomposers break down dead plants and animals.', 'They put nutrients back into the soil.', 'Fungi and bacteria are decomposers.']],
    eagle: ['Hungry eagle', 'Ecosystem clue', ['All living things in a habitat need each other.', 'If one disappears, the others change too.']],
    snake: ['Missing snake', 'Ecosystem clue', ['Snakes eat frogs.', 'With no snakes, there may be too many frogs.']]
  },
  missions: [
    { t: 'Find the correct habitat', find: ['squirrel', 'camel', 'clownfish', 'lion', 'frog', 'polarbear'], carry: 1, go: 'Carry the animals home', brief: 'All the animals are home! Now match each adaptation to the reason it helps.',
      acts: [{ k: 'match', q: 'How does each adaptation help the animal?', pairs: [['camel', 'Wide, flat feet', 'Stop it sinking into soft sand', 'Which animal walks in the desert?'], ['polarbear', 'Thick fur and fat', 'Keep it warm in freezing places', 'Think about ice and snow.'], ['frog', 'Webbed feet', 'Push water when it swims in a pond', 'Think of swimming flippers.'], ['clownfish', 'Gills', 'Take oxygen from sea water', 'It needs to breathe under water.'], ['squirrel', 'Sharp claws', 'Grip bark to climb trees', 'It lives in the forest.'], ['lion', 'Sandy coloured fur', 'Hides it in dry grass', 'This is called camouflage.']] }] },
    { t: 'Build a food chain', find: ['grass', 'grasshopper', 'bluebird', 'hawk', 'mushroom'], go: 'Discover producers and consumers', brief: 'Build the chains. Start with the producer. Arrows point from the food to the eater.',
      acts: [{ k: 'chain', q: 'Put each living thing in the food chain.', chains: CHAINS },
        { k: 'match', q: 'Match each role to its meaning.', pairs: [['grass', 'Producer', 'Makes its own food from sunlight', 'It is a plant.'], ['grasshopper', 'Primary consumer', 'Eats the producer', 'Primary means first.'], ['bluebird', 'Secondary consumer', 'Eats the primary consumer', 'Secondary means second.'], ['hawk', 'Tertiary consumer', 'Eats the secondary consumer', 'Tertiary means third.'], ['mushroom', 'Decomposer', 'Breaks down dead things', 'It recycles nutrients.']] }] },
    { t: 'Save the ecosystem', find: ['eagle', 'snake'], go: 'Investigate the clues', brief: 'Something has vanished! Use the simulator. Remove one living thing and watch the others.',
      acts: [{ k: 'eco', q: 'Remove different living things and see what happens.' }, { k: 'quiz', qs: [
        Q('All the frogs disappear. What happens to the grasshoppers at first?', ['There are more grasshoppers', 'There are fewer grasshoppers', 'They turn into frogs', 'Nothing changes'], 'Frogs eat grasshoppers. Who will eat them now?', 'Yes! Nothing eats them, so their number goes up.', 'grasshopper'),
        Q('All the grass dies. What happens to the whole food chain?', ['Every animal loses its energy supply', 'Only the eagle is happy', 'The animals make their own food', 'Nothing changes'], 'Where does all the energy in the chain start?', 'Right! Without producers the whole chain collapses.', 'grass')] }] },
    { t: 'Restore the food web', boss: 1, go: 'Face Professor Chaos', brief: 'Chaos broke the last food chain! Build it and prove you understand it.',
      acts: [{ k: 'chain', q: 'Build the chain to break the shield!', chains: [CHAINS[0], CHAINS[2]] }, { k: 'quiz', qs: [
        Q('In a food chain, what do the arrows show?', ['The way energy moves, from the food to the eater', 'Who runs the fastest', 'Which animal is bigger', 'The way animals walk home'], 'Energy starts in the plant.', 'Correct! The arrow means "is eaten by".', 'leaves,caterpillar'),
        Q('Snakes are removed from the grassland chain. What will probably happen?', ['More frogs and hungry eagles', 'Fewer frogs and more eagles', 'More snakes', 'The grass turns blue'], 'Snakes eat frogs. Eagles eat snakes.', 'Yes! Frogs increase, and eagles lose their food.', 'snake'),
        Q('Which living things return nutrients to the soil?', ['Decomposers, such as fungi', 'Eagles', 'Frogs', 'Grasshoppers'], 'They break down dead things.', 'Right! Decomposers recycle nutrients.', 'mushroom')] }] }]
},
/* ================= 6 ================= */
{ name: 'Matter Laboratory', topic: 'States of matter', color: '#4db8ff', gem: 5, badge: ['Matter Master', 'ice'],
  npc: { name: 'Professor Matter', hat: 'goggles', coat: '#eef4ff', trim: '#1cb6e8', skin: '#f6cfae', hair: '#c9ccdd' },
  intro: ['Careful! Chaos has broken the temperature controls in my laboratory.', 'Everything is made of tiny particles. In solids, liquids and gases the particles behave differently.', 'Use the red and blue machines. Cool the water to make ice, or heat it to make a steam lift!'],
  outro: 'The temperature is normal again. What a brilliant scientist you are!',
  recap: ['Solids keep their shape. Liquids flow. Gases spread out to fill their container.', 'Heating can melt a solid or evaporate a liquid.', 'Cooling can condense a gas or freeze a liquid.'],
  cards: {
    ice: ['Ice', 'Solid', ['It keeps its own shape.', 'Its particles are packed close together.', 'The particles vibrate but stay in fixed positions.'], 'solid'],
    stone: ['Stone', 'Solid', ['It is hard and keeps its shape.', 'You cannot pour it or squash it easily.'], 'solid'],
    water: ['Water', 'Liquid', ['It flows and you can pour it.', 'It takes the shape of its container.', 'Its particles are close but can slide past each other.'], 'liquid'],
    milk: ['Milk', 'Liquid', ['It flows, like water.', 'The amount stays the same in any glass.'], 'liquid'],
    balloon: ['Air in a balloon', 'Gas', ['Air spreads out to fill the balloon.', 'Its particles are far apart and move freely.', 'You can squash a gas.'], 'gas'],
    steam: ['Water vapour', 'Gas', ['Water vapour is water as a gas. It is invisible!', 'The white cloud near a kettle is tiny drops of liquid water.'], 'gas'],
    spoon: ['Metal spoon', 'Clue', ['Melting: a solid becomes a liquid when it is heated.', 'Even metal melts if it is hot enough!'], 'solid'],
    drop: ['Water drop', 'Clue', ['Evaporation: a liquid becomes a gas when it warms up.', 'Condensation: a gas cools and becomes a liquid.'], 'liquid'],
    honey: ['Honey', 'Mystery', ['It pours very slowly, but it still flows.', 'So it is a liquid!'], 'liquid']
  },
  missions: [
    { t: 'The three states', find: ['ice', 'stone', 'water', 'milk', 'balloon', 'steam'], go: 'Examine the samples', brief: 'Look inside matter! Visit all three states, then sort the samples.',
      acts: [{ k: 'particles', q: 'Press each button and watch the particles.' }, { k: 'sort', q: 'Sort the samples by their state.', bins: [{ id: 's', t: 'Solids', d: 'Keep their shape' }, { id: 'l', t: 'Liquids', d: 'Flow and can be poured' }, { id: 'g', t: 'Gases', d: 'Spread out to fill space' }], items: [IT('ice', 'Ice', 's', 'It keeps its shape while it is frozen.'), IT('stone', 'Stone', 's', 'It is hard and does not flow.'), IT('water', 'Water', 'l', 'You can pour it.'), IT('milk', 'Milk', 'l', 'You can pour it.'), IT('balloon', 'Air', 'g', 'It spreads out to fill the balloon.'), IT('steam', 'Water vapour', 'g', 'It spreads into the air.')] }] },
    { t: 'Temperature control', find: ['spoon', 'drop'], go: 'Cross the pools and find the clues', brief: 'The controls work again! Use the slider to make all four changes of state.',
      acts: [{ k: 'temp', q: 'Move the slider to change the temperature. Can you make all four changes?' }, { k: 'match', q: 'Match each change of state.', pairs: [['ice', 'Melting', 'Solid changes to liquid', 'Think of ice cream in the sun.'], ['water', 'Freezing', 'Liquid changes to solid', 'Think of making ice cubes.'], ['steam', 'Evaporation', 'Liquid changes to gas', 'Think of a puddle drying up.'], ['drop', 'Condensation', 'Gas changes to liquid', 'Think of drops on a cold window.']] }] },
    { t: 'Mystery substance', find: ['honey'], go: 'Examine the mystery jar', brief: 'Some samples are tricky. Does it keep its shape, flow or spread out?',
      acts: [{ k: 'sort', q: 'What state is each mystery substance at room temperature?', bins: [{ id: 's', t: 'Solid', d: 'Keeps its shape' }, { id: 'l', t: 'Liquid', d: 'Flows' }, { id: 'g', t: 'Gas', d: 'Fills its container' }], items: [IT('honey', 'Honey', 'l', 'It is slow, but it flows.'), IT('wood', 'Wood', 's', 'It keeps its shape.'), IT('balloon', 'Helium in a balloon', 'g', 'It fills the whole balloon.'), IT('oil', 'Cooking oil', 'l', 'You can pour it.'), IT('spoon', 'Metal spoon', 's', 'It is hard and keeps its shape.'), IT('juice', 'Orange juice', 'l', 'It takes the shape of the glass.'), IT('cola', 'Bubbles in a fizzy drink', 'g', 'The bubbles float up and escape into the air.'), IT('butter', 'Butter from the fridge', 's', 'Cold butter keeps its shape. It melts when you heat it.')] }] },
    { t: 'The particle puzzle', boss: 1, go: 'Face Professor Chaos', brief: 'Chaos has scrambled the particles! Set the dials so each jar is correct.',
      acts: [{ k: 'dials', q: 'Set the spacing and movement for each state.' }, { k: 'quiz', qs: [
        Q('A puddle disappears on a sunny day. What happened to the water?', ['It evaporated and became water vapour', 'It melted', 'It froze', 'It was destroyed'], 'The Sun warmed the liquid. What did it change into?', 'Yes! Evaporation turned it into invisible water vapour.', 'sun,water'),
        Q('Drops of water appear on the outside of a cold glass. Why?', ['Water vapour in the air cooled and condensed', 'The glass is leaking', 'The glass is melting', 'The water jumped out'], 'The air around the glass contains water vapour.', 'Right! The vapour cooled and became liquid drops.', 'water'),
        Q('You heat ice, then keep heating the water. What is the order?', ['Solid, liquid, gas', 'Gas, liquid, solid', 'Liquid, solid, gas', 'Solid, gas, liquid'], 'First the ice melts.', 'Correct! It melts first, then it evaporates.', 'ice')] }] }]
},
/* ================= 7 ================= */
{ name: 'Water Cycle Mountain', topic: 'The water cycle', color: '#3d8bff', gem: 6, badge: ['Water Guardian', 'drop'],
  npc: { name: 'Misty, the Water Guardian', hat: 'drop', coat: '#2f7fe0', trim: '#9be7ff', skin: '#a8dcff', hair: '#e8fbff' },
  intro: ['You found me! Chaos stopped the water cycle and trapped me on this beach.', 'Water on Earth is used again and again. It moves from sea to sky to land, and back.', 'Find the sun stone and the sea stone. Then we will ride the warm air up to the clouds!'],
  outro: 'The rivers flow and the rain falls. The water cycle is alive again!',
  recap: ['The Sun heats water. It evaporates and rises as water vapour.', 'High up, the vapour cools and condenses into clouds.', 'Rain, snow or hail falls. Water collects and the cycle starts again.'],
  cards: {
    sun: ['The Sun', 'Energy source', ['The Sun gives heat energy.', 'This energy drives the water cycle.']],
    water: ['The sea', 'Evaporation', ['The Sun heats water in seas and lakes.', 'Some water evaporates. It becomes water vapour, an invisible gas.', 'The salt stays behind in the sea.']],
    cloud: ['Cloud', 'Condensation', ['High up, the air is cold.', 'Water vapour cools and condenses into tiny drops.', 'Millions of tiny drops make a cloud.']],
    rain: ['Rain cloud', 'Precipitation', ['Tiny drops join and get heavier.', 'They fall as rain, snow, sleet or hail.', 'All of these are called precipitation.']],
    lake: ['Mountain lake', 'Collection', ['Water runs downhill in streams and rivers.', 'Some soaks into the ground.', 'It collects in lakes and seas. Then the cycle starts again!']]
  },
  missions: [
    { t: 'Restore the water cycle', find: ['sun', 'water'], go: 'Find the sun stone and the sea stone', brief: 'The machine can restart the cycle. Follow the goals one by one.',
      acts: [{ k: 'cycle', q: 'Use the controls to restart the water cycle.', goals: 'basic' }] },
    { t: 'Control the weather', find: ['cloud', 'rain'], go: 'Ride up and study the clouds', brief: 'Now you control the weather! Use the Sun, the wind and the temperature.',
      acts: [{ k: 'cycle', q: 'Complete each weather challenge.', goals: 'weather' }] },
    { t: 'Arrange the water cycle', find: ['lake'], go: 'Slide down and find the mountain lake', brief: 'Show that you know the cycle. Label the picture, then put the steps in order.',
      acts: [{ k: 'label', ...CYCLE_LABELS }, { k: 'seq', q: 'Put the steps in order. Start with the Sun.', items: [['sun', 'Sun heats the sea'], ['water', 'Water evaporates'], ['cloud', 'Vapour condenses'], ['rain', 'Rain falls'], ['lake', 'Water collects']], hints: ['Where does the heat energy come from?', 'What happens to warm water?', 'What happens when vapour cools?', 'What falls from heavy clouds?', 'Where does the rain go?'] }] },
    { t: 'The last storm', boss: 1, go: 'Face Professor Chaos', brief: 'Chaos wants to stop the rain forever! Explain the science to beat him.',
      acts: [{ k: 'blanks', q: 'Explain how rain forms.', text: 'The {Sun|It shines in the sky.} heats water in the sea. The water {evaporates|It changes from a liquid to a gas.} and rises as water vapour. High up, the vapour {cools|It is cold up there.} and {condenses|It changes from a gas to a liquid.} into tiny drops. The drops join together, get {heavy|Not light!} and fall as {rain|You need an umbrella.}.', extra: ['melts', 'Moon'] }, { k: 'quiz', qs: [
        Q('Sea water is salty. Why is rain not salty?', ['Only the water evaporates. The salt stays behind.', 'Clouds eat the salt', 'Rain comes from rivers only', 'The wind blows the salt off'], 'What is left when salty water dries up?', 'Yes! The salt stays in the sea.', 'water'),
        Q('What would happen with no heat from the Sun?', ['Very little water would evaporate, so there would be little rain', 'It would rain more', 'The sea would boil', 'Nothing would change'], 'What starts the water cycle?', 'Right! The Sun drives the water cycle.', 'sun'),
        Q('It is very cold on the mountain top. What falls from the cloud?', ['Snow', 'Steam', 'Warm rain', 'Sand'], 'What is frozen precipitation?', 'Yes! Snow is precipitation too.', 'lake')] }] }]
},
/* ================= 8 ================= */
{ name: 'Sound City', topic: 'Sound', color: '#b65cff', gem: 7, badge: ['Sound Engineer', 'guitar'],
  npc: { name: 'Echo, the Sound Engineer', hat: 'phones', coat: '#6d3bd6', trim: '#ffd23f', skin: '#7a4a2e', hair: '#1a0f2e' },
  intro: ['Finally, someone to talk to! Chaos has stolen all the sounds of my city.', 'Every sound starts with a vibration. To vibrate means to move back and forth very fast.', 'Find five silent instruments and play them. Bounce on the drums to jump really high!'],
  outro: 'Listen! Music! The whole city is singing for you!',
  recap: ['Sounds are made when objects vibrate.', 'Big vibrations make loud sounds. Fast vibrations make high sounds.', 'Sound travels through solids, liquids and gases, but not through empty space.'],
  cards: {
    drum: ['Drum', 'The skin vibrates', ['Hit the drum and its skin vibrates.', 'The skin makes the air vibrate.', 'Hit it harder to make it louder.']],
    guitar: ['Guitar', 'The strings vibrate', ['Pluck a string and it vibrates.', 'Short, tight strings make high sounds.']],
    bell: ['Bell', 'The metal vibrates', ['Hit the bell and the metal vibrates.', 'Touch it and the vibration stops. So does the sound!']],
    speaker: ['Speaker', 'The cone vibrates', ['Electricity moves the cone in and out.', 'The moving cone pushes the air.']],
    band: ['Rubber band', 'The band vibrates', ['Stretch it and pluck it.', 'You can see it vibrate. It looks blurry!']],
    flute: ['Flute', 'The air vibrates', ['When you blow, the air inside vibrates.', 'A shorter column of air makes a higher sound.']],
    ear: ['Ear', 'How we hear', ['Vibrations travel through the air to your ear.', 'Your eardrum vibrates too.', 'Nerves send a message to your brain.']],
    wood: ['Wooden table', 'Sound in solids', ['Put your ear on a table and tap it gently.', 'Sound travels very well through solids.']],
    moon: ['The Moon', 'No sound here!', ['There is almost no air on the Moon.', 'Sound needs particles to travel, so space is silent.']]
  },
  missions: [
    { t: 'Sound detective', find: ['drum', 'guitar', 'bell', 'speaker', 'band'], go: 'Play the silent instruments', brief: 'You woke the instruments! Now show how the sound gets from the drum to your brain.',
      acts: [{ k: 'seq', q: 'How do we hear a drum? Put the steps in order.', items: [['drum', 'You hit the drum'], ['band', 'The skin vibrates'], ['speaker', 'The air vibrates'], ['ear', 'The eardrum vibrates'], ['star', 'The brain hears it']], hints: ['Something must start the sound.', 'What does the drum do when you hit it?', 'What is between the drum and your ear?', 'Where do the vibrations arrive?', 'The last step is a message.'] },
        { k: 'quiz', qs: [Q('A bell is ringing. You hold it tightly and the sound stops. Why?', ['You stopped the vibrations', 'You made it too hot', 'You pushed the sound away', 'The bell is broken'], 'What must the metal do to make a sound?', 'Yes! No vibration means no sound.', 'bell')] }] },
    { t: 'Vibration laboratory', find: ['flute', 'ear'], go: 'Find the flute and the giant ear', brief: 'Let us see vibrations! Change the strength and the length, then play.',
      acts: [{ k: 'vibe', q: 'Change the controls and play. Complete each sound goal.' }] },
    { t: 'Sound and distance', find: ['wood', 'moon'], go: 'Find out where sound can travel', brief: 'Send a sound through a solid, a liquid, a gas and empty space. Watch the particles!',
      acts: [{ k: 'medium', q: 'Send a sound through each material.' }, { k: 'quiz', qs: [
        Q('Through which material does sound travel fastest?', ['A solid, such as steel', 'A liquid, such as water', 'A gas, such as air', 'Empty space'], 'In which state are the particles closest together?', 'Right! Close particles pass vibrations on quickly.', 'spoon'),
        Q('You walk away from a loud speaker. What happens to the sound?', ['It gets quieter', 'It gets louder', 'It gets higher', 'It stays the same'], 'The vibrations spread out as they travel.', 'Yes! Sound gets fainter as you move away.', 'speaker')] }] },
    { t: 'The silent concert', boss: 1, go: 'Face Professor Chaos', brief: 'Chaos wants silence! Tell him what vibrates in each instrument.',
      acts: [{ k: 'match', q: 'Which part vibrates to make the sound?', pairs: [['drum', 'Drum', 'The stretched skin', 'You hit this part.'], ['guitar', 'Guitar', 'The strings', 'You pluck these.'], ['flute', 'Flute', 'The air inside the tube', 'You blow into it.'], ['speaker', 'Speaker', 'The cone', 'It moves in and out.'], ['bell', 'Bell', 'The metal sides', 'It is made of this material.'], ['band', 'Rubber band', 'The stretched rubber', 'It looks blurry when you pluck it.']] },
        { k: 'quiz', qs: [
          Q('How do you make a drum sound louder?', ['Hit it harder to make bigger vibrations', 'Hit it more gently', 'Whisper to it', 'Paint it red'], 'Loud sounds have big vibrations.', 'Yes! More energy makes bigger vibrations.', 'drum'),
          Q('Which string makes the highest sound?', ['A short, tight string', 'A long, loose string', 'A thick, loose string', 'All strings are the same'], 'High sounds come from fast vibrations.', 'Right! Short, tight strings vibrate fast.', 'guitar'),
          Q('Two astronauts are outside in space. Why can they not hear each other shout?', ['There is no air to carry the vibrations', 'It is too dark', 'They are too cold', 'Their voices are too high'], 'Sound needs particles to travel.', 'Correct! Sound cannot travel through empty space.', 'moon')] }] }]
},
/* ================= 9 ================= */
{ name: 'Light Kingdom', topic: 'Light', color: '#ffd23f', gem: 8, badge: ['Light Wizard', 'bulb'],
  npc: { name: 'Lumo the Light Wizard', hat: 'wizard', coat: '#4a2fb0', trim: '#ffd23f', skin: '#f3c19b', hair: '#f4f4ff' },
  intro: ['Who is there? Come closer, I can hardly see you! Chaos has stolen our light.', 'We see things when light enters our eyes. Without light, we see nothing.', 'Find the light sources in the caves. Each one will brighten the kingdom!'],
  outro: 'Light fills the kingdom! You have found the last crystal!',
  recap: ['Luminous objects make their own light. The Moon only reflects it.', 'Light travels in straight lines. Mirrors reflect it. Opaque objects make shadows.', 'Transparent lets nearly all light through, translucent lets some through, opaque lets none through.'],
  cards: {
    sun: ['The Sun', 'Luminous', ['The Sun is our main source of light.', 'Never look straight at the Sun. It can hurt your eyes.']],
    star: ['Star', 'Luminous', ['Stars make their own light.', 'They look small because they are very far away.', 'The Sun is a star!']],
    fire: ['Fire', 'Luminous', ['Flames give out light and heat.', 'People used fire to see at night.']],
    bulb: ['Light bulb', 'Luminous', ['Electricity makes the bulb glow.', 'It is a man-made light source.']],
    torch: ['Torch', 'Luminous', ['A torch uses a battery.', 'Its light travels in a straight beam.']],
    moon: ['The Moon', 'Not luminous!', ['The Moon does not make light.', 'It reflects light from the Sun.']],
    mirror: ['Mirror', 'Reflector', ['A mirror is smooth and shiny.', 'Light bounces off it. This is called reflection.', 'A mirror is not a light source.']],
    book: ['Book', 'Shadow maker', ['Light cannot pass through a book.', 'A dark shadow forms behind it.', 'Light travels in straight lines, so it cannot bend around the book.']],
    glass: ['Clear glass', 'Transparent', ['Nearly all light passes through.', 'You can see clearly through it.']],
    frosted: ['Frosted glass', 'Translucent', ['Some light passes through, but it scatters.', 'You see only blurry shapes.']],
    wood: ['Wooden board', 'Opaque', ['No light passes through.', 'It makes a dark shadow.']],
    plastic: ['Clear plastic', 'Transparent', ['Nearly all light passes through.', 'Some windows are made of it.']],
    cardboard: ['Cardboard', 'Opaque', ['No light passes through.', 'You cannot see through it.']]
  },
  missions: [
    { t: 'Sources of light', find: ['sun', 'star', 'fire', 'bulb', 'torch', 'moon'], go: 'Light up the caves', brief: 'It is brighter already! Which objects make their own light?',
      acts: [{ k: 'sort', q: 'Does it make its own light?', bins: [{ id: 'y', t: 'Luminous', d: 'Makes its own light' }, { id: 'n', t: 'Non-luminous', d: 'Does not make light' }], items: [IT('sun', 'Sun', 'y', 'It is our biggest light source.'), IT('star', 'Star', 'y', 'It is a distant sun.'), IT('fire', 'Fire', 'y', 'Flames glow.'), IT('bulb', 'Light bulb (on)', 'y', 'Electricity makes it glow.'), IT('torch', 'Torch (on)', 'y', 'It shines a beam.'), IT('moon', 'Moon', 'n', 'It only reflects light from the Sun.'), IT('mirror', 'Mirror', 'n', 'It only reflects light.'), IT('book', 'Book', 'n', 'You cannot read it in the dark!'), IT('spoon', 'Shiny spoon', 'n', 'It is shiny because it reflects light.')] }] },
    { t: 'Reflection laboratory', find: ['mirror', 'book'], go: 'Find the mirror and the shadow maker', brief: 'Light travels in straight lines. Turn the mirrors to send the beam to the crystal.',
      acts: [{ k: 'mirrors', q: 'Click a mirror to turn it. Guide the light to the crystal.', maps: [['S...a..', '.......', '....b.T', '.......'], ['S..a...', '.#.....', '...b.c.', '...#...', 'T....d.']] }, { k: 'shadow', q: 'Move the torch. What happens to the shadow?' }] },
    { t: 'See through it?', find: ['glass', 'frosted', 'wood', 'plastic', 'cardboard'], go: 'Discover five materials', brief: 'Put each material in front of the light and read the meter.',
      acts: [{ k: 'meter', q: 'Test every material. How much light passes through?' }, { k: 'sort', q: 'Sort the materials.', bins: [{ id: 't', t: 'Transparent', d: 'Nearly all light passes. See clearly.' }, { id: 'l', t: 'Translucent', d: 'Some light passes. See blurry shapes.' }, { id: 'o', t: 'Opaque', d: 'No light passes. Makes a dark shadow.' }], items: [IT('glass', 'Clear glass', 't', 'You can see clearly through it.'), IT('plastic', 'Clear plastic', 't', 'You can see clearly through it.'), IT('frosted', 'Frosted glass', 'l', 'You can only see blurry shapes.'), IT('wood', 'Wooden board', 'o', 'No light comes through.'), IT('cardboard', 'Cardboard', 'o', 'No light comes through.')] }] },
    { t: 'The maze of light', boss: 1, go: 'Face Professor Chaos', brief: 'The last test! Turn the mirrors and choose the right material for the gap.',
      acts: [{ k: 'mirrors', q: 'Turn the mirrors. Then choose a material for the gap (?) so that all the light passes.', maps: [['S..a....', '.#...#..', 'c..b..#.', '.....#..', 'd..?...T'], ['S....a..', '..#.....', '.c.?.b..', '....#...', '.d...e..', '...#....', 'T....f..']] }, { k: 'quiz', qs: [
        Q('Why can we see the Moon?', ['It reflects light from the Sun', 'It is a giant bulb', 'It is on fire', 'It makes its own light'], 'The Moon is not luminous.', 'Yes! Sunlight bounces off the Moon to our eyes.', 'moon'),
        Q('Why does a shadow form behind a book?', ['Light travels in straight lines and the book blocks it', 'The book makes darkness', 'Light bends around the book', 'The book is tired'], 'Can light go through or around an opaque object?', 'Right! Opaque objects block light.', 'book')] }] }]
},
/* ================= Final examination ================= */
{ name: 'The Ultimate Science Challenge', topic: 'Final examination', color: '#b48cff', gem: 9, exam: 1, badge: ['Science Master', 'crystal'],
  npc: { name: 'The Guardian of Knowledge', hat: 'crown', coat: '#7a4dff', trim: '#ffd23f', skin: '#e0a878', hair: '#f4f4ff' },
  intro: ['Welcome to the Sky Fortress, explorer. You carry all nine crystals!', 'There are nine doors here, one for each topic. Each door has a short test.', 'This is an examination, so there are no hints. Only your first answer scores. Good luck!'],
  outro: 'You have opened every door. Touch the great crystal to see your result!', recap: [], cards: {},
  missions: [
    { t: 'Classification', acts: [{ k: 'sort', q: 'Classify these living things.', bins: ANIMAL_BINS, items: [IT('bat', 'Bat', 'mam'), IT('penguin', 'Penguin', 'bird'), IT('goldfish', 'Goldfish', 'fish'), IT('tortoise', 'Tortoise', 'rep'), IT('newt', 'Newt', 'amp'), IT('spider', 'Spider', 'inv')] }, { k: 'quiz', qs: [Q('An animal has a backbone, dry scaly skin and lays eggs on land. What is it?', ['A reptile', 'An amphibian', 'A fish', 'An invertebrate'], '', 'Dry, scaly skin tells you it is a reptile.'), Q('Which plant does NOT have flowers?', ['Fern', 'Rose', 'Apple tree', 'Sunflower'], '', 'Ferns make spores, not flowers.')] }] },
    { t: 'Digestion', acts: [{ k: 'seq', q: 'Put the organs in the correct order.', items: ORGAN_SEQ.slice(0, 6) }, { k: 'quiz', qs: [Q('Where do most nutrients pass into the blood?', ['Small intestine', 'Stomach', 'Large intestine', 'Mouth'], '', 'Villi in the small intestine absorb nutrients.', 'villi'), Q('A person’s large intestine is not working well. What problem is likely?', ['Too much water is lost in the waste', 'They cannot chew', 'Food cannot reach the stomach', 'Their teeth hurt'], '', 'The large intestine takes water back.')] }] },
    { t: 'Teeth', acts: [{ k: 'match', q: 'Match each tooth to its job.', pairs: [['incisor', 'Incisor', 'Cuts'], ['canine', 'Canine', 'Tears'], ['premolar', 'Premolar', 'Crushes'], ['molar', 'Molar', 'Grinds']] }, { k: 'quiz', qs: [Q('A skull has wide, flat teeth and no sharp canines. What did the animal probably eat?', ['Plants', 'Meat', 'Fish', 'Other skulls'], '', 'Wide, flat teeth grind plants.'), Q('Why is sugar bad for teeth?', ['Bacteria turn sugar into acid that damages enamel', 'Sugar is too cold', 'Sugar makes teeth grow', 'Sugar is too sharp'], '', 'The acid makes holes called cavities.', 'lollipop')] }] },
    { t: 'Nutrition', acts: [{ k: 'sort', q: 'Which food group is it?', bins: [{ id: 'carb', t: 'Carbohydrates', d: '' }, { id: 'pro', t: 'Protein', d: '' }, { id: 'veg', t: 'Fruit and vegetables', d: '' }, { id: 'dairy', t: 'Dairy', d: '' }], items: ['bread', 'egg', 'carrot', 'cheese', 'pasta', 'beans'].map(f => IT(f, FOODS[f][0], FOODS[f][1])) }, { k: 'quiz', qs: [Q('Tom broke his arm. Which foods give him calcium for his bones?', ['Milk and cheese', 'Cola and sweets', 'Rice and pasta', 'Oil and crisps'], '', 'Dairy foods have lots of calcium.'), Q('A lunch has pasta, bread and rice. How could you balance it best?', ['Swap some for chicken and vegetables', 'Add more bread', 'Add a fizzy drink', 'Add cake'], '', 'It had only carbohydrates. It needed protein and vitamins.', 'pasta,bread,rice')] }] },
    { t: 'Food chains', acts: [{ k: 'chain', q: 'Build this food chain.', chains: [CHAINS[1]] }, { k: 'quiz', qs: [Q('In the chain leaves → caterpillar → bird → hawk, which is the producer?', ['Leaves', 'Caterpillar', 'Bird', 'Hawk'], '', 'Plants are producers.'), Q('A disease kills most of the caterpillars. What happens next?', ['More leaves, but fewer birds', 'Fewer leaves and more birds', 'More hawks', 'Nothing changes'], '', 'Nothing eats the leaves, and the birds lose their food.', 'caterpillar')] }] },
    { t: 'States of matter', acts: [{ k: 'match', q: 'Match each state to its particles.', pairs: [['ice', 'Solid', 'Packed close, in fixed positions'], ['water', 'Liquid', 'Close together, but can slide past each other'], ['balloon', 'Gas', 'Far apart and move freely']] }, { k: 'quiz', qs: [Q('Your breath makes drops on a cold window. Which change is this?', ['Condensation', 'Evaporation', 'Melting', 'Freezing'], '', 'Gas cooled and became a liquid.'), Q('Wet clothes dry on a washing line. Which weather dries them fastest?', ['Warm and windy', 'Cold and still', 'Foggy', 'Snowy'], '', 'Heat and wind speed up evaporation.', 'sun')] }] },
    { t: 'The water cycle', acts: [{ k: 'label', ...CYCLE_LABELS, q: 'Label the water cycle.' }, { k: 'quiz', qs: [Q('Which list is in the correct order?', ['Evaporation, condensation, precipitation, collection', 'Precipitation, evaporation, collection, condensation', 'Condensation, evaporation, collection, precipitation', 'Collection, precipitation, condensation, evaporation'], '', 'Water goes up, makes clouds, falls, then collects.')] }] },
    { t: 'Sound', acts: [{ k: 'match', q: 'Which part vibrates?', pairs: [['drum', 'Drum', 'Skin'], ['guitar', 'Guitar', 'Strings'], ['flute', 'Flute', 'Air inside'], ['speaker', 'Speaker', 'Cone']] }, { k: 'quiz', qs: [Q('You pluck a string gently, then strongly. What changes?', ['The sound gets louder', 'The sound gets higher', 'The sound stops', 'Nothing'], '', 'Bigger vibrations make louder sounds.', 'guitar'), Q('Whales can hear each other from far away. What does this show?', ['Sound travels through water', 'Whales have good eyes', 'Sound only travels in air', 'Water is a gas'], '', 'Sound travels through liquids too.')] }] },
    { t: 'Light', acts: [{ k: 'sort', q: 'How much light passes through?', bins: [{ id: 't', t: 'Transparent', d: '' }, { id: 'l', t: 'Translucent', d: '' }, { id: 'o', t: 'Opaque', d: '' }], items: [IT('glass', 'Clear glass', 't'), IT('frosted', 'Frosted glass', 'l'), IT('wood', 'Wooden board', 'o'), IT('cardboard', 'Cardboard', 'o'), IT('plastic', 'Clear plastic', 't')] }, { k: 'mirrors', q: 'Turn the mirrors to guide the light to the crystal.', maps: [['S...a..', '..#....', 'T...b..']] }, { k: 'quiz', qs: [Q('You move a torch closer to a toy. What happens to the shadow?', ['It gets bigger', 'It gets smaller', 'It disappears', 'It turns blue'], '', 'The toy blocks more of the light when the torch is close.', 'torch')] }] }]
}];
WORLDS.forEach((w, i) => w.id = i);

/* ---------- 4. PUZZLES & LABS ---------- */
const PRAISE = ['Brilliant!', 'Great thinking!', 'Yes, that is right!', 'Super science!', 'You got it!', 'Excellent!'];
/* An animated canvas. It stops by itself when the puzzle closes. */
function mkCanvas(parent, w, h, draw) {
  const cv = document.createElement('canvas'), k = Math.min(2, window.devicePixelRatio || 1);
  cv.width = w * k; cv.height = h * k; cv.style.aspectRatio = `${w}/${h}`; parent.prepend(cv);
  const c = cv.getContext('2d'); let last = performance.now(), t = 0, seen = false;
  (function loop(now) {
    if (cv.isConnected) seen = true; else if (seen) return;
    const dt = clamp((now - last) / 1000, 0, .05); last = now; t += dt;
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); draw(c, t, dt); requestAnimationFrame(loop);
  })(last);
  cv.at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * w, (e.clientY - r.top) / r.height * h]; };
  return cv;
}
const picHtml = s => !s ? '' : `<div class="pic">${s.split(',').map(n => n.startsWith('person') ? `<canvas class="pp" width="200" height="216" style="height:108px" data-p="${n.slice(7)}"></canvas>` : spr(n)).join('')}</div>`;
const CITIZENS = [{ skin: '#b87a4b', hair: '#1a1010', coat: '#e0474c', trim: '#fff', hat: '' }, { skin: '#f3c19b', hair: '#d98b2b', coat: '#57c6a5', trim: '#fff', hat: 'long' }, { skin: '#6e4327', hair: '#150c08', coat: '#ffb92e', trim: '#fff', hat: '' }, { skin: '#e0a878', hair: '#4a2412', coat: '#b65cff', trim: '#fff', hat: 'long' }];
const paintPeople = r => $$('.pp', r).forEach(cv => bust(cv, CITIZENS[+cv.dataset.p], 0));

/* Drag and drop for mouse, touch and keyboard. You can also tap an item, then tap a box. */
function dnd(root, onDrop, onTap) {
  let sel = null;
  const select = d => { if (sel) sel.classList.remove('sel'); sel = d; if (d) { d.classList.add('sel'); SFX.click(); } };
  root.addEventListener('pointerdown', e => {
    const d = e.target.closest('.drag:not(.set)');
    if (!d) { const z = e.target.closest('.drop'); if (z && sel) { const s = sel; select(null); onDrop(s, z); } return; }
    e.preventDefault(); audio(); d.focus({ preventScroll: true });
    const x0 = e.clientX, y0 = e.clientY, r = d.getBoundingClientRect(); let ghost = null, hot = null;
    const move = ev => {
      if (!ghost) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 7) return; select(null); ghost = d.cloneNode(true); ghost.classList.add('fly'); ghost.style.width = r.width + 'px'; document.body.append(ghost); d.style.opacity = .3; SFX.click(); }
      ghost.style.left = r.left + ev.clientX - x0 + 'px'; ghost.style.top = r.top + ev.clientY - y0 + 'px';
      const u = document.elementFromPoint(ev.clientX, ev.clientY), z = u && u.closest('.drop');
      if (z !== hot) { if (hot) hot.classList.remove('hot'); hot = z; if (z) z.classList.add('hot'); }
    };
    const up = ev => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if (hot) hot.classList.remove('hot'); d.style.opacity = '';
      if (ghost) { ghost.remove(); if (hot && ev.type === 'pointerup') onDrop(d, hot); } else tap(d);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  const tap = d => { if (onTap && onTap(d)) return; select(sel === d ? null : d); };
  root.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const d = e.target.closest('.drag:not(.set)'), z = e.target.closest('.drop');
    if (d) { e.preventDefault(); tap(d); } else if (z && sel) { e.preventDefault(); const s = sel; select(null); onDrop(s, z); }
  });
}
const chip = (z, t, s, h, extra = '') => `<button class="drag ${s ? 'pic' : ''}" data-z="${esc(z)}" data-h="${esc(h || '')}" ${extra}>${s ? spr(s) : ''}${t}</button>`;
const hole = (z, h = '') => `<span class="hole drop" tabindex="0" data-z="${esc(z)}" data-h="${esc(h)}">?</span>`;

/* A board is any puzzle where every item (data-z) belongs in the box with the same data-z */
function board(cx, el, n, opt = {}) {
  let left = n;
  const put = (d, z) => { d.classList.add('set'); d.tabIndex = -1; const box = $('.in', z) || z; if (box === z) z.textContent = ''; box.append(d); left--; if (!left) opt.done ? opt.done() : cx.done(); };
  const target = d => $$('.drop', el).find(z => z.dataset.z === d.dataset.z && !(z.matches('.hole') && $('.set', z)));
  dnd(el, (d, z) => {
    if (z.matches('.hole') && $('.set', z)) return;
    if (z.dataset.z === d.dataset.z) { const ok = !d.dataset.miss; put(d, z); cx.right(ok); return; }
    d.dataset.miss = +(d.dataset.miss || 0) + 1;
    if (cx.exam) { const t = target(d); if (t) { cx.unit(false); cx.say('Answer saved. Keep going!'); SFX.click(); put(d, t); return; } cx.say('That one does not belong here. Try another.'); return; }
    d.classList.remove('no'); void d.offsetWidth; d.classList.add('no');
    cx.wrong((opt.zoneHint ? z.dataset.h : d.dataset.h) || 'Look carefully and try another place.');
    if (d.dataset.miss >= 3) { const t = target(d); if (t) { t.classList.add('hot'); setTimeout(() => t.classList.remove('hot'), 1600); cx.say('Look for the glowing box.', 'bad'); } }
  }, opt.tap && (d => { opt.tap(d); return false; }));
}

const unitsOf = a => ({ sort: () => a.items.length, match: () => a.pairs.length, seq: () => a.items.length, label: () => a.labels.length, quiz: () => a.qs.length, blanks: () => a.text.match(/\{/g).length, chain: () => a.chains.reduce((n, c) => n + c.items.length, 0), key: () => a.items.length, digest: () => 6, chew: () => a.rounds.length, cycle: () => 4, vibe: () => 5, mirrors: () => a.maps.length, dials: () => 3, shadow: () => 2, temp: () => 4 }[a.k] || (() => 1))();

const ACT = {
  sort(el, a, cx) {
    el.innerHTML = `<div class="bins">${a.bins.map(b => `<div class="bin drop" tabindex="0" data-z="${b.id}"><b>${b.t}</b><small>${b.d}</small><div class="in"></div></div>`).join('')}</div><div class="tray">${shuffle(a.items).map(i => chip(i.b, i.t, i.s, i.h)).join('')}</div>`;
    board(cx, el, a.items.length, { tap: d => { if (!cx.exam && d.dataset.h) cx.say('Clue: ' + d.dataset.h); } });
  },
  match(el, a, cx) {
    el.innerHTML = `<div class="pairs">${shuffle(a.pairs).map(p => `<div class="pair drop" tabindex="0" data-z="${esc(p[1])}"><div class="in hole" style="pointer-events:none"></div><span>${p[2]}</span></div>`).join('')}</div><div class="tray">${shuffle(a.pairs).map(p => chip(p[1], p[1], p[0], p[3])).join('')}</div>`;
    board(cx, el, a.pairs.length);
  },
  seq(el, a, cx) {
    el.innerHTML = `<div class="seq">${a.items.map((i, n) => (n ? '<i>→</i>' : '') + `<span class="hole drop" tabindex="0" data-z="${i[1]}" data-h="${esc((a.hints || [])[n] || '')}">${n + 1}</span>`).join('')}</div><div class="tray">${shuffle(a.items).map(i => chip(i[1], i[1], i[0] || 'rectum')).join('')}</div>`;
    board(cx, el, a.items.length, { zoneHint: 1 });
  },
  label(el, a, cx) {
    el.innerHTML = `<div class="${a.side ? 'split' : ''}"><div class="lab" style="--w:${a.w}">${SVGS[a.svg]()}${a.labels.map(l => `<span class="hole drop" tabindex="0" data-z="${l.id}" data-h="${esc(l.h)}" style="left:${l.x}%;top:${l.y}%">?</span>`).join('')}</div><div class="tray" ${a.side ? '' : 'style="margin-top:10px"'}>${shuffle(a.labels).map(l => chip(l.id, l.t)).join('')}</div></div>`;
    if (a.info) el.addEventListener('click', e => { const i = e.target.closest('[data-info]'); if (i) { cx.say(a.info[i.dataset.info]); SFX.open(); } });
    board(cx, el, a.labels.length, { zoneHint: 1 });
  },
  blanks(el, a, cx) {
    const words = [];
    const html = a.text.replace(/\{([^|}]+)\|([^}]+)\}/g, (_, w, h) => { words.push(w); return hole(w, h); });
    el.innerHTML = `<div class="story">${html}</div><div class="tray">${shuffle([...words, ...a.extra]).map(w => chip(w, w)).join('')}</div>`;
    board(cx, el, words.length, { zoneHint: 1 });
  },
  quiz(el, a, cx) {
    let i = 0;
    const show = () => {
      const q = a.qs[i]; let miss = 0;
      el.innerHTML = `<div class="quiz">${picHtml(q.s)}<h3>${q.q}</h3><div class="opts">${shuffle(q.o.map((t, n) => [t, n])).map(([t, n]) => `<button class="opt" data-n="${n}">${t}</button>`).join('')}</div></div>`;
      paintPeople(el);
      if (i) cx.say('Here is the next question.');
      $$('.opt', el).forEach(b => b.onclick = () => {
        const ok = b.dataset.n === '0';
        if (!ok && !cx.exam) { b.classList.add('no'); b.disabled = true; miss++; cx.wrong(q.h); return; }
        $$('.opt', el).forEach(o => { o.disabled = true; if (o.dataset.n === '0') o.classList.add('ok'); }); if (!ok) b.classList.add('no');
        if (ok) cx.right(!miss, q.w); else { cx.unit(false); SFX.click(); cx.say('Not this time. ' + q.w); }
        i++; if (i < a.qs.length) cx.next('Next question', show); else cx.done();
      });
    };
    show();
  },
  /* A yes / no classification key */
  key(el, a, cx) {
    const K = [['Does it have a backbone?', 'inv', 0], ['Does it have fur or hair?', 'mam', 1], ['Does it have feathers?', 'bird', 1], ['Does it breathe with gills all its life?', 'fish', 1], ['Does it have dry, scaly skin?', 'rep', 1]];
    const NAME = { inv: 'Invertebrate', mam: 'Mammal', bird: 'Bird', fish: 'Fish', rep: 'Reptile', amp: 'Amphibian' };
    let n = 0, s = 0, miss = 0, path = [];
    const show = end => {
      const [sp, name, grp, clue] = a.items[n];
      el.innerHTML = `<div class="split"><div class="quiz"><h3>${end ? `The ${name.toLowerCase()} is ${'aeiou'.includes(NAME[grp][0].toLowerCase()) ? 'an' : 'a'} ${NAME[grp].toLowerCase()}!` : K[s][0]}</h3>${end ? '' : '<div class="row mid"><button class="btn" data-a="1">Yes</button><button class="btn alt" data-a="0">No</button></div>'}<div class="groups">${path.map(p => `<span class="on">${p}</span>`).join('')}</div></div><div class="box" style="text-align:center"><div style="height:130px">${spr(sp)}</div><h3>${name}</h3><p style="margin-top:6px">${clue}</p></div></div>`;
      $$('[data-a]', el).forEach(b => b.onclick = () => {
        const order = ['inv', 'mam', 'bird', 'fish', 'rep', 'amp'], at = order.indexOf(grp);
        const truth = s === 0 ? grp !== 'inv' : at === s, yes = b.dataset.a === '1';
        if (yes !== truth) { miss++; cx.wrong('Read the card about the animal again.'); return; }
        path.push(K[s][0].replace(/^Does it (have|breathe) /, '').replace('?', '') + ': ' + (yes ? 'yes' : 'no'));
        const stop = (s === 0 && !yes) || (s > 0 && yes) || (s === 4);
        if (!stop) { s++; SFX.open(); show(); return; }
        show(true); cx.right(!miss, `The key works. It is ${'aeiou'.includes(NAME[grp][0].toLowerCase()) ? 'an' : 'a'} ${NAME[grp].toLowerCase()}!`);
        n++; s = 0; miss = 0; path = []; if (n < a.items.length) cx.next('Next animal', () => { cx.say('Start the key again for this animal.'); show(); }); else cx.done();
      });
    };
    show();
  },
  /* Watch food change at each organ */
  digest(el, a, cx) {
    const ST = [['Mouth', 'Chew the food with teeth and mix in saliva', ['Absorb nutrients', 'Take back water'], 'What do your teeth do?', 'The food is now a soft, wet ball.'],
      ['Oesophagus', 'Squeeze the food down with muscles', ['Chew the food again', 'Add strong acid'], 'This is a pipe. The food must move along it.', 'Muscles push the food ball down. It works even upside down!'],
      ['Stomach', 'Churn the food with digestive juices', ['Store it for a week', 'Turn it into air'], 'It is a strong bag full of juices.', 'The food is now a thick soup.'],
      ['Small intestine', 'Absorb nutrients into the blood', ['Chew the soup', 'Make saliva'], 'Look at the villi and the blood vessel.', 'Golden nutrients pass through the villi into the blood.'],
      ['Large intestine', 'Take water back into the body', ['Bite the leftovers', 'Add sugar'], 'The leftovers are still very wet.', 'The body keeps the water. The waste becomes solid.'],
      ['Rectum and anus', 'Store the waste, then push it out', ['Send it back to the mouth', 'Absorb nutrients'], 'The body does not need this part.', 'The waste leaves the body. The journey is complete!']];
    let s = 0, go = 0, miss = 0;
    el.innerHTML = '<div class="lab2"><div class="ctl"></div></div>';
    const dots = Array.from({ length: 26 }, (_, i) => ({ a: hash(i) * TAU, r: 20 + hash(i + 40) * 90, o: hash(i + 80) }));
    mkCanvas($('.lab2', el), 640, 380, (c, t, dt) => {
      if (go) go += dt; const g = go; c.fillStyle = ['#8d2440', '#a3344f', '#b8465a', '#c25a63', '#8a4468', '#7a3d60'][s]; c.fillRect(0, 0, 640, 380);
      const flesh = '#f59aa6';
      if (s === 0) {
        const j = g ? Math.abs(Math.sin(g * 7)) * 46 : 46; blob(c, 320, 356, 250, 46, '#ff8fa3');
        for (let i = 0; i < 7; i++) { rr(c, 110 + i * 61, 40 + 46 - j, 54, 84, 14, '#fff'); rr(c, 110 + i * 61, 250 - 46 + j, 54, 84, 14, '#f2f5ff'); }
        const n = g ? Math.min(14, 1 + g * 5 | 0) : 1; for (let i = 0; i < n; i++) blob(c, n === 1 ? 320 : 180 + i * 22, 192 + hash(i) * 20 - 10, n === 1 ? 46 : 13, n === 1 ? 38 : 11, i % 2 ? '#fff1c9' : '#e63946');
        if (g) for (let i = 0; i < 8; i++) blob(c, 150 + i * 46, 90 + (g * 120 + i * 37) % 170, 5, 7, '#bfe9ff');
      } else if (s === 1) {
        const y = g ? 20 + (g * 95) % 360 : 40; c.fillStyle = flesh; c.beginPath(); c.moveTo(150, 0);
        for (let i = 0; i <= 380; i += 8) c.lineTo(262 - 34 * Math.exp(-(((i - y) / 40) ** 2)) + 26 * Math.exp(-(((i - y + 66) / 26) ** 2)), i); c.lineTo(150, 380); c.fill(); c.beginPath(); c.moveTo(490, 0);
        for (let i = 0; i <= 380; i += 8) c.lineTo(378 + 34 * Math.exp(-(((i - y) / 40) ** 2)) - 26 * Math.exp(-(((i - y + 66) / 26) ** 2)), i); c.lineTo(490, 380); c.fill(); blob(c, 320, y, 46, 38, '#d98b4a'); label(c, 'Muscles squeeze here', 320, clamp(y - 74, 22, 330), 17);
      } else if (s === 2) {
        blob(c, 320, 190, 250 + Math.sin(t * 3) * (g ? 16 : 3), 160 + Math.cos(t * 3) * (g ? 14 : 3), flesh); blob(c, 320, 205, 212, 122, '#8d2440'); blob(c, 320, 232, 196, 92, '#f2cf5b');
        dots.forEach((d, i) => { if (g) d.a += dt * (1.6 + d.o); const r = clamp(13 - g * 2.5, 4, 13); blob(c, 320 + Math.cos(d.a) * d.r * 1.8, 232 + Math.sin(d.a) * d.r * .72, r, r, i % 2 ? '#d98b4a' : '#b5653a'); if (g) blob(c, 160 + i * 13, 310 - (t * 60 + i * 41) % 150, 4, 4, '#fff8'); });
      } else if (s === 3) {
        c.fillStyle = '#e0303f'; c.fillRect(0, 316, 640, 64); label(c, 'Blood', 70, 354, 18); label(c, 'Villi', 590, 120, 18);
        for (let i = 0; i < 11; i++) { rr(c, 12 + i * 58, 150 + Math.sin(t * 2 + i) * 5, 38, 176, 19, flesh); c.fillStyle = '#e0303f'; c.fillRect(28 + i * 58, 190, 6, 130); }
        dots.forEach((d, i) => { const x = 30 + i * 23, yy = g ? 60 + Math.min(1, Math.max(0, g * .6 - d.o)) * 288 : 50 + d.o * 60; blob(c, yy > 320 ? (x + t * 60) % 640 : x, yy + Math.sin(t * 2 + i) * 5, 7, 7, '#ffd23f'); });
      } else if (s === 4) {
        rr(c, 0, 90, 640, 190, 50, '#c97a9c'); rr(c, 0, 116, 640, 138, 40, '#5b2c46'); const w = clamp(1 - g * .2, .5, 1); for (let i = 0; i < 6; i++) blob(c, 70 + i * 100, 186, 58 * w + 6, 44 * w, '#8a5a35');
        dots.forEach((d, i) => { const p = g ? (g * .5 + d.o) % 1 : 0; blob(c, 30 + i * 23, g ? (i % 2 ? 186 - p * 170 : 186 + p * 170) : 160 + d.o * 50, 6, 8, '#6fd3ff'); }); label(c, 'Water goes back into the body', 320, 46, 18);
      } else {
        rr(c, 230, -20, 180, 290, 70, '#c97a9c'); rr(c, 262, -20, 116, 280, 50, '#5b2c46'); rr(c, g ? 286 : 270, 250, g ? 68 : 100, 44, 18, '#c97a9c'); for (let i = 0; i < 4; i++) { const y = 60 + i * 48 + (g ? g * 70 : 0); if (y < 420) blob(c, 320, y, 34, 22, '#8a5a35'); } label(c, 'Anus', 440, 280, 18); label(c, 'Rectum', 460, 120, 18);
      }
      label(c, ST[s][0], 92, 34, 22, '#ffe066');
    });
    const show = () => {
      const q = ST[s]; go = 0; miss = 0;
      $('.ctl', el).innerHTML = `<h3>${s + 1} of 6: ${q[0]}</h3><p>What should happen here?</p>` + shuffle([[q[1], 1], ...q[2].map(x => [x, 0])]).map(([x, k]) => `<button class="opt" data-k="${k}">${x}</button>`).join('');
      $$('.opt', el).forEach(b => b.onclick = () => {
        if (b.dataset.k === '0') { miss++; b.disabled = true; b.classList.add('no'); cx.wrong(q[3]); return; }
        $$('.opt', el).forEach(o => o.disabled = true); b.classList.add('ok'); go = .01; cx.right(!miss, q[4]);
        if (s < 5) cx.next('Move the food on', () => { s++; cx.say('The food has arrived at the next organ.'); show(); }); else cx.done();
      });
    };
    show();
  },
  /* Choose a tooth and watch it work */
  chew(el, a, cx) {
    let r = 0, tooth = null, at = 0, good = false, miss = 0;
    el.innerHTML = `<div class="lab2"><div class="ctl"><h3></h3><div class="picks">${['incisor', 'canine', 'premolar', 'molar'].map(t => `<button class="pick" data-t="${t}">${spr(t)}${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div></div></div>`;
    const bits = Array.from({ length: 22 }, (_, i) => [hash(i) * 2 - 1, hash(i + 30)]);
    mkCanvas($('.lab2', el), 640, 360, (c, t, dt) => {
      c.fillStyle = '#ffc4d0'; c.fillRect(0, 0, 640, 360); blob(c, 320, 370, 360, 70, '#ff8fa3'); at += dt;
      const bite = tooth ? Math.max(0, Math.sin(Math.min(at * 4, good ? 99 : Math.PI))) : 0, [food, , ans] = a.rounds[r], done = good && at > .5, y = 218;
      if (!done) drawSprite(c, food, 320, y, 150);
      else if (ans === 'incisor' || ans === 'canine') { const gap = Math.min(70, (at - .5) * 120);[-1, 1].forEach(d => { c.save(); c.beginPath(); c.rect(d < 0 ? 0 : 320 + gap, 0, d < 0 ? 320 - gap : 400, 400); c.clip(); c.translate(320 + d * gap, y); c.rotate(ans === 'canine' ? d * gap * .006 : 0); drawSprite(c, food, 0, 0, 150); c.restore(); }); }
      else bits.forEach(([dx, o], i) => { const sp = Math.min(1, (at - .5) * 1.6); blob(c, 320 + dx * 105 * sp, 285 - Math.sin(sp * Math.PI) * 60 * o, ans === 'molar' ? 6 : 11, ans === 'molar' ? 5 : 9, i % 2 ? '#d98b4a' : food === 'carrot' ? '#ff8a1f' : '#b5743a'); });
      if (tooth) { const grind = tooth === 'molar' && good ? Math.sin(at * 10) * 22 : 0; c.save(); c.translate(320 + grind, 60 + bite * 78); c.rotate(Math.PI); drawSprite(c, tooth, 0, 0, 130); c.restore(); } else label(c, 'Choose a tooth', 320, 60, 24);
      if (tooth && !good && at > .8) label(c, 'That does not work well', 320, 330, 20);
    });
    const show = () => { tooth = null; good = false; miss = 0; $('h3', el).textContent = a.rounds[r][1]; $$('.pick', el).forEach(b => { b.disabled = false; b.classList.remove('on'); }); };
    $$('.pick', el).forEach(b => b.onclick = () => {
      if (good) return; tooth = b.dataset.t; at = 0; good = tooth === a.rounds[r][2]; $$('.pick', el).forEach(x => x.classList.toggle('on', x === b));
      if (!good) { miss++; cx.wrong(a.rounds[r][3]); return; }
      noise(.3, .25, 2000); cx.right(!miss, { incisor: 'Incisors cut like scissors.', canine: 'Canines grip and tear.', premolar: 'Premolars crush with two bumps.', molar: 'Molars grind food into tiny bits.' }[tooth]);
      if (r < a.rounds.length - 1) cx.next('Next food', () => { r++; cx.say('Here comes the next food. Think about the job.'); show(); }); else cx.done();
    });
    show();
  },
  /* Build one meal, or a whole day of meals */
  plate(el, a, cx) {
    const P = a.plates.map(() => []); let tries = 0, won = false;
    const draw = () => {
      $$('.plate', el).forEach((p, i) => { $$('.drag', p).forEach(x => x.remove()); P[i].forEach((f, n) => p.insertAdjacentHTML('beforeend', `<button class="drag pic" data-i="${i}" data-n="${n}" aria-label="Remove ${FOODS[f][0]}">${spr(f)}</button>`)); });
      const all = P.flat().map(f => FOODS[f][1]); $('.groups', el).innerHTML = a.need.map(g => `<span class="${all.includes(g) ? 'on' : ''}">${FGROUPS[g]}</span>`).join('') + (all.includes('sweet') ? '<span class="warn">Treat food</span>' : '');
    };
    el.innerHTML = `<div class="plates">${a.plates.map((p, i) => `<div class="plate drop" tabindex="0" data-i="${i}"><b>${p}</b></div>`).join('')}</div><div class="groups"></div><div class="tray">${a.foods.map(f => `<button class="drag pic" data-f="${f}">${spr(f)}${FOODS[f][0]}</button>`).join('')}</div><div class="row mid"><button class="btn" id="serve">Serve the food</button></div>`;
    dnd(el, (d, z) => {
      if (won) return; const i = +z.dataset.i; let f = d.dataset.f;
      if (!f) { f = P[+d.dataset.i].splice(+d.dataset.n, 1)[0]; }
      if (P[i].length >= a.max) { cx.say('That plate is full. Tap a food to take it off.', 'bad'); draw(); return; }
      if (P[i].includes(f)) { cx.say('You already have that food here. Try something different.'); draw(); return; }
      P[i].push(f); SFX.good(); const g = FOODS[f][1]; cx.say({ carb: 'Carbohydrates give energy.', pro: 'Protein helps the body grow and repair.', veg: 'Great! Vitamins and fibre.', dairy: 'Calcium makes strong bones.', water: 'Water keeps the body working well.', sweet: 'Hmm. That is a treat food with lots of sugar, fat or salt.' }[g]); draw();
    }, d => { if (d.dataset.f || won) return won; P[+d.dataset.i].splice(+d.dataset.n, 1); SFX.click(); draw(); return true; });
    $('#serve', el).onclick = () => {
      if (won) return; const all = P.flat().map(f => FOODS[f][1]), miss = a.need.filter(g => !all.includes(g)); let msg = '';
      if (P.some(p => !p.length)) msg = a.plates.length > 1 ? 'One of the meals is empty!' : 'The plate is empty. Add some food first.';
      else if (all.includes('sweet')) msg = 'Treats are fine sometimes, but not in this healthy plan. Swap the treat for something better.';
      else if (miss.length) msg = `Something is missing: ${{ carb: 'a starchy food for energy', pro: 'a food for growth and repair', veg: 'something with vitamins and fibre', dairy: 'a food with calcium for bones', water: 'a healthy drink' }[miss[0]]}.`;
      else if (a.each) { const i = P.findIndex(p => new Set(p.map(f => FOODS[f][1])).size < a.each); if (i >= 0) msg = `${a.plates[i]} needs more variety. Use at least ${a.each} food groups.`; }
      if (msg) { tries++; cx.wrong(msg); return; }
      won = true; $('#serve', el).disabled = true; cx.right(!tries, 'Delicious and balanced! It has every food group.'); cx.done();
    };
    draw();
  },
  /* Food chain builder */
  chain(root, a, cx) {
    let i = 0;
    const show = () => {
      const C = a.chains[i], el = document.createElement('div'); el.className = 'body'; root.replaceChildren(el);
      el.innerHTML = `<h3 style="text-align:center">${C.name}${a.chains.length > 1 ? ` (${i + 1} of ${a.chains.length})` : ''}</h3><div class="seq">${C.items.map((x, n) => (n ? '<i>→</i>' : '') + `<span class="hole drop" tabindex="0" data-z="${x[1]}" data-h="${n === 0 ? 'A food chain starts with a producer. Which one is a plant or algae?' : 'What eats the living thing before this box?'}">${['Producer', 'Primary consumer', 'Secondary consumer', 'Tertiary consumer', 'Top predator'][n]}</span>`).join('')}</div><p style="text-align:center;color:var(--soft)">The arrow means "is eaten by". It shows the way energy moves.</p><div class="tray">${shuffle(C.items).map(x => chip(x[1], x[1], x[0], x[2])).join('')}</div>`;
      board(cx, el, C.items.length, { zoneHint: 1, tap: d => { if (!cx.exam) cx.say(d.dataset.h); }, done: () => {
        $$('.seq i', el).forEach((x, n) => setTimeout(() => { x.style.color = 'var(--sun)'; x.style.transform = 'scale(1.5)'; tone(400 + n * 120, .15, 'triangle', .15); }, 250 * n + 250));
        setTimeout(() => cx.say(`Energy moves from the ${C.items[0][1].toLowerCase()} all the way to the ${C.items[C.items.length - 1][1].toLowerCase()}!`, 'good'), 50);
        i++; if (i < a.chains.length) cx.next('Next chain', () => { cx.say('Start with the producer again.'); show(); }); else cx.done();
      } });
    };
    show();
  },
  /* Ecosystem simulator */
  eco(el, a, cx) {
    const N = [['eagle', 'Eagles'], ['snake', 'Snakes'], ['frog', 'Frogs'], ['grasshopper', 'Grasshoppers'], ['grass', 'Grass']];
    const R = { grass: [4, 4, 4, 4, 0, 'No producer! The grasshoppers starve, then every animal after them.'], grasshopper: [18, 12, 8, 0, 95, 'The grass grows tall, but the frogs have no food.'], frog: [22, 12, 0, 95, 22, 'Nothing eats the grasshoppers. They eat nearly all the grass!'], snake: [10, 0, 94, 20, 82, 'There are too many frogs, and the eagles are hungry.'], eagle: [0, 94, 20, 88, 26, 'Nothing eats the snakes, so there are too many. The frogs are in danger.'] };
    const seen = new Set();
    el.innerHTML = `<div class="pops">${N.map(([s, n], i) => `<div><span>${spr(s)}</span><b>${n}</b><span class="track"><i></i></span><button class="x" data-s="${s}">Remove</button></div>`).join('')}</div><div class="row mid"><p class="goal" id="ecoN">Test 3 changes: 0 of 3</p><button class="btn small alt" id="ecoR">Reset the habitat</button></div>`;
    const set = v => $$('.track i', el).forEach((b, i) => { b.style.width = v[i] + '%'; b.style.background = v[i] < 30 ? '#ff6f6f' : v[i] > 70 ? '#ffd23f' : '#4de8ff'; });
    $('#ecoR', el).onclick = () => { set([50, 50, 50, 50, 50]); cx.say('The habitat is balanced again. What will you remove next?'); };
    $$('[data-s]', el).forEach(b => b.onclick = () => { const r = R[b.dataset.s]; set(r); seen.add(b.dataset.s); SFX.open(); cx.say(r[5]); $('#ecoN', el).textContent = `Test 3 changes: ${Math.min(3, seen.size)} of 3`; if (seen.size === 3) { cx.right(true, r[5]); cx.done(); } });
  },
  particles(el, a, cx) {
    let st = 'solid'; const seen = new Set(), sim = new Particles(150, 40, 340, 290, 60);
    el.innerHTML = '<div class="lab2"><div class="ctl"><h3>State</h3><div class="seg"><button data-s="solid">Solid</button><button data-s="liquid">Liquid</button><button data-s="gas">Gas</button></div><p class="goal">Press a button to look at the particles.</p></div></div>';
    mkCanvas($('.lab2', el), 640, 370, (c, t, dt) => { c.fillStyle = '#0b1240'; c.fillRect(0, 0, 640, 370); sim.step(st, dt); sim.draw(c); });
    const T = { solid: 'The particles are packed close in fixed positions. They only vibrate.', liquid: 'The particles are close, but they slide past each other. So a liquid flows.', gas: 'The particles are far apart and move fast in all directions.' };
    $$('[data-s]', el).forEach(b => b.onclick = () => { st = b.dataset.s; seen.add(st); SFX.click(); $$('[data-s]', el).forEach(x => x.classList.toggle('on', x === b)); $('.goal', el).textContent = T[st]; cx.say(T[st]); if (seen.size === 3 && !el.done) { el.done = 1; cx.right(true, T[st]); cx.done(); } });
  },
  temp(el, a, cx) {
    const G4 = [['melt', 'Melting'], ['freeze', 'Freezing'], ['evap', 'Evaporation'], ['cond', 'Condensation']], got = new Set(), sim = new Particles(170, 60, 300, 250, 40); let T = -15, want = -15, st = 'solid';
    el.innerHTML = `<div class="lab2"><div class="ctl"><div class="read">-15 °C</div><label for="tmp">Temperature<input type="range" id="tmp" min="-20" max="120" value="-15"></label><div class="groups">${G4.map(g => `<span data-g="${g[0]}">${g[1]}</span>`).join('')}</div><p class="goal">Ice is in the beaker. Warm it up!</p></div></div>`;
    $('#tmp', el).oninput = e => { want = +e.target.value; };
    const MSG = { melt: 'Melting! The solid ice became liquid water.', freeze: 'Freezing! The liquid water became solid ice.', evap: 'Boiling water evaporates very fast. The liquid became a gas.', cond: 'Condensation! The gas cooled and became liquid water.' };
    const hit = g => { $('.goal', el).textContent = MSG[g]; if (got.has(g)) return; got.add(g); $(`[data-g=${g}]`, el).classList.add('on'); cx.right(true, MSG[g]); if (got.size === 4) cx.done(); };
    mkCanvas($('.lab2', el), 640, 370, (c, t, dt) => {
      T += clamp(want - T, -55 * dt, 55 * dt); const read = $('.read', el); if (read) read.textContent = Math.round(T) + ' °C';
      const ns = T < 0 ? 'solid' : T < 100 ? 'liquid' : 'gas'; if (ns !== st) { const was = st; st = ns; if (was === 'solid') hit('melt'); else if (was === 'gas') hit('cond'); else hit(ns === 'solid' ? 'freeze' : 'evap'); }
      const k = clamp((T + 20) / 140, 0, 1); c.fillStyle = `rgb(${14 + k * 90},${20 + (1 - k) * 30},${80 - k * 20})`; c.fillRect(0, 0, 640, 370);
      c.strokeStyle = '#cfeaff'; c.lineWidth = 7; c.beginPath(); c.moveTo(160, 46); c.lineTo(160, 316); c.lineTo(480, 316); c.lineTo(480, 46); c.stroke();
      if (T > 20) for (let i = 0; i < 7; i++) { const h = (T / 120) * (26 + Math.sin(t * 12 + i) * 6); c.fillStyle = i % 2 ? '#ffb02e' : '#ff6a2b'; c.beginPath(); c.moveTo(200 + i * 36, 366); c.quadraticCurveTo(216 + i * 36, 366 - h * 2, 232 + i * 36, 366); c.fill(); }
      if (T < 0) for (let i = 0; i < 14; i++) blob(c, 40 + (i * 97) % 560, (t * 30 + i * 53) % 370, 3, 3, '#fff');
      sim.step(st, dt, st === 'liquid' ? .6 + T / 90 : 1); sim.draw(c, st === 'solid' ? '#bfeaff' : '#54b8ff'); label(c, { solid: 'Solid ice', liquid: 'Liquid water', gas: 'Gas: water vapour' }[st], 320, 34, 22);
      rr(c, 556, 40, 24, 270, 12, '#fff'); const hh = 250 * k; rr(c, 561, 300 - hh, 14, hh + 4, 7, '#ff4d5e'); blob(c, 568, 316, 20, 20, '#ff4d5e');
    });
  },
  /* Set spacing and movement for each state */
  dials(el, a, cx) {
    const W3 = [['solid', 'ice'], ['liquid', 'water'], ['gas', 'balloon']], SP = ['Close, in neat rows', 'Close, but mixed up', 'Far apart'], MV = ['Vibrate on the spot', 'Slide past each other', 'Fly in all directions']; let n = 0, sp = 2, mv = 0, miss = 0;
    const sim = new Particles(150, 40, 340, 290, 60);
    el.innerHTML = '<div class="lab2"><div class="ctl"></div></div>';
    mkCanvas($('.lab2', el), 640, 370, (c, t, dt) => { c.fillStyle = '#0b1240'; c.fillRect(0, 0, 640, 370); sim.step(['solid', 'liquid', 'gas'][sp], dt, 1, mv); sim.draw(c); });
    const show = () => {
      const tgt = W3[n][0];
      $('.ctl', el).innerHTML = `<h3>Make a ${tgt}</h3><div style="height:60px">${spr(W3[n][1])}</div><label>Spacing</label><div class="seg" data-d="sp">${SP.map((x, i) => `<button data-i="${i}">${x}</button>`).join('')}</div><label>Movement</label><div class="seg" data-d="mv">${MV.map((x, i) => `<button data-i="${i}">${x}</button>`).join('')}</div><button class="btn" id="chk">Test the jar</button>`;
      const mark = () => $$('.seg', el).forEach(s => $$('button', s).forEach((b, i) => b.classList.toggle('on', i === (s.dataset.d === 'sp' ? sp : mv)))); mark();
      $$('.seg button', el).forEach(b => b.onclick = () => { if (b.parentNode.dataset.d === 'sp') sp = +b.dataset.i; else mv = +b.dataset.i; SFX.click(); mark(); });
      $('#chk', el).onclick = () => {
        if (sp !== n) { miss++; return cx.wrong(`Check the spacing. Can you squash a ${tgt}? Does it keep its shape?`); } if (mv !== n) { miss++; return cx.wrong(`The spacing is right! Now think about how particles move in a ${tgt}.`); }
        $$('button', $('.ctl', el)).forEach(b => b.disabled = true); cx.right(!miss, `Correct! That is a ${tgt}.`); miss = 0; n++; if (n < 3) cx.next('Next jar', () => { cx.say('Now set the dials for the next state.'); show(); }); else cx.done();
      };
    };
    show();
  },
  /* A working model of the water cycle */
  cycle(el, a, cx) {
    const S = { sun: 10, air: 25, wind: 0 }; let vap = 0, cloud = 0, cx0 = 170, lake = .1, hold = 0, g = 0, snow = 0, snowing = false, over = false, fall = 0; const V = [], D = [];
    const GO = a.goals === 'basic' ? [
      ['Evaporation: turn up the Sun to heat the sea.', () => vap > .6, 'Water evaporates! It rises as invisible water vapour. We draw it as dots.'],
      ['Condensation: cool the high air to make a cloud.', () => cloud > .6, 'The vapour condensed into tiny drops. Hello, cloud!'],
      ['Precipitation: use the wind to push the cloud to the mountain.', () => fall > .6 && over, 'The cloud is heavy. Precipitation falls on the mountain!'],
      ['Collection: keep the rain falling and fill the lake.', () => lake > .95, 'The water collects in the lake and flows back to the sea. The cycle is complete!']] : [
      ['Make a big cloud over the sea, with no wind.', () => cloud > .85 && S.wind < 15 && cx0 < 260, 'Lots of sunshine plus cold high air makes a big cloud.'],
      ['Make it rain on the mountain.', () => over && fall > .5 && !snowing, 'Rain! The wind carried the cloud over the land.'],
      ['Make it snow! What must happen to the air?', () => over && fall > .5 && snowing, 'Snow! Below 0 °C, the water falls as snow.'],
      ['Clear the sky: make the cloud disappear.', () => cloud < .08, 'In warm air the drops evaporate again. The sky is clear!']];
    if (a.goals !== 'basic') S.sun = 40;
    el.innerHTML = `<div class="lab2"><div class="ctl"><p class="goal"></p><label for="c1">Sun: heat<input type="range" id="c1" data-v="sun" min="0" max="100" value="${S.sun}"></label><label for="c2">High air: <b id="airT">25 °C</b><input type="range" id="c2" data-v="air" min="-15" max="30" value="25"></label><label for="c3">Wind: push the cloud<input type="range" id="c3" data-v="wind" min="0" max="100" value="0"></label></div></div>`;
    $$('input', el).forEach(i => i.oninput = () => { S[i.dataset.v] = +i.value; $('#airT', el).textContent = S.air + ' °C'; });
    const goalText = () => { $('.goal', el).textContent = g < 4 ? `${g + 1} of 4. ${GO[g][0]}` : 'The whole water cycle is working!'; }; goalText();
    mkCanvas($('.lab2', el), 660, 400, (c, t, dt) => {
      const sun = S.sun / 100; vap = clamp(vap + dt * (sun > .25 ? sun * .5 : -.12) - (S.air < 15 ? dt * .22 : 0), 0, 1);
      cloud = clamp(cloud + dt * (S.air < 15 ? (vap > .05 ? .3 : 0) : -.35) - (fall > .1 ? dt * .05 : 0), 0, 1);
      cx0 += clamp((S.wind > 15 ? 500 : 170) - cx0, -90 * dt, (20 + S.wind) * 1.3 * dt); over = cx0 > 430; fall = lerp(fall, over && cloud > .35 ? cloud : 0, dt * 2); snowing = S.air < 0;
      if (fall > .3) { if (snowing) snow = Math.min(1, snow + dt * .3); else lake = Math.min(1, lake + dt * .16); } if (!snowing) { if (snow > 0 && S.air > 2) lake = Math.min(1, lake + dt * .04); snow = Math.max(0, snow - dt * .15); }
      const gs = c.createLinearGradient(0, 0, 0, 300); gs.addColorStop(0, fall > .4 ? '#5f7fae' : '#4aa8f5'); gs.addColorStop(1, '#cdeeff'); c.fillStyle = gs; c.fillRect(0, 0, 660, 400);
      c.save(); c.translate(80, 70); c.rotate(t * .2); c.globalAlpha = .25 + sun * .75; for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); rr(c, 44, -5, 14 + sun * 30, 10, 5, '#ffc928'); } c.restore(); blob(c, 80, 70, 38, 38, '#ffd23f');
      poly(c, [[330, 400], [470, 170], [520, 230], [590, 140], [660, 230], [660, 400]], '#7c86ad'); poly(c, [[470, 170], [438, 222], [470, 212], [496, 202]], '#fff'); poly(c, [[590, 140], [562, 178], [588, 188], [622, 182]], '#fff');
      if (snow > 0) { c.globalAlpha = snow; poly(c, [[470, 168], [395, 292], [440, 276], [480, 292], [520, 260], [560, 280], [610, 258], [660, 280], [660, 228], [590, 138], [520, 228]], '#fff'); c.globalAlpha = 1; }
      c.fillStyle = '#58b04a'; c.beginPath(); c.moveTo(250, 400); c.quadraticCurveTo(360, 300, 660, 318); c.lineTo(660, 400); c.fill();
      blob(c, 470, 350, 40 + 70 * lake, 8 + 18 * lake, '#3fa9f5'); if (lake > .5) { c.strokeStyle = '#3fa9f5'; c.lineWidth = 12 * lake; c.beginPath(); c.moveTo(400, 356); c.quadraticCurveTo(330, 350, 262, 384); c.stroke(); }
      c.fillStyle = '#1f7fd6'; c.beginPath(); c.moveTo(0, 400); c.lineTo(0, 320); for (let x = 0; x <= 280; x += 20) c.lineTo(x, 320 + Math.sin(x * .06 + t * 2) * 4 + (x > 220 ? (x - 220) * 1.3 : 0)); c.lineTo(280, 400); c.fill();
      if (sun > .25 && Math.random() < sun * .7) V.push({ x: rnd(20, 230), y: 318, v: rnd(40, 75) });
      for (let i = V.length; i--;) { const v = V[i]; v.y -= v.v * dt; v.x += Math.sin(t * 3 + i) * .6 + S.wind * .006; c.globalAlpha = clamp((v.y - 60) / 90, 0, .9); blob(c, v.x, v.y, 4.5, 4.5, '#eafcff'); c.globalAlpha = 1; if (v.y < 64) V.splice(i, 1); }
      if (cloud > .03) { c.globalAlpha = Math.min(1, cloud * 1.6); puff(c, cx0, 92, .7 + cloud * .9, fall > .3 ? '#8b9cbc' : '#fff'); c.globalAlpha = 1; }
      if (fall > .2 && Math.random() < fall) for (let i = 0; i < 2; i++) D.push({ x: cx0 + rnd(-70, 70), y: 120, s: snowing });
      for (let i = D.length; i--;) { const d = D[i]; d.y += (d.s ? 80 : 300) * dt; if (d.s) blob(c, d.x + Math.sin(t * 3 + i) * 5, d.y, 3.5, 3.5, '#fff'); else rr(c, d.x, d.y, 3, 11, 2, '#2c8df0'); if (d.y > 320) D.splice(i, 1); }
      if (S.wind > 15) for (let i = 0; i < 4; i++) { c.strokeStyle = '#ffffffaa'; c.lineWidth = 3; const x = (t * S.wind * 4 + i * 180) % 720 - 60; c.beginPath(); c.moveTo(x, 150 + i * 22); c.quadraticCurveTo(x + 30, 142 + i * 22, x + 60, 150 + i * 22); c.stroke(); }
      if (g < 4) { hold = GO[g][1]() ? hold + dt : 0; if (hold > .7) { hold = 0; const w = GO[g][2]; g++; goalText(); cx.right(true, w); if (g === 4) cx.done(); } }
    });
  },
  /* See and hear vibrations */
  vibe(el, a, cx) {
    let ins = 'guitar', pow = 50, len = 50, amp = 0, ph = 0; const heard = new Set(), done = new Set();
    const GO = [['loud', 'Loud sound'], ['quiet', 'Quiet sound'], ['high', 'High pitch'], ['low', 'Low pitch'], ['all', 'All three instruments']];
    el.innerHTML = `<div class="lab2"><div class="ctl"><div class="seg">${[['guitar', 'String'], ['drum', 'Drum'], ['flute', 'Flute']].map(x => `<button data-s="${x[0]}" class="${x[0] === ins ? 'on' : ''}">${x[1]}</button>`).join('')}</div><label for="v1">Strength: gentle to strong<input type="range" id="v1" min="5" max="100" value="50"></label><label for="v2">Size: short to long<input type="range" id="v2" min="5" max="100" value="50"></label><button class="btn" id="play">Play</button><div class="groups">${GO.map(g => `<span data-g="${g[0]}">${g[1]}</span>`).join('')}</div></div></div>`;
    $('#v1', el).oninput = e => pow = +e.target.value; $('#v2', el).oninput = e => len = +e.target.value;
    $$('[data-s]', el).forEach(b => b.onclick = () => { ins = b.dataset.s; amp = 0; SFX.click(); $$('[data-s]', el).forEach(x => x.classList.toggle('on', x === b)); cx.say({ guitar: 'Pluck the string and watch it move.', drum: 'Hit the drum. The rice on the skin will jump!', flute: 'Blow the flute. The air inside vibrates.' }[ins]); });
    const freq = () => 760 - len * 6.2;
    $('#play', el).onclick = () => {
      amp = pow / 100; ph = 0; const v = .15 + amp * .85; if (ins === 'drum') { tone(freq() * .42, .4, 'sine', .7 * v, freq() * .2); noise(.06, .2 * v); } else INSTR[ins](v, freq());
      heard.add(ins); const hit = []; if (pow >= 75) hit.push('loud'); if (pow <= 25) hit.push('quiet'); if (len <= 25) hit.push('high'); if (len >= 75) hit.push('low'); if (heard.size === 3) hit.push('all');
      const nu = hit.filter(h => !done.has(h)); nu.forEach(h => { done.add(h); $(`[data-g=${h}]`, el).classList.add('on'); cx.right(true, { loud: 'Loud! Strong hits make big vibrations.', quiet: 'Quiet! Gentle hits make small vibrations.', high: 'High pitch! Short things vibrate fast.', low: 'Low pitch! Long things vibrate slowly.', all: 'Three instruments, three vibrating parts: string, skin and air.' }[h]); });
      if (!nu.length) cx.say(done.size < 5 ? 'Nice sound! Now try to reach another goal.' : 'Lovely music!'); if (done.size === 5 && !el.done) { el.done = 1; cx.done(); }
    };
    mkCanvas($('.lab2', el), 640, 390, (c, t, dt) => {
      c.fillStyle = '#1c1050'; c.fillRect(0, 0, 640, 390); amp *= Math.exp(-dt * (ins === 'drum' ? 1.5 : .75)); const f = 60 - len * .42; ph += dt * f; const L = 150 + len * 3.2, x0 = 320 - L / 2;
      if (ins === 'guitar') { rr(c, 40, 80, 560, 150, 18, '#a8612a'); blob(c, 320, 155, 56, 56, '#3b2012'); rr(c, x0 - 12, 92, 12, 126, 4, '#f4e2c0'); rr(c, x0 + L, 92, 12, 126, 4, '#f4e2c0');[-1, -.5, .5, 1].forEach(k => { c.globalAlpha = k === 1 || amp < .02 ? 1 : .35; c.strokeStyle = '#ffe066'; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, 155); c.quadraticCurveTo(320, 155 + Math.sin(ph) * amp * 110 * k, x0 + L, 155); c.stroke(); }); c.globalAlpha = 1; }
      else if (ins === 'drum') { const w = 120 + len * 1.4, d = Math.sin(ph) * amp * 30; rr(c, 320 - w, 140, w * 2, 96, 16, '#e63946'); c.fillStyle = '#fff2d8'; c.beginPath(); c.moveTo(320 - w, 140); c.quadraticCurveTo(320, 140 + d * 2, 320 + w, 140); c.quadraticCurveTo(320, 122 + d * 2, 320 - w, 140); c.fill(); for (let i = 0; i < 14; i++) blob(c, 320 - w * .7 + i * w * .1, 130 - Math.abs(Math.sin(ph * .5 + i * 2)) * amp * 90 * (.4 + hash(i)), 5, 3, '#fff'); }
      else { rr(c, x0, 130, L, 46, 22, '#c7cfdf'); c.save(); c.beginPath(); c.rect(x0 + 6, 134, L - 12, 38); c.clip(); for (let i = 0; i < 60; i++) { const x = x0 + (i + .5) * L / 60; blob(c, x + Math.sin(ph * .6 - i * .5) * amp * 18, 153 + (hash(i) - .5) * 26, 3, 3, '#2b6fd6'); } c.restore(); blob(c, x0 + 26, 133, 12, 5, '#4b5575'); }
      rr(c, 30, 262, 580, 110, 14, '#0b0630'); c.strokeStyle = '#4de8ff'; c.lineWidth = 4; c.beginPath(); for (let x = 0; x <= 560; x += 3) { const y = 317 + Math.sin(x * f * .0055 - ph * .4) * (amp * 46); x ? c.lineTo(40 + x, y) : c.moveTo(40, y); } c.stroke();
      label(c, 'Sound wave: taller is louder, closer waves are higher', 320, 252, 15, '#c9c0f0'); label(c, { guitar: 'The string vibrates', drum: 'The skin vibrates', flute: 'The air vibrates' }[ins], 320, 46, 23, '#ffe066');
    });
  },
  /* Sound through solid, liquid, gas and empty space */
  medium(el, a, cx) {
    const M = { steel: ['Steel (solid)', 5000, .55, 15], water: ['Water (liquid)', 1500, 1.4, 22], air: ['Air (gas)', 340, 3, 44], space: ['Empty space', 0, 0, 0] }; let m = 'air', go = -1, dist = 30, rang = false; const seen = new Set();
    el.innerHTML = `<div class="lab2"><div class="ctl"><div class="seg">${Object.entries(M).map(([k, v]) => `<button data-s="${k}">${v[0]}</button>`).join('')}</div><label for="ds">Distance to the ear<input type="range" id="ds" min="10" max="100" value="30"></label><p class="goal">Choose a material to ring the bell.</p><div class="groups">${Object.entries(M).map(([k, v]) => `<span data-g="${k}">${v[0].split(' (')[0]}</span>`).join('')}</div></div></div>`;
    $('#ds', el).oninput = e => { dist = +e.target.value; go = -1; };
    const W = { steel: 'Very fast! The particles in a solid are close, so they pass on vibrations quickly.', water: 'Quite fast. Sound travels well in liquids. Whales use this!', air: 'Slower. The particles in a gas are far apart.', space: 'Silence. There are no particles to carry the vibrations!' };
    $$('[data-s]', el).forEach(b => b.onclick = () => { m = b.dataset.s; go = 0; rang = false; INSTR.bell(m === 'space' ? 0.02 : .25); $$('[data-s]', el).forEach(x => x.classList.toggle('on', x === b)); $('.goal', el).textContent = m === 'space' ? 'Waiting for the sound...' : `Sound speed: about ${M[m][1]} metres every second`; });
    const arrive = () => { seen.add(m); $(`[data-g=${m}]`, el).classList.add('on'); cx.say(W[m], 'good'); if (seen.size === 4 && !el.done) { el.done = 1; cx.right(true, W[m]); cx.done(); } };
    mkCanvas($('.lab2', el), 640, 370, (c, t, dt) => {
      c.fillStyle = { steel: '#56627f', water: '#1668b5', air: '#78bdf0', space: '#070418' }[m]; c.fillRect(0, 0, 640, 370); const ex = 250 + dist * 3.2, gap = M[m][3]; if (go >= 0) go += dt; const dur = M[m][2] * (.35 + dist / 100), px = m === 'space' ? 90 : 100 + (ex - 100) * go / (dur || 1);
      if (gap) for (let x = 100; x < ex - 24; x += gap) for (let y = 90; y < 300; y += gap) { const j = m === 'steel' ? 0 : (hash(x * 3 + y) - .5) * gap * .7, push = go >= 0 ? 12 * Math.exp(-(((x - px) / 22) ** 2)) * (1 - (x - 100) / 700) : 0; blob(c, x + j + push * (m === 'steel' ? .6 : 1), y + (hash(x + y * 7) - .5) * (m === 'steel' ? 0 : gap * .7), m === 'steel' ? 6 : 5, m === 'steel' ? 6 : 5, push > 2 ? '#ffe066' : '#ffffffaa'); }
      else for (let i = 0; i < 40; i++) blob(c, hash(i) * 640, hash(i + 50) * 370, 1.5, 1.5, '#fff');
      c.save(); c.translate(60, 180); c.rotate(go >= 0 && go < 1.4 ? Math.sin(t * 40) * .12 * (1.4 - go) : 0); drawSprite(c, 'bell', 0, 0, 92); c.restore(); drawSprite(c, 'ear', ex + 20, 190, 92);
      if (go >= 0 && !rang && (m === 'space' ? go > 2 : go > dur)) { rang = true; if (m !== 'space') INSTR.bell(clamp(1.1 - dist / 100, .12, 1)); arrive(); }
      if (rang) label(c, m === 'space' ? 'Nothing!' : dist > 65 ? 'ding (quiet)' : 'DING! (loud)', clamp(ex, 90, 550), 110, 24, '#ffe066'); if (go >= 0 && m !== 'space') label(c, Math.min(go, dur).toFixed(2) + ' s in slow motion', 320, 345, 18);
    });
  },
  /* Guide a light beam with mirrors */
  mirrors(el, a, cx) {
    let n = 0, M, mir, mat, t0 = 0, won = false, miss = 0;
    const MAT = [['glass', 'Clear glass', 1], ['frosted', 'Frosted glass', .35], ['wood', 'Wood', 0]];
    el.innerHTML = '<div class="wide"></div><div class="picks"></div>';
    const K = 64; let cv;
    const load = () => {
      M = a.maps[n].map(r => [...r]); mir = {}; mat = null; won = false; miss = 0; M.forEach((r, y) => r.forEach((ch, x) => { if (/[a-z]/.test(ch)) mir[x + ',' + y] = 0; }));
      const need = solveMirrors(M); for (const k in mir) mir[k] = need[k] === undefined ? 0 : 1 - need[k];
      const w = M[0].length * K, h = M.length * K; $('.wide', el).innerHTML = ''; cv = mkCanvas($('.wide', el), w, h, draw); cv.style.cssText += `;max-width:${Math.min(w * 1.25, 760)}px;margin:auto;cursor:pointer;max-height:48vh;width:auto;max-width:100%`;
      cv.onclick = e => { if (won) return; const [x, y] = cv.at(e), k = (x / K | 0) + ',' + (y / K | 0); if (mir[k] !== undefined) { mir[k] = 1 - mir[k]; SFX.click(); check(); } };
      const hasGap = M.some(r => r.includes('?')); $('.picks', el).innerHTML = hasGap ? MAT.map(m => `<button class="pick" data-m="${m[0]}">${spr(m[0])}${m[1]}</button>`).join('') : '';
      $$('.pick', el).forEach(b => b.onclick = () => { if (won) return; mat = b.dataset.m; $$('.pick', el).forEach(x => x.classList.toggle('on', x === b)); SFX.click(); if (mat !== 'glass') { miss++; cx.wrong(mat === 'wood' ? 'Wood is opaque. It blocks all the light.' : 'Frosted glass is translucent. Only some light gets through.'); } check(); });
    };
    const check = () => { const r = trace(M, mir, mat); if (r.hit && r.power === 1) { won = true; n++; cx.right(!miss, 'The beam hit the crystal! Mirrors reflect light.'); if (n < a.maps.length) cx.next('Next puzzle', () => { cx.say('This one is trickier. Follow the beam.'); load(); }); else cx.done(); } else if (r.hit) cx.say('The light arrived, but it is too weak!', 'bad'); };
    const draw = (c, t) => {
      M.forEach((r, y) => r.forEach((ch, x) => {
        const X = x * K, Y = y * K; c.fillStyle = (x + y) % 2 ? '#1b1560' : '#201a6c'; c.fillRect(X, Y, K, K);
        if (ch === '#') { rr(c, X + 4, Y + 4, K - 8, K - 8, 10, '#54497f'); rr(c, X + 10, Y + 10, K - 26, 10, 5, '#766ba8'); }
        if (ch === '?') { c.setLineDash([7, 6]); c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.strokeRect(X + 5, Y + 5, K - 10, K - 10); c.setLineDash([]); if (mat) drawSprite(c, mat, X + K / 2, Y + K / 2, 50); else label(c, '?', X + K / 2, Y + K / 2 + 10, 30, '#ffd23f'); }
      }));
      const r = trace(M, mir, mat); c.lineCap = 'round'; r.seg.forEach(s => { c.globalAlpha = s[4] < 1 ? .35 : 1;[[16, '#ffe06633'], [8, '#ffe066aa'], [3, '#fff']].forEach(([w, col]) => { c.strokeStyle = col; c.lineWidth = w + Math.sin(t * 8); c.beginPath(); c.moveTo(s[0] * K + K / 2, s[1] * K + K / 2); c.lineTo(s[2] * K + K / 2, s[3] * K + K / 2); c.stroke(); }); }); c.globalAlpha = 1;
      M.forEach((row, y) => row.forEach((ch, x) => {
        const X = x * K + K / 2, Y = y * K + K / 2; if (ch === 'S') drawSprite(c, 'torch', X, Y, 58);
        if (ch === 'T') { if (won) blob(c, X, Y, 34 + Math.sin(t * 6) * 5, 34 + Math.sin(t * 6) * 5, '#fff6'); drawSprite(c, 'crystal', X, Y, 50); }
        if (mir[x + ',' + y] !== undefined) { c.save(); c.translate(X, Y); blob(c, 0, 0, 26, 26, '#3a2c9a'); c.rotate(mir[x + ',' + y] ? -Math.PI / 4 : Math.PI / 4); rr(c, -25, -5, 50, 10, 5, '#d79b2c'); rr(c, -23, -3, 46, 6, 3, '#dff6ff'); c.restore(); }
      }));
    };
    load();
  },
  shadow(el, a, cx) {
    let d = 50; const got = new Set();
    el.innerHTML = '<div class="lab2"><div class="ctl"><label for="sh">Torch: near the toy or far away<input type="range" id="sh" min="0" max="100" value="50"></label><div class="groups"><span data-g="big">Make a giant shadow</span><span data-g="small">Make a small shadow</span></div><p class="goal">The owl is opaque. Light travels in straight lines, so it cannot bend around the owl.</p></div></div>';
    $('#sh', el).oninput = e => { d = +e.target.value; const g = d < 12 ? 'big' : d > 88 ? 'small' : ''; if (g && !got.has(g)) { got.add(g); $(`[data-g=${g}]`, el).classList.add('on'); cx.right(true, g === 'big' ? 'The torch is close, so the owl blocks more light. The shadow is big!' : 'The torch is far away, so the owl blocks less light. The shadow is smaller.'); if (got.size === 2) cx.done(); } };
    mkCanvas($('.lab2', el), 640, 360, (c, t) => {
      c.fillStyle = '#0c0833'; c.fillRect(0, 0, 640, 360); rr(c, 560, 20, 22, 320, 4, '#f5f0dc'); const tx = 250 - d * 2.1, ox = 340, h = 44, k = (560 - tx) / (ox - tx), H = Math.min(h * k, 300), cy = 180;
      poly(c, [[tx, cy], [560, 20], [560, 340]], '#ffe06633'); poly(c, [[ox, cy - h], [560, clamp(cy - H, 20, 340)], [560, clamp(cy + H, 20, 340)], [ox, cy + h]], '#0c0833'); c.strokeStyle = '#ffe066'; c.lineWidth = 2; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(tx, cy); c.lineTo(560, clamp(cy - H, 20, 340)); c.moveTo(tx, cy); c.lineTo(560, clamp(cy + H, 20, 340)); c.stroke(); c.setLineDash([]);
      rr(c, 560, Math.max(20, cy - H), 22, Math.min(320, H * 2), 2, '#2a2448'); drawSprite(c, 'owl', ox, cy, 100); drawSprite(c, 'torch', tx - 24, cy, 70); label(c, 'Shadow', 600, 14, 14); label(c, 'Screen', 606, 356, 14);
    });
  },
  meter(el, a, cx) {
    const M = { glass: ['Clear glass', 95, 'Nearly all the light passes through. You can see clearly. It is transparent.'], plastic: ['Clear plastic', 90, 'Nearly all the light passes through. It is transparent.'], frosted: ['Frosted glass', 50, 'Some light passes through, but it scatters. It is translucent.'], wood: ['Wooden board', 0, 'No light passes through. It is opaque.'], cardboard: ['Cardboard', 0, 'No light passes through. It is opaque.'] }; let m = null, v = 100; const seen = new Set();
    el.innerHTML = `<div class="lab2"><div class="ctl"><div class="read">100% light</div><div class="picks">${Object.entries(M).map(([k, x]) => `<button class="pick" data-m="${k}">${spr(k)}${x[0]}</button>`).join('')}</div></div></div>`;
    $$('.pick', el).forEach(b => b.onclick = () => { m = b.dataset.m; seen.add(m); SFX.open(); $$('.pick', el).forEach(x => x.classList.toggle('on', x === b)); cx.say(M[m][2]); if (seen.size === 5 && !el.done) { el.done = 1; cx.right(true, M[m][2]); cx.done(); } });
    mkCanvas($('.lab2', el), 640, 360, (c, t, dt) => {
      const g = m ? M[m][1] : 100; v = lerp(v, g, Math.min(1, dt * 6)); const rd = $('.read', el); if (rd) rd.textContent = Math.round(v) + '% light'; c.fillStyle = '#0c0833'; c.fillRect(0, 0, 640, 360); rr(c, 586, 30, 20, 300, 4, '#4a4570');
      poly(c, [[90, 170], [300, 110], [300, 250], [90, 190]], '#ffe06688'); c.globalAlpha = v / 100; poly(c, [[300, 110], [586, 40], [586, 320], [300, 250]], '#ffe06677'); rr(c, 586, 40, 20, 280, 4, '#fff3b0'); if (m === 'frosted') for (let i = 0; i < 12; i++) { const y = 120 + i * 11; c.strokeStyle = '#ffe06677'; c.lineWidth = 3; c.beginPath(); c.moveTo(320, y); c.lineTo(586, 30 + hash(i) * 300); c.stroke(); } c.globalAlpha = 1;
      if (m === 'glass' || m === 'plastic') drawSprite(c, 'owl', 470, 180, 110); else { c.save(); c.globalAlpha = m === 'frosted' ? .45 : m ? .06 : 1; if (m === 'frosted') c.filter = 'blur(7px)'; drawSprite(c, 'owl', 470, 180, 110); c.restore(); }
      drawSprite(c, 'torch', 60, 180, 110); if (m) drawSprite(c, m, 310, 180, 180); label(c, m ? M[m][0] : 'Choose a material', 310, 60, 22, '#ffe066');
    });
  }
};
/* Light beam maths. Mirror 0 is "\" and mirror 1 is "/". */
function trace(M, mir, mat) {
  let x = 0, y = 0, dx = 1, dy = 0, power = 1, hit = false; const seg = [];
  M.forEach((r, j) => r.forEach((c, i) => { if (c === 'S') { x = i; y = j; } }));
  for (let n = 0; n < 90; n++) {
    const nx = x + dx, ny = y + dy, ch = M[ny] && M[ny][nx]; if (!ch) { seg.push([x, y, x + dx * .5, y + dy * .5, power]); break; } if (ch === '#') { seg.push([x, y, x + dx * .4, y + dy * .4, power]); break; }
    seg.push([x, y, nx, ny, power]); x = nx; y = ny; if (ch === 'T') { hit = true; break; } if (ch === '?') { if (!mat || mat === 'wood') break; if (mat === 'frosted') power = .4; }
    const m = mir[x + ',' + y]; if (m !== undefined) { [dx, dy] = m ? [-dy, -dx] : [dy, dx]; } if (ch === 'S') break;
  }
  return { seg, hit, power };
}
function solveMirrors(M) {
  const ks = []; M.forEach((r, y) => r.forEach((c, x) => { if (/[a-z]/.test(c)) ks.push(x + ',' + y); }));
  for (let b = 0; b < 1 << ks.length; b++) { const m = {}; ks.forEach((k, i) => m[k] = b >> i & 1); if (trace(M, m, 'glass').hit) return m; }
  return {};
}
/* Particles of a solid, liquid or gas */
class Particles {
  constructor(x, y, w, h, n) { Object.assign(this, { x, y, w, h }); const cols = 10; this.p = Array.from({ length: n }, (_, i) => { const hx = x + w / 2 + (i % cols - cols / 2 + .5) * 25, hy = y + h - 13 - (i / cols | 0) * 25; return { x: hx, y: hy, hx, hy, vx: rnd(-1, 1), vy: rnd(-1, 1) }; }); this.t = 0; }
  step(s, dt, heat = 1, move) {
    this.t += dt; const { x, y, w, h, p } = this, mv = move === undefined ? { solid: 0, liquid: 1, gas: 2 }[s] : move, sp = { solid: 0, liquid: 1, gas: 2 }[s];
    p.forEach((a, i) => {
      if (sp === 0) { a.vx += (a.hx - a.x) * 60 * dt; a.vy += (a.hy - a.y) * 60 * dt; a.vx *= .82; a.vy *= .82; if (mv === 2) { a.vx += rnd(-40, 40); a.vy += rnd(-40, 40); } if (mv === 1) a.vx += Math.sin(this.t * 2 + (a.hy | 0)) * 14; }
      else if (sp === 1) { a.vy += 520 * dt; a.vx += rnd(-1, 1) * (mv ? 40 : 6) * heat; a.vy += rnd(-1, .8) * (mv ? 16 : 4) * heat; a.vx *= .93; a.vy *= .93; }
      else { const v = Math.hypot(a.vx, a.vy) || 1, tv = mv === 0 ? 8 : mv === 1 ? 45 : 170 * heat; a.vx += (a.vx / v * tv - a.vx) * .1 + rnd(-6, 6); a.vy += (a.vy / v * tv - a.vy) * .1 + rnd(-6, 6); }
      a.x += a.vx * dt * (sp === 0 ? 6 : 1); a.y += a.vy * dt * (sp === 0 ? 6 : 1);
    });
    if (sp === 1) { // a liquid levels out: particles on tall piles slide towards the lowest part
      const nb = Math.max(4, Math.round(w / 26)), cnt = Array(nb).fill(0), at = a => clamp((a.x - x) / w * nb | 0, 0, nb - 1); p.forEach(a => cnt[at(a)]++);
      const avg = p.length / nb, lowest = i => { for (let d = 1; d < nb; d++) { if (cnt[i - d] < avg) return -1; if (cnt[i + d] < avg) return 1; } return 0; };
      p.forEach(a => { const i = at(a); if (cnt[i] > avg + .5 && a.y < y + h - avg * 20) a.vx += lowest(i) * 800 * dt; });
    }
    if (sp) for (let k = 0; k < 3; k++) for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) { const a = p[i], b = p[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .1, m = sp === 1 ? 24 : 22; if (d < m) { const f = (m - d) / 2 / d; a.x -= dx * f; a.y -= dy * f; b.x += dx * f; b.y += dy * f; if (sp === 2) { const tx = a.vx; a.vx = b.vx; b.vx = tx; const ty = a.vy; a.vy = b.vy; b.vy = ty; } } }
    p.forEach(a => { if (a.x < x + 11) { a.x = x + 11; a.vx = Math.abs(a.vx); } if (a.x > x + w - 11) { a.x = x + w - 11; a.vx = -Math.abs(a.vx); } if (a.y < y + 11) { a.y = y + 11; a.vy = Math.abs(a.vy); } if (a.y > y + h - 11) { a.y = y + h - 11; a.vy = sp === 2 ? -Math.abs(a.vy) : 0; } if (sp === 0) { a.x += Math.sin(this.t * 40 + a.hx) * .9; a.y += Math.cos(this.t * 37 + a.hx * 2) * .9; } });
  }
  draw(c, col = '#54d0ff') { c.strokeStyle = '#8f7fd1'; c.lineWidth = 3; c.strokeRect(this.x, this.y, this.w, this.h); this.p.forEach(a => { blob(c, a.x, a.y, 11, 11, col); blob(c, a.x - 3, a.y - 4, 3.5, 3, '#fffa'); }); }
}
/* Diagrams for labelling */
const lead = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#241a52" stroke-width="3" stroke-dasharray="6 4"/><circle cx="${x2}" cy="${y2}" r="5" fill="#241a52"/>`;
const SVGS = {
  body: () => `<svg viewBox="0 0 400 440"><rect width="400" height="440" fill="#cfe6ff"/><path d="M76 440V180Q80 118 160 112L172 96H228L240 112Q320 118 324 180V440Z" fill="#f7d3b0"/><circle cx="200" cy="56" r="50" fill="#f7d3b0"/><path d="M150 50Q150 4 200 4T250 50Q230 24 200 26T150 50Z" fill="#6b4423"/><circle cx="182" cy="48" r="5" fill="#241a52"/><circle cx="218" cy="48" r="5" fill="#241a52"/>
  <g data-info="mouth"><ellipse cx="200" cy="74" rx="22" ry="12" fill="#c2324f"/><path d="M182 70h36v5h-36z" fill="#fff"/></g><path data-info="oesophagus" d="M200 86V152Q200 164 212 168" fill="none" stroke="#e86a80" stroke-width="15" stroke-linecap="round"/>
  <path data-info="stomach" d="M206 160Q246 138 260 176Q264 222 214 226Q190 226 176 238L168 226Q184 208 204 206Q220 196 206 160Z" fill="#f0485f" stroke="#b92c45" stroke-width="3"/>
  <path data-info="largeint" d="M140 352V262Q140 246 158 246H250Q268 246 268 264V346Q268 366 244 366H214" fill="none" stroke="#a85a80" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"/><path d="M140 352V262Q140 246 158 246H250Q268 246 268 264V346Q268 366 244 366H214" fill="none" stroke="#d994b5" stroke-width="15" stroke-dasharray="15 7" stroke-linejoin="round" pointer-events="none"/>
  <path data-info="smallint" d="M172 276H232Q244 284 232 292H176Q164 300 176 308H232Q244 316 232 324H176Q166 332 178 338H226" fill="none" stroke="#ff8d6b" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
  <path data-info="rectum" d="M204 360V396" stroke="#8a3f62" stroke-width="23" stroke-linecap="round"/><rect data-info="anus" x="192" y="406" width="24" height="13" rx="6" fill="#5d2440"/>
  ${lead(284, 52, 218, 72)}${lead(112, 114, 194, 126)}${lead(290, 180, 246, 186)}${lead(108, 304, 176, 300)}${lead(290, 255, 272, 280)}${lead(290, 352, 212, 384)}${lead(114, 409, 196, 412)}</svg>`,
  jaw: () => {
    const T = [['incisor', 5.5, 24, 17], ['incisor', 17, 24, 17], ['canine', 29.5, 22, 22], ['premolar', 43, 27, 27], ['premolar', 57, 28, 28], ['molar', 73, 36, 34], ['molar', 91, 37, 35], ['molar', 109, 36, 34]];
    let t = ''; [-1, 1].forEach(s => T.forEach(([k, a, w, h]) => { const r = a * Math.PI / 180, x = 200 + s * 112 * Math.sin(r), y = 246 - 176 * Math.cos(r), rot = s * Math.min(92, a * 1.15); const bumps = k === 'molar' ? [[-8, -7], [8, -7], [-8, 7], [8, 7]] : k === 'premolar' ? [[0, -6], [0, 6]] : k === 'canine' ? [[0, 0]] : []; t += `<g data-info="${k}" transform="translate(${x} ${y}) rotate(${rot})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${k === 'incisor' ? 5 : 11}" fill="#fff" stroke="#b9a5d6" stroke-width="2.500"/>${bumps.map(b => `<circle cx="${b[0]}" cy="${b[1]}" r="${k === 'canine' ? 5 : 4}" fill="#d9cfee"/>`).join('')}</g>`; }));
    return `<svg viewBox="0 0 400 400"><rect width="400" height="400" fill="#ffd9e2"/><path d="M40 360Q20 46 200 40Q380 46 360 360Q330 390 300 350Q300 130 200 126Q100 130 100 350Q70 390 40 360Z" fill="#f0788e"/><path d="M124 384Q116 170 200 164Q284 170 276 384Z" fill="#ff9db0"/><path d="M200 200V370" stroke="#e0677f" stroke-width="5" stroke-linecap="round"/>${t}${lead(200, 44, 200, 62)}${lead(302, 88, 266, 92)}${lead(88, 178, 106, 160)}${lead(346, 344, 320, 268)}<text x="200" y="392" text-anchor="middle" font-family="Fredoka" font-size="15" fill="#7a2d48">Lower jaw, seen from above</text></svg>`;
  },
  cycle: () => `<svg viewBox="0 0 600 360"><defs><linearGradient id="ck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ab4ff"/><stop offset="1" stop-color="#def4ff"/></linearGradient></defs><rect width="600" height="360" fill="url(#ck)"/>
  <circle cx="40" cy="42" r="34" fill="#ffd23f"/><path d="M62 78L96 150M84 66L136 130" stroke="#ffb300" stroke-width="5" stroke-dasharray="10 7"/><path d="M330 360L452 176L500 236L548 150L600 220V360Z" fill="#7c86ad"/><path d="M452 176L424 218L452 210L474 203ZM548 150L524 186L548 196L572 183Z" fill="#fff"/><path d="M230 360Q340 250 600 276V360Z" fill="#62b84f"/>
  <path d="M520 262Q470 284 420 290Q330 296 258 334" fill="none" stroke="#3fa9f5" stroke-width="13" stroke-linecap="round"/><path d="M0 360V268Q30 258 60 268T120 268T180 268T240 280L282 360Z" fill="#1f7fd6"/>
  <g stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"><path d="M60 254q-12-20 0-38t0-38m-9 10l9-11l9 11"/><path d="M232 254q-12-20 0-38t0-38m-9 10l9-11l9 11"/></g>
  <g fill="#fff"><circle cx="262" cy="96" r="26"/><circle cx="300" cy="84" r="34"/><circle cx="340" cy="98" r="24"/><rect x="238" y="92" width="126" height="30" rx="15"/></g><path d="M374 84H414m-12-9l13 9l-13 9" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>
  <g fill="#7d8fb3"><circle cx="474" cy="76" r="24"/><circle cx="512" cy="62" r="31"/><circle cx="548" cy="78" r="22"/><rect x="452" y="72" width="118" height="28" rx="14"/></g><path d="M508 112l-7 22M530 108l-7 22M552 112l-7 22" stroke="#2c8df0" stroke-width="5" stroke-linecap="round"/></svg>`
};

/* ---- Runs the puzzles of one mission inside the panel ---- */
function runMission(w, m, finished) {
  const W = WORLDS[w], M = W.missions[m], P = $('#panel'), total = M.acts.reduce((n, a) => n + unitsOf(a), 0);
  let ai = 0, miss = 0, got = 0, units = 0;
  P.innerHTML = `<section class="act" role="dialog" aria-label="${esc(M.t)}"><header><h2><small>${W.exam ? `Door ${m + 1} of 9` : M.boss ? 'Final challenge' : `Mission ${m + 1}`} · ${W.name}</small>${M.t}</h2>${M.boss ? `<div class="boss"><canvas width="128" height="128"></canvas><div><b>Professor Chaos</b><div class="bar"><i></i></div></div></div>` : ''}<div class="pips">${'<i></i>'.repeat(total)}</div>${W.exam ? '' : '<button class="x" id="leave">Leave</button>'}</header><div class="coach"><canvas width="156" height="156"></canvas><p></p></div><div class="body"></div><div class="foot"></div></section>`;
  P.hidden = false; G.busy = true; SFX.open(); $('#toasts').innerHTML = '';
  const coach = $('.coach', P), boss = $('.boss', P), foot = $('.foot', P);
  bust($('canvas', coach), W.npc); if (boss) bust($('canvas', boss), CHAOS);
  const pip = ok => { const i = $$('.pips i', P)[units]; if (i) i.className = ok ? 'ok' : 'no'; units++; };
  const cx = {
    exam: !!W.exam, total,
    say(t, mood = '') { $('p', coach).textContent = t; coach.className = 'coach ' + mood; bust($('canvas', coach), W.npc, mood === 'good' ? 1 : mood === 'bad' ? -1 : 0); },
    unit(ok) { pip(ok); if (ok) got++; },
    right(ok, why) { pip(ok); if (ok) got++; SFX.good(); cx.say((ok || !why ? pick(PRAISE) + ' ' : '') + (why || ''), 'good'); if (boss) { $('.bar i', boss).style.width = (1 - units / total) * 100 + '%'; boss.classList.remove('hit'); void boss.offsetWidth; boss.classList.add('hit'); setTimeout(() => boss.classList.remove('hit'), 260); } },
    wrong(h) { miss++; SFX.bad(); cx.say((miss % 3 === 1 ? 'Not quite. ' : 'Nearly! ') + h, 'bad'); if (boss) { boss.classList.add('taunt'); setTimeout(() => boss.classList.remove('taunt'), 350); } },
    next(t, f) { foot.innerHTML = `<button class="btn">${t}</button>`; const b = $('button', foot); b.onclick = () => { SFX.click(); foot.innerHTML = ''; f(); P.scrollTop = 0; }; b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); },
    done() { if (ai < M.acts.length - 1) cx.next('Next activity', () => { ai++; start(); }); else cx.next(W.exam ? 'Finish this door' : 'Complete the mission', finish); }
  };
  const start = () => { const a = M.acts[ai], b = document.createElement('div'); b.className = 'body'; $('.body', P).replaceWith(b); cx.say((ai === 0 && M.brief ? M.brief + ' ' : '') + (ai === 0 && M.brief && M.brief.length > 70 ? '' : a.q || (W.exam ? 'Choose the best answer.' : 'Answer the questions. Think like a scientist!'))); ACT[a.k](b, a, cx); P.scrollTop = 0; };
  const close = () => { P.hidden = true; P.innerHTML = ''; G.busy = false; };
  const finish = () => {
    const stars = W.exam ? Math.max(1, Math.round(got / total * 3)) : miss <= 1 ? 3 : miss <= Math.ceil(total * .5) ? 2 : 1, key = w + '-' + m, first = save.stars[key] === undefined;
    save.stars[key] = Math.max(save.stars[key] || 0, stars); if (W.exam) save.exam[m] = [got, total]; store();
    const xp = first ? 60 + stars * 20 : 15; SFX.win(); confetti();
    $('.act', P).innerHTML = `<div class="center" style="min-height:320px"><h2 style="font-size:36px">${W.exam ? 'Door unlocked!' : M.boss ? 'Professor Chaos runs away!' : 'Mission complete!'}</h2><div class="stars">${[0, 1, 2].map(i => `<span style="animation-delay:${i * .2}s">${spr('star', i < stars ? '' : 'off')}</span>`).join('')}</div><p style="font-size:20px">${W.exam ? `You got ${got} of ${total} right.` : stars === 3 ? 'Perfect science!' : 'Good work! Play again to earn more stars.'}<br>+${xp} XP</p><button class="btn gold">Continue</button></div>`;
    const b = $('.act .btn', P); b.focus(); b.onclick = () => { close(); addXp(xp); if (stars === 3 && !W.exam) award('Perfect Mission', 'star'); finished(stars); };
  };
  const lv = $('#leave', P); if (lv) lv.onclick = () => { close(); SFX.click(); };
  start();
}

/* ---------- 5. CHARACTERS & SCENERY ---------- */
function blob(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, TAU); c.fill(); }
function rr(c, x, y, w, h, r, col) { if (w <= 0 || h <= 0) return; c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); c.fill(); }
function poly(c, pts, col) { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); }
function line(c, pts, col, w) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); }
function label(c, t, x, y, s = 16, col = '#fff') { c.font = `600 ${s}px Fredoka, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#120b38cc'; c.lineWidth = s / 4; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }
function puff(c, x, y, s, col = '#fff') { blob(c, x - 40 * s, y + 6 * s, 28 * s, 22 * s, col); blob(c, x, y - 8 * s, 38 * s, 32 * s, col); blob(c, x + 42 * s, y + 4 * s, 30 * s, 24 * s, col); rr(c, x - 66 * s, y + 2 * s, 136 * s, 26 * s, 13 * s, col); }
function grad(c, stops, h = 540) { const g = c.createLinearGradient(0, 0, 0, h); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }

const CHAOS = { skin: '#b9a7e8', hair: '#ff3f8e', coat: '#2a1140', trim: '#ff3f8e', hat: 'chaos' };
const LOOKS = [
  { skin: '#d99a6c', hair: '#4a2412', coat: '#ff7b3a', trim: '#ffe066', hat: 'cap', cap: '#c99a52' },
  { skin: '#f3c19b', hair: '#b3541e', coat: '#1cb6a8', trim: '#ffffff', hat: 'capLong', cap: '#8a63f5' },
  { skin: '#7a4a2e', hair: '#150c08', coat: '#e8447a', trim: '#ffe066', hat: 'cap', cap: '#3f7ff0' }];

/* Draws any person. The origin is between the feet. Total height is about 68. */
function person(c, o, t = 0, st = {}) {
  const run = st.run || 0, s = Math.sin(t * 13) * run, bob = run ? Math.abs(Math.cos(t * 13)) * 2 : Math.sin(t * 2.4) * .9, mood = st.mood || 0;
  c.save(); c.lineCap = 'round';
  if (o.hat === 'chaos') poly(c, [[-9, -38], [9, -38], [20 + Math.sin(t * 3) * 3, -2], [0, -8], [-20 + Math.sin(t * 3) * 3, -2]], '#ff3f8e');
  if (['long', 'capLong', 'drop'].includes(o.hat)) rr(c, -18, -65 - bob, 36, 38, 14, o.hair);
  const leg = (x, k) => { line(c, st.air ? [[x, -16], [x + 5 * k, -8], [x - 2, -3]] : [[x, -16], [x + k * 9, -3]], o.legs || '#3a3270', 8); blob(c, (st.air ? x - 1 : x + k * 9) + 2, -2, 6, 3.6, '#2a1c3c'); };
  leg(-5, -s); leg(5, s);
  c.translate(0, -bob);
  const arm = (x, k, up) => { const ex = x + (x < 0 ? -7 : 7) + k * 7, ey = up ? -50 : -22; line(c, [[x, -34], [ex, ey]], o.coat, 7); blob(c, ex, ey, 4, 4, o.skin); };
  arm(-11, s, st.air || mood > 0); rr(c, -13, -40, 26, 28, 9, o.coat); c.fillStyle = o.trim; c.fillRect(-2, -38, 4, 24); if (['doctor', 'goggles', 'leaf', 'chef'].includes(o.hat)) { poly(c, [[-9, -40], [0, -28], [9, -40]], o.trim); } rr(c, -13, -19, 26, 4, 2, '#0003');
  if (/^cap/.test(o.hat)) { line(c, [[-8, -39], [-8, -16]], '#6b4423', 3.5); line(c, [[8, -39], [8, -16]], '#6b4423', 3.5); }
  arm(11, -s, st.air || mood > 0);
  c.translate(0, -53);
  if (o.hat === 'chaos') for (let i = 0; i < 7; i++) { const a = -Math.PI + i * Math.PI / 6; poly(c, [[Math.cos(a) * 13 - 4, Math.sin(a) * 12 - 2], [Math.cos(a) * (28 + Math.sin(t * 5 + i) * 2), Math.sin(a) * 28 - 2], [Math.cos(a) * 13 + 5, Math.sin(a) * 12 - 2]], o.hair); }
  blob(c, 0, 0, 16, 15.5, o.skin); blob(c, -15.5, 2, 3.4, 4, o.skin); blob(c, 15.5, 2, 3.4, 4, o.skin);
  c.fillStyle = o.hair; c.beginPath(); c.arc(0, -1.5, 16.4, Math.PI * 1.02, -.06); c.quadraticCurveTo(9, -10, 0, -8); c.quadraticCurveTo(-10, -7, -16.4, -1); c.fill();
  const bl = (t % 3.7) < .12 ? .15 : 1;[-6, 6].forEach(x => { blob(c, x, 1, 4.3, 4.8 * bl, '#fff'); blob(c, x + .8, 1.4, 2.5, 3 * bl, '#1c1533'); if (bl === 1) blob(c, x + 1.7, .2, .9, .9, '#fff'); });
  blob(c, -10, 7, 2.8, 1.7, '#ff7a7a66'); blob(c, 10, 7, 2.8, 1.7, '#ff7a7a66');
  c.strokeStyle = '#1c1533'; c.lineWidth = 1.7; c.beginPath(); if (mood > 0) { c.fillStyle = '#8f1d35'; c.arc(0, 7, 4, 0, Math.PI); c.fill(); } else if (mood < 0) { c.arc(0, 11, 3, Math.PI * 1.1, -.1 * Math.PI); c.stroke(); } else { c.arc(0, 6, 4, .15 * Math.PI, .85 * Math.PI); c.stroke(); }
  switch (o.hat) {
    case 'cap': case 'capLong': c.fillStyle = o.cap; c.beginPath(); c.arc(0, -6, 15, Math.PI, 0); c.fill(); rr(c, -20, -9, 40, 5.5, 3, o.cap); c.fillStyle = '#0003'; c.fillRect(-15, -11, 30, 3); blob(c, 0, -14, 3, 3, '#4de8ff'); break;
    case 'leaf': c.strokeStyle = '#241a52'; c.lineWidth = 1.5;[-6, 6].forEach(x => { c.beginPath(); c.arc(x, 1, 6, 0, TAU); c.stroke(); }); c.save(); c.translate(6, -15); c.rotate(.5); blob(c, 5, -4, 9, 4.5, '#5cc653'); c.restore(); blob(c, -2, -18, 7, 4, '#3fa34d'); break;
    case 'doctor': rr(c, -16, -10, 32, 4, 2, '#e8ecf8'); blob(c, 0, -10, 6, 6, '#c7d3ea'); blob(c, 0, -10, 2.2, 2.2, '#5a6a8a'); c.strokeStyle = '#4a5578'; c.lineWidth = 2; c.beginPath(); c.arc(0, 18, 9, .1 * Math.PI, .9 * Math.PI); c.stroke(); blob(c, 5, 28, 3, 3, '#4a5578'); break;
    case 'helmet': c.fillStyle = '#eef4ff'; c.beginPath(); c.arc(0, -4, 17, Math.PI, 0); c.fill(); rr(c, -18, -7, 36, 5, 2, '#ffd23f'); rr(c, -3, -30, 6, 12, 3, '#e0475e'); blob(c, 0, -30, 6, 5, '#ff6f8f'); break;
    case 'chef': rr(c, -13, -20, 26, 12, 3, '#fff'); blob(c, -9, -22, 8, 8, '#fff'); blob(c, 9, -22, 8, 8, '#fff'); blob(c, 0, -26, 10, 9, '#fff'); c.fillStyle = '#d3d9ec'; c.fillRect(-13, -12, 26, 2); line(c, [[-5, 5], [0, 4], [5, 5]], '#1f1410', 2.5); break;
    case 'ranger': c.fillStyle = '#8a5a2b'; c.beginPath(); c.arc(0, -8, 12, Math.PI, 0); c.fill(); blob(c, 0, -8, 23, 4.5, '#a06f3a'); c.fillStyle = '#3c7a3a'; c.fillRect(-12, -12, 24, 3); break;
    case 'goggles': blob(c, -15, -8, 7, 8, o.hair); blob(c, 15, -8, 7, 8, o.hair); blob(c, 0, -16, 8, 6, o.hair); rr(c, -15, -12, 30, 4, 2, '#4a3a6a');[-6, 6].forEach(x => { blob(c, x, -10, 6, 6, '#ffb92e'); blob(c, x, -10, 4, 4, '#9be7ff'); }); break;
    case 'drop': blob(c, 0, -19, 5, 6, '#4fc3f7'); poly(c, [[-4, -21], [0, -31], [4, -21]], '#4fc3f7'); rr(c, -15, -13, 30, 4, 2, '#4fc3f7'); break;
    case 'phones': c.strokeStyle = '#ffd23f'; c.lineWidth = 4; c.beginPath(); c.arc(0, -1, 18, Math.PI, 0); c.stroke(); rr(c, -22, -5, 8, 14, 4, '#ff5da2'); rr(c, 14, -5, 8, 14, 4, '#ff5da2'); break;
    case 'wizard': poly(c, [[-17, -8], [4, -44], [17, -8]], '#5b3bd0'); blob(c, 0, -8, 22, 4.5, '#4a2fb0'); blob(c, 2, -24, 3, 3, '#ffd23f'); blob(c, -5, -15, 2, 2, '#ffd23f'); poly(c, [[-9, 8], [9, 8], [0, 28]], '#f4f4ff'); blob(c, 0, 7, 3, 1.5, '#8f1d35'); break;
    case 'crown': poly(c, [[-13, -8], [-15, -24], [-6, -15], [0, -27], [6, -15], [15, -24], [13, -8]], '#ffd23f'); blob(c, 0, -13, 3, 3, '#ff5da2'); break;
    case 'chaos': c.strokeStyle = '#ffd23f'; c.lineWidth = 2; c.beginPath(); c.arc(6, 1, 6.5, 0, TAU); c.stroke(); line(c, [[-11, -6], [-2, -3]], '#1c1533', 2.5); line(c, [[11, -7], [2, -3]], '#1c1533', 2.5); line(c, [[-8, 7], [-4, 5], [0, 6], [4, 5], [8, 7]], '#2a1140', 2.5); break;
  }
  c.restore();
}
function bust(cv, o, mood = 0) { const c = cv.getContext('2d'), k = cv.width / 62; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(k, 0, 0, k, cv.width / 2, cv.height * .5 + 50 * k); person(c, o, .5, { mood }); }

/* Enemies: Muddles look different in each world */
function drawMuddle(c, e, t) {
  const w = G.w, sq = e.dead ? .25 : 1 + Math.sin(t * 6 + e.x * .1) * .08; c.save(); c.translate(e.x, e.y); c.scale(e.dir, sq);
  if (w === 2) { rr(c, -19, -36, 38, 36, 7, '#fff'); rr(c, -19, -12, 38, 12, 6, '#dfe6ff'); for (let i = 0; i < 5; i++) blob(c, -12 + i * 6, -30 + (i % 2) * 18, 1.4, 1.4, '#b7c4e8'); }
  else if (w === 1) { blob(c, 0, -17, 21, 17, '#8fd14f'); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t; blob(c, Math.cos(a) * 21, -17 + Math.sin(a) * 17, 4, 4, '#6cae33'); } }
  else { const col = ['#8a4fd8', 0, 0, '#e8663a', '#b8509b', '#4fa3d8', '#5a6fc0', '#e04f9a', '#4a3a8a', '#8a4fd8'][w] || '#8a4fd8'; c.fillStyle = col; c.beginPath(); c.moveTo(-21, 0); for (let i = 0; i <= 8; i++) { const a = Math.PI + i * Math.PI / 8; c.quadraticCurveTo(Math.cos(a - .1) * 28, Math.sin(a - .1) * 40, Math.cos(a) * 21, Math.sin(a) * 33); } c.lineTo(21, 0); c.fill(); label(c, '?', 0, -38, 15, '#ffd23f'); }
  blob(c, 1, -20, 5, 6, '#fff'); blob(c, 13, -20, 5, 6, '#fff'); blob(c, 3, -19, 2.5, 3, '#1c1533'); blob(c, 15, -19, 2.5, 3, '#1c1533'); line(c, [[-4, -28], [4, -25]], '#1c1533', 3); line(c, [[18, -28], [11, -25]], '#1c1533', 3); line(c, [[2, -8], [6, -11], [10, -8], [14, -11]], '#1c1533', 2.2); c.restore();
}

/* Parallax helper: calls fn(x, i, random) for every visible repeat of a layer */
function layer(camx, par, step, fn) { const off = camx * par, a = Math.floor((off - step) / step), b = Math.ceil((off + G.vw + step) / step); for (let i = a; i <= b; i++) fn(i * step - off, i, hash(i + par * 100)); }
function hills(c, camx, par, y, amp, col, seed = 0) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 1200); for (let x = 0; x <= G.vw + 20; x += 20) { const q = (x + camx * par) * .004 + seed; c.lineTo(x, y + Math.sin(q) * amp + Math.sin(q * 2.3) * amp * .4); } c.lineTo(G.vw + 20, 1200); c.fill(); }
function tree(c, x, y, s, g1, g2) { rr(c, x - 10 * s, y - 130 * s, 20 * s, 140 * s, 5, '#7a4c2c'); blob(c, x - 42 * s, y - 140 * s, 48 * s, 42 * s, g1); blob(c, x + 42 * s, y - 145 * s, 50 * s, 44 * s, g1); blob(c, x, y - 185 * s, 60 * s, 52 * s, g2); blob(c, x, y - 140 * s, 52 * s, 38 * s, g2); }
const full = (c, stops) => { c.fillStyle = grad(c, stops); c.fillRect(0, 0, G.vw, 540); };

const BIOMES = ['forest', 'desert', 'ocean', 'grass', 'pond', 'polar'];
const BIOME_W = 660, BIOME_X = 420;
const biomeAt = x => x < BIOME_X ? 'forest' : x < BIOME_X + 6 * BIOME_W ? BIOMES[(x - BIOME_X) / BIOME_W | 0] : 'grass';
const BIO = {
  forest(c, x, t) { full(c, ['#7fd8e8', '#d8f7d0']); hills(c, x, .15, 330, 40, '#8ed6a0'); layer(x, .3, 190, (a, i, h) => tree(c, a + h * 60, 470, .95 + h * .4, '#4aa860', '#62bf70')); layer(x, .5, 260, (a, i, h) => tree(c, a + h * 80, 480, 1.3 + h * .4, '#2f8f4f', '#43a75c')); },
  desert(c, x, t) { full(c, ['#ffb86b', '#ffe9b8']); blob(c, G.vw * .75, 110, 46, 46, '#fff3c0'); layer(x, .12, 520, (a, i, h) => poly(c, [[a, 420], [a + 130, 240], [a + 260, 420]], '#e8a860')); hills(c, x, .25, 380, 36, '#f2bd74'); hills(c, x, .45, 430, 26, '#e6a657', 2); layer(x, .5, 300, (a, i, h) => { const y = 440 - h * 14; rr(c, a, y - 110, 26, 120, 13, '#4f9a5a'); rr(c, a - 28, y - 78, 18, 44, 9, '#4f9a5a'); rr(c, a - 24, y - 46, 30, 16, 8, '#4f9a5a'); rr(c, a + 36, y - 92, 18, 44, 9, '#4f9a5a'); rr(c, a + 20, y - 60, 32, 16, 8, '#4f9a5a'); }); },
  ocean(c, x, t) { full(c, ['#36c0e8', '#1466b8']); c.globalAlpha = .18; layer(x, .1, 230, (a, i) => poly(c, [[a, 0], [a + 70, 0], [a + 200 + Math.sin(t + i) * 20, 540], [a + 40, 540]], '#fff')); c.globalAlpha = 1; hills(c, x, .2, 420, 30, '#1a74c0'); layer(x, .35, 130, (a, i, h) => { const col = ['#ff7aa8', '#ffa64d', '#b07cff'][((i % 3) + 3) % 3]; for (let k = -2; k < 3; k++) line(c, [[a, 460], [a + k * 16, 420 - h * 40], [a + k * 24 + Math.sin(t * 1.5 + k) * 4, 370 - h * 50]], col, 11); }); layer(x, .5, 170, (a, i, h) => { for (let k = 0; k < 3; k++) { c.strokeStyle = '#2fae7a'; c.lineWidth = 9; c.beginPath(); c.moveTo(a + k * 18, 470); c.quadraticCurveTo(a + k * 18 + Math.sin(t + k + i) * 26, 400, a + k * 18, 330 + h * 40); c.stroke(); } }); for (let i = 0; i < 16; i++) { c.strokeStyle = '#ffffff88'; c.lineWidth = 2; c.beginPath(); c.arc((i * 137) % G.vw, 540 - (t * 40 + i * 71) % 540, 3 + i % 4 * 2, 0, TAU); c.stroke(); } },
  grass(c, x, t) { full(c, ['#6ec6ff', '#fdf3c4']); blob(c, G.vw * .2, 100, 42, 42, '#ffe680'); hills(c, x, .15, 370, 24, '#d9c76a'); layer(x, .3, 430, (a, i, h) => { const y = 430; line(c, [[a, y], [a + 8, y - 100], [a - 30, y - 150]], '#7a5230', 12); line(c, [[a + 8, y - 100], [a + 50, y - 150]], '#7a5230', 10); blob(c, a + 4, y - 165, 110, 26, '#7fa843'); blob(c, a + 30, y - 182, 66, 20, '#95bd50'); }); hills(c, x, .45, 425, 16, '#c9b650', 1); layer(x, .5, 26, (a, i, h) => line(c, [[a, 470], [a + Math.sin(t * 1.6 + i * .5) * 7, 408 + h * 24]], h > .5 ? '#b5a23e' : '#d8c65c', 4)); },
  pond(c, x, t) { full(c, ['#93dff0', '#d5f5e3']); hills(c, x, .15, 340, 30, '#8fce9a'); c.fillStyle = '#58b8d8'; c.fillRect(0, 392, G.vw, 160); for (let i = 0; i < 14; i++) rr(c, (i * 113 + Math.sin(t + i) * 12) % G.vw, 402 + (i % 5) * 9, 46, 3, 2, '#a5e6f5'); layer(x, .35, 210, (a, i, h) => { blob(c, a, 416 + h * 14, 36, 9, '#4fae4f'); blob(c, a + 14, 408 + h * 14, 8, 6, '#ff9ac4'); }); layer(x, .5, 64, (a, i, h) => { line(c, [[a, 470], [a + Math.sin(t + i) * 5, 330 + h * 50]], '#4f8f3f', 5); rr(c, a - 5 + Math.sin(t + i) * 5, 318 + h * 50, 10, 34, 5, '#7a4a26'); }); },
  polar(c, x, t) { full(c, ['#3a6fc8', '#d8f2ff']); c.globalAlpha = .35; for (let k = 0; k < 3; k++) { c.strokeStyle = ['#7dffb0', '#7de8ff', '#c79bff'][k]; c.lineWidth = 24; c.beginPath(); for (let a = 0; a <= G.vw + 20; a += 20) c.lineTo(a, 80 + k * 32 + Math.sin(a * .008 + t * .5 + k) * 26); c.stroke(); } c.globalAlpha = 1; layer(x, .2, 320, (a, i, h) => { poly(c, [[a - 120, 440], [a - 50, 270 + h * 40], [a, 310], [a + 50, 230 + h * 40], [a + 150, 440]], '#bfe4f7'); poly(c, [[a - 50, 270 + h * 40], [a, 310], [a - 10, 440], [a - 80, 440]], '#e4f6ff'); }); hills(c, x, .45, 430, 14, '#f2fbff'); for (let i = 0; i < 40; i++) blob(c, (i * 97 + t * 20) % G.vw, (i * 61 + t * 46) % 540, 2.5, 2.5, '#fff'); }
};

/* One backdrop for each world. x, y = camera position, t = time */
const SCENE = [
  (c, x, y, t) => { full(c, ['#57c9dc', '#c9f5d0']); c.globalAlpha = .22; for (let i = 0; i < 5; i++) poly(c, [[i * 260 - 60, 0], [i * 260 + 20, 0], [i * 260 - 160, 540], [i * 260 - 320, 540]], '#fffbd0'); c.globalAlpha = 1; hills(c, x, .1, 310, 46, '#93dcaa'); layer(x, .22, 170, (a, i, h) => tree(c, a + h * 70, 450, .9 + h * .5, '#55b673', '#70c987')); layer(x, .42, 240, (a, i, h) => tree(c, a + h * 90, 475, 1.4 + h * .5, '#2f9457', '#47ad66')); layer(x, .6, 150, (a, i, h) => { blob(c, a, 462, 60 + h * 30, 34, '#2a8a4a'); blob(c, a + 40, 468, 40, 26, '#36a058'); }); for (let i = 0; i < 18; i++) blob(c, (i * 173 + Math.sin(t * .7 + i) * 40 - x * .3 % 1000 + 3000) % G.vw, 150 + (i * 67) % 270 + Math.sin(t + i * 2) * 16, 2.6, 2.6, '#fffbb0'); },
  (c, x, y, t) => {
    const d = clamp(y / 660, 0, 1), st = x > 2350 ? clamp((x - 2350) / 300, 0, 1) : 0, en = x > 3350 ? clamp((x - 3350) / 300, 0, 1) : 0; const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), css = a => `rgb(${a.map(Math.round)})`;
    let a = mix([255, 150, 160], [214, 78, 96], d), b = mix([170, 40, 72], [120, 24, 56], d); a = mix(mix(a, [255, 160, 130], st), [196, 110, 160], en); b = mix(mix(b, [196, 70, 80], st), [104, 44, 92], en);
    full(c, [css(a), css(b)]); layer(x, .25, 180, (p, i, h) => { c.strokeStyle = '#ffffff22'; c.lineWidth = 34; c.beginPath(); c.moveTo(p, -20); c.quadraticCurveTo(p + 90 + Math.sin(t * 1.2 + i) * 14, 270, p, 560); c.stroke(); }); layer(x, .45, 220, (p, i, h) => { blob(c, p, -10 - (y * .2) % 40, 130, 70 + h * 40 + Math.sin(t * 2 + i) * 5, '#7a173a55'); blob(c, p + 100, 550, 150, 80 + h * 40 + Math.sin(t * 2 + i) * 5, '#7a173a55'); });
    c.strokeStyle = '#b81e4a66'; c.lineWidth = 5; layer(x, .35, 300, (p, i, h) => { c.beginPath(); c.moveTo(p, 40 + h * 60); c.bezierCurveTo(p + 60, 140, p - 40, 220, p + 50, 330); c.moveTo(p + 12, 180); c.lineTo(p + 80, 220 + h * 40); c.stroke(); }); for (let i = 0; i < 18; i++) { c.strokeStyle = '#ffffff66'; c.lineWidth = 2; c.beginPath(); c.arc((i * 149) % G.vw, 540 - (t * 34 + i * 77) % 560, 4 + i % 5 * 2, 0, TAU); c.stroke(); }
  },
  (c, x, y, t) => { full(c, ['#ff8fb0', '#ffe0e8']); layer(x, .08, 420, (a, i, h) => { const b = 400; rr(c, a, b - 230 - h * 50, 90, 320, 8, '#ffd5e2'); rr(c, a + 80, b - 150, 170, 240, 8, '#ffdfe9'); for (let k = 0; k < 4; k++) rr(c, a - 4 + k * 26, b - 250 - h * 50, 18, 30, 6, '#ffd5e2'); for (let k = 0; k < 6; k++) rr(c, a + 92 + k * 26, b - 168, 18, 26, 6, '#ffdfe9'); rr(c, a + 32, b - 180 - h * 50, 26, 40, 13, '#f59ab6'); line(c, [[a + 45, b - 250 - h * 50], [a + 45, b - 310 - h * 50]], '#d66a8c', 4); poly(c, [[a + 45, b - 310 - h * 50], [a + 90 + Math.sin(t * 4) * 5, b - 298 - h * 50], [a + 45, b - 284 - h * 50]], '#4a90f0'); }); layer(x, .3, 118, (a, i, h) => { rr(c, a, -50, 108, 120 + h * 20, 34, '#fff'); rr(c, a + 14, 10, 12, 44, 6, '#e4ecfa'); }); rr(c, -20, -40, G.vw + 40, 62, 0, '#f0688a'); layer(x, .45, 150, (a, i, h) => { rr(c, a, 360 + h * 24, 136, 160, 40, '#fffafc'); rr(c, a + 18, 384 + h * 24, 14, 50, 7, '#e8eefb'); blob(c, a + 68, 480, 90, 40, '#f5809c'); }); for (let i = 0; i < 12; i++) { const s = (t * .5 + hash(i)) % 1; c.globalAlpha = 1 - s; star4(c, hash(i + 5) * G.vw, 120 + hash(i + 9) * 260, 12 * s + 3, '#fff'); c.globalAlpha = 1; } },
  (c, x, y, t) => { full(c, ['#59b8ff', '#ffeccb']); layer(x, .06, 360, (a, i, h) => puff(c, a + t * 6 % 360, 80 + h * 80, .9 + h * .5, '#f3faff')); layer(x, .15, 130, (a, i, h) => { const H = 160 + h * 170; rr(c, a, 470 - H, 116, H, 6, ['#a9c8ee', '#bcd3f2', '#9dbde8'][((i % 3) + 3) % 3]); for (let k = 0; k < 12; k++) rr(c, a + 14 + (k % 3) * 34, 488 - H + (k / 3 | 0) * 34, 20, 20, 3, '#e4f1ff'); }); const F = ['apple', 'carrot', 'bread', 'milk', 'trout', 'cheese', 'orange', 'egg'], C3 = ['#ff8a65', '#4dc3a5', '#ffca4d', '#ba86f0', '#ff7f9f']; layer(x, .42, 270, (a, i, h) => { const col = C3[((i % 5) + 5) % 5], H = 230 + h * 50, b = 470; rr(c, a, b - H, 240, H, 10, '#fff3df'); rr(c, a, b - H, 240, 16, 6, col); rr(c, a + 20, b - 96, 120, 96, 6, '#7fc4e8'); rr(c, a + 160, b - 110, 58, 110, 6, '#8a5a3a'); for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#fff' : col; c.beginPath(); c.roundRect(a + k * 30, b - 146, 30, 36, [0, 0, 14, 14]); c.fill(); } blob(c, a + 120, b - H + 48, 36, 36, '#fff'); drawSprite(c, F[((i % 8) + 8) % 8], a + 120, b - H + 48, 52); }); },
  (c, x, y, t) => { const w = x + G.vw / 2; if (w > BIOME_X + 6 * BIOME_W) BIO.grass(c, x, t); else { const b = clamp((w - BIOME_X) / BIOME_W, 0, 5.999), i = b | 0, f = b - i; BIO[BIOMES[i]](c, x, t); if (f > .88 || f < .12) { const j = f > .5 ? i + 1 : i - 1, k = f > .5 ? (f - .88) / .24 : (.12 - f) / .24; if (j >= 0) { c.save(); c.globalAlpha = k; c.drawImage(snap(BIO[BIOMES[j] || 'grass'], x, t), 0, 0, G.vw, 540); c.restore(); } } } },
  (c, x, y, t) => { full(c, ['#8fd0f5', '#dff3ff']); layer(x, .2, 240, (a, i, h) => { rr(c, a + 6, 40, 228, 400, 16, '#ffffff66'); rr(c, a + 22, 60, 196, 120, 12, '#3a6ea8'); rr(c, a + 22, 60, 196, 120, 12, '#0e2b55'); c.strokeStyle = ['#5ff0a0', '#4de8ff', '#ffd23f'][((i % 3) + 3) % 3]; c.lineWidth = 4; c.beginPath(); for (let k = 0; k <= 180; k += 6) c.lineTo(a + 30 + k, 120 + Math.sin(k * .08 + t * 3 + i) * 28 * Math.sin(k * .02)); c.stroke(); }); layer(x, .4, 320, (a, i, h) => { const col = ['#ff7f9f', '#5ad0ff', '#8ce06a'][((i % 3) + 3) % 3]; rr(c, a, 220, 86, 250, 40, '#ffffffaa'); rr(c, a + 8, 300 + Math.sin(t + i) * 8, 70, 166, 30, col + 'cc'); for (let k = 0; k < 6; k++) blob(c, a + 20 + k * 9, 450 - (t * 46 + k * 31) % 130, 4, 4, '#fff'); rr(c, a - 6, 212, 98, 20, 8, '#7d8fb8'); rr(c, a + 33, -10, 20, 226, 6, '#a7b6d6'); rr(c, a + 43, 130, 290, 16, 8, '#a7b6d6'); blob(c, a + 190, 138, 18, 18, '#ffb92e'); line(c, [[a + 190, 138], [a + 190 + Math.cos(t + i) * 12, 138 + Math.sin(t + i) * 12]], '#472600', 3); }); },
  (c, x, y, t) => { const up = clamp(-y / 700, 0, 1); full(c, up > .5 ? ['#2a5fd0', '#9fd8ff'] : ['#4aa8f8', '#d8f3ff']); blob(c, G.vw * .82, 110, 54, 54, '#ffd23f'); blob(c, G.vw * .82, 110, 70 + Math.sin(t * 2) * 5, 70 + Math.sin(t * 2) * 5, '#ffe06644'); c.save(); c.translate(0, -y * .35); layer(x, .12, 380, (a, i, h) => { const p = 210 + h * 60; poly(c, [[a - 60, 520], [a + 150, p], [a + 360, 520]], '#8f9cc8'); poly(c, [[a + 150, p], [a + 98, p + 78], [a + 140, p + 62], [a + 170, p + 82], [a + 206, p + 82]], '#fff'); }); hills(c, x, .25, 450, 20, '#7fcf94'); c.fillStyle = '#3f9fe8'; c.fillRect(0, 480, G.vw, 900); c.restore(); layer(x, .35, 340, (a, i, h) => puff(c, a + (t * 10) % 340, 90 + h * 260 - y * .15 % 60, .9 + h, '#f3faff')); },
  (c, x, y, t) => { full(c, ['#4b2a9e', '#ff9ac0']); for (let i = 0; i < 40; i++) blob(c, hash(i) * G.vw, hash(i + 60) * 240, 1.6, 1.6, '#fff'); blob(c, G.vw * .7, 120, 44, 44, '#fff0c8'); layer(x, .12, 140, (a, i, h) => { const H = 180 + h * 190; rr(c, a, 480 - H, 124, H, 8, '#7a45c0'); for (let k = 0; k < 6; k++) { const n = 2 + (Math.sin(t * 4 + i * 2 + k) * .5 + .5) * 6 | 0; for (let q = 0; q < n; q++) rr(c, a + 12 + k * 17, 464 - q * 19, 12, 13, 3, q > 5 ? '#ff5da2' : q > 3 ? '#ffd23f' : '#4de8ff'); } }); layer(x, .4, 330, (a, i, h) => { const p = Math.abs(Math.sin(t * 4 + i)) * 6; rr(c, a, 230, 130, 250, 14, '#3a1f78'); blob(c, a + 65, 290, 30 + p / 2, 30 + p / 2, '#8f6bff'); blob(c, a + 65, 290, 14, 14, '#1c0f4d'); blob(c, a + 65, 390, 48 + p, 48 + p, '#8f6bff'); blob(c, a + 65, 390, 30 + p, 30 + p, '#5b3bd0'); blob(c, a + 65, 390, 12, 12, '#1c0f4d'); rr(c, a + 180, 400, 110, 18, 4, '#fff'); for (let k = 0; k < 5; k++) rr(c, a + 180 + k * 22, 400, 20, 76, 3, '#fff'); for (let k = 0; k < 4; k++) rr(c, a + 196 + k * 22, 400, 12, 46, 3, '#1c0f4d'); }); for (let i = 0; i < 12; i++) note(c, (i * 151 + t * 24) % (G.vw + 60) - 30, 100 + (i * 83) % 260 + Math.sin(t * 2 + i) * 18, ['#ffd23f', '#4de8ff', '#fff'][i % 3]); },
  (c, x, y, t) => { full(c, ['#3b2a7a', '#6f58b8']); layer(x, .15, 210, (a, i, h) => { poly(c, [[a, 0], [a + 130, 0], [a + 70, 140 + h * 110]], '#2d2062'); poly(c, [[a + 40, 540], [a + 210, 540], [a + 120, 330 + h * 60]], '#2d2062'); }); layer(x, .35, 260, (a, i, h) => { const col = ['#4de8ff', '#ff8fd0', '#ffd23f', '#8dff9a'][((i % 4) + 4) % 4]; c.globalAlpha = .25 + Math.sin(t * 2 + i) * .08; blob(c, a + 40, 420, 100, 90, col); c.globalAlpha = 1; poly(c, [[a, 470], [a + 14, 380 - h * 30], [a + 32, 470]], col); poly(c, [[a + 24, 470], [a + 48, 340 - h * 40], [a + 70, 470]], col + 'cc'); poly(c, [[a + 60, 470], [a + 84, 400], [a + 96, 470]], col + '99'); }); layer(x, .5, 320, (a, i, h) => poly(c, [[a, -5], [a + 180, -5], [a + 110, 100 + h * 90], [a + 80, 60]], '#1f1548')); },
  (c, x, y, t) => { full(c, ['#150d4a', '#6a3fc0', '#ff9ad0']); for (let i = 0; i < 80; i++) { c.globalAlpha = .4 + Math.sin(t * 2 + i) * .4; blob(c, (hash(i) * 2000 - x * .03 % 2000 + 4000) % G.vw, hash(i + 90) * 360, 1.8, 1.8, '#fff'); } c.globalAlpha = 1; blob(c, G.vw * .2, 130, 60, 60, '#e8dcff'); blob(c, G.vw * .2 + 18, 120, 52, 52, '#b9a0f0'); layer(x, .12, 430, (a, i, h) => { const b = 300 + h * 80; blob(c, a + 100, b + 16, 110, 30, '#4a2f9a'); poly(c, [[a + 10, b + 20], [a + 190, b + 20], [a + 100, b + 110]], '#3a2380'); rr(c, a + 70, b - 120, 60, 130, 6, '#8f6be0'); poly(c, [[a + 60, b - 118], [a + 140, b - 118], [a + 100, b - 180]], '#ffd23f'); rr(c, a + 90, b - 60, 20, 34, 10, '#ffe9a8'); }); layer(x, .3, 360, (a, i, h) => puff(c, a + (t * 8) % 360, 430 + h * 70, 1.4 + h, '#c79fee')); }
];
let snapCv; function snap(fn, x, t) { if (!snapCv) snapCv = document.createElement('canvas'); if (snapCv.width !== Math.ceil(G.vw)) { snapCv.width = Math.ceil(G.vw); snapCv.height = 540; } fn(snapCv.getContext('2d'), x, t); return snapCv; }
function star4(c, x, y, s, col) { poly(c, [[x, y - s], [x + s * .25, y - s * .25], [x + s, y], [x + s * .25, y + s * .25], [x, y + s], [x - s * .25, y + s * .25], [x - s, y], [x - s * .25, y - s * .25]], col); }
function note(c, x, y, col) { blob(c, x, y, 7, 5, col); line(c, [[x + 6, y - 1], [x + 6, y - 24], [x + 15, y - 18]], col, 3); }

/* Ground and platform colours: [top, soil, soil dots, platform, platform edge] */
const TILE = [['#63c74d', '#8a5a3a', '#744729', '#a8713f', '#7a4c28'], ['#ff8fa3', '#c9405e', '#b02f4e', '#ffb0bc', '#e0627c'], ['#ff9db5', '#e55f82', '#d04b70', '#ffffff', '#cfd9f2'], ['#b8c0d0', '#7f89a3', '#6d7791', '#ff7b5a', '#c94f33'], ['#63c74d', '#8a5a3a', '#744729', '#a8713f', '#7a4c28'], ['#e8f4ff', '#6f8fc0', '#5d7cae', '#4de0ff', '#1c8fc0'], ['#f2dc9a', '#d9b666', '#c49f50', '#ffffff', '#c9def5'], ['#ff7ac0', '#5a349e', '#4a2888', '#ffd23f', '#c98a10'], ['#8a78d8', '#3c2d78', '#302262', '#a08df0', '#6652b8'], ['#e2d4ff', '#7a5fc8', '#6a50b5', '#ffd98a', '#d09a3a']];
const BTILE = { forest: TILE[0], grass: ['#d6c44e', '#a8793f', '#936530', '#a8713f', '#7a4c28'], desert: ['#ffdb8a', '#e0a95a', '#cc9446', '#d9a05a', '#b57c3a'], ocean: ['#ffe6a8', '#d9b878', '#c4a262', '#ff9a8a', '#d96a5a'], pond: ['#7fc95a', '#6b5a3a', '#594a2e', '#a8713f', '#7a4c28'], polar: ['#ffffff', '#9fd0ea', '#86bddb', '#e4f7ff', '#8fcbe8'] };
function drawGround(c, s, vx, vy) {
  const x0 = Math.max(s.x, vx - 60), x1 = Math.min(s.x + s.w, vx + G.vw + 60); if (x1 <= x0) return; const y = s.y, bot = Math.min(s.y + s.h, vy + 580);
  const part = (a, b, T) => {
    c.fillStyle = T[1]; c.fillRect(a, y, b - a, bot - y); c.save(); c.beginPath(); c.rect(a, y, b - a, bot - y); c.clip();
    for (let i = Math.floor(a / 70) - 1; i * 70 < b + 70; i++) for (let j = 0; j < (bot - y) / 60; j++) { const h = hash(i * 13 + j * 7); if (h > .35) rr(c, i * 70 + h * 40, y + 34 + j * 60 + h * 16, 16 + h * 20, 9 + h * 8, 6, T[2]); }
    if (s.kind === 'cloud') { c.restore(); return; } c.restore(); rr(c, a, y - 3, b - a, 19, 4, T[0]); for (let i = Math.floor(a / 24); i * 24 < b; i++) { const bx = i * 24 + 12; if (bx > a + 8 && bx < b - 8) blob(c, bx, y + 14, 12, 6 + hash(i) * 7, T[0]); }
    c.fillStyle = '#ffffff44'; c.fillRect(a, y - 3, b - a, 4);
  };
  if (s.kind === 'cloud') { for (let i = Math.floor(x0 / 60); i * 60 < x1; i++) { const px = i * 60 + 30; if (px > s.x + 10 && px < s.x + s.w - 10) blob(c, px, y + 28, 48, 34 + hash(i) * 10, '#fff'); } rr(c, s.x, y, s.w, 50, 25, '#fff'); rr(c, s.x + 16, y + 34, s.w - 32, 26, 13, '#d9e8fa'); return; }
  if (s.kind === 'tooth') { rr(c, s.x, y, s.w, s.h + 10, 22, '#fff'); rr(c, s.x + 10, y + 12, 12, Math.max(10, s.h - 34), 6, '#dfe8f8'); rr(c, s.x + 4, y + 3, s.w - 8, 8, 4, '#ffffff'); return; }
  if (s.kind === 'ice') { rr(c, s.x, y, s.w, s.h, 8, '#bfeeff'); rr(c, s.x, y, s.w, 12, 6, '#fff'); for (let i = 0; i < s.w / 60; i++) line(c, [[s.x + 20 + i * 60, y + 24], [s.x + 40 + i * 60, y + 44]], '#fff', 4); return; }
  if (G.w === 4) { let a = x0; while (a < x1 - .5) { const i = a < BIOME_X ? -1 : Math.floor((a - BIOME_X) / BIOME_W), e = Math.min(x1, i < 0 ? BIOME_X : i > 5 ? x1 : BIOME_X + (i + 1) * BIOME_W); part(a, e, BTILE[biomeAt(a + .1)]); a = e; } return; }
  if (G.w === 6 && y < 400) { part(x0, x1, ['#8fd080', '#8a90b8', '#777da6']); return; }
  part(x0, x1, TILE[G.w]);
}
function drawPlat(c, s) {
  const T = G.w === 4 ? BTILE[biomeAt(s.x + s.w / 2)] : TILE[G.w], { x, y, w } = s;
  if (G.w === 6) { puff(c, x + w / 2, y + 16, w / 138, '#fff'); rr(c, x, y, w, 16, 8, '#fff'); return; }
  if (G.w === 3) { for (let k = 0; k < Math.ceil(w / 24); k++) { c.fillStyle = k % 2 ? '#fff' : T[3]; c.beginPath(); c.roundRect(x + k * 24, y, Math.min(24, w - k * 24), 28, [0, 0, 10, 10]); c.fill(); } rr(c, x - 4, y - 2, w + 8, 9, 4, T[4]); return; }
  if (G.w === 5) { rr(c, x, y, w, 18, 8, '#3a5f96'); rr(c, x, y, w, 8, 4, T[3]); rr(c, x + 10, y + 18, 12, 8, 3, '#ffb92e'); rr(c, x + w - 22, y + 18, 12, 8, 3, '#ffb92e'); return; }
  rr(c, x, y, w, 22, 9, T[4]); rr(c, x, y, w, 14, 7, T[3]); rr(c, x + 5, y + 2, w - 10, 4, 2, '#ffffff66'); if (G.w === 0) rr(c, x, y - 3, w, 8, 4, '#63c74d');
}

/* Confetti */
const CF = []; let cfOn = false;
function confetti(n = 90) {
  const cv = $('#confetti'), c = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight; for (let i = 0; i < n; i++) CF.push({ x: innerWidth / 2, y: innerHeight * .4, vx: rnd(-520, 520), vy: rnd(-700, -80), r: rnd(TAU), c: pick(['#4de8ff', '#ffd23f', '#ff6fa8', '#8dff9a', '#b48cff']) });
  if (cfOn) return; cfOn = true; let last = performance.now();
  (function f(now) { const dt = Math.min(.04, (now - last) / 1000); last = now; c.clearRect(0, 0, cv.width, cv.height); for (let i = CF.length; i--;) { const p = CF[i]; p.vy += 900 * dt; p.vx *= .99; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 6; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-6, -4, 12, 8 * Math.abs(Math.cos(p.r * 2))); c.restore(); if (p.y > cv.height + 20) CF.splice(i, 1); } if (CF.length) requestAnimationFrame(f); else { cfOn = false; c.clearRect(0, 0, cv.width, cv.height); } })(last);
}

/* ---------- 6. LEVEL BUILDING ---------- */
const G = { mode: 'title', w: 0, vw: 960, L: null, p: null, cam: { x: 0, y: 0 }, t: 0, paused: false, busy: false, energy: 5, keys: {}, fx: [], shots: [], shake: 0 };
class Level {
  constructor() { Object.assign(this, { solids: [], plats: [], objs: [], foes: [], orbs: [], springs: [], drafts: [], acid: [], ponds: [], pools: [], gates: [], signs: [], spawns: [{ x: 110, y: 440 }], top: 0, bot: 540, end: 0, low: [] }); }
  g(x, w, y = 440, kind = 'g') { this.solids.push({ x, y, w, h: 1400, kind }); this.end = Math.max(this.end, x + w); return this; }          // ground
  wall(x, y, w, h) { this.solids.push({ x, y, w, h, kind: 'wall' }); return this; }
  tooth(x, w, h, y = 440) { this.solids.push({ x, y: y - h, w, h, kind: 'tooth' }); return this; }
  pl(x, y, w, mv) { this.plats.push({ x, y, w, x0: x, y0: y, mv }); return this; }                                                            // platform, mv = [dx, dy, speed]
  obj(id, m, x, y = 440) { this.objs.push({ t: 'obj', id, m, x, y, home: [x, y], a: 0 }); return this; }
  npc(x, y = 440) { this.objs.push({ t: 'npc', x, y }); return this; }
  st(m, x, y = 440) { this.objs.push({ t: 'st', m, x, y }, { t: 'npc', x: x + 95, y, m }); return this; }                                      // mission station and helper
  gate(m, x, y = 440) { this.gates.push({ m, x, y, w: 26, up: 0 }); this.spawns[m + 1] = { x: x + 90, y }; return this; }
  gem(x, y = 440) { this.objs.push({ t: 'gem', x, y }); return this; }
  foe(x, r = 90, y = 440) { this.foes.push({ x, y, x0: x, r, dir: 1, dead: 0 }); return this; }
  orb(x, y, n = 4, dx = 42, arc = 0) { for (let i = 0; i < n; i++) this.orbs.push({ x: x + i * dx, y: y - Math.sin(i / (n - 1 || 1) * Math.PI) * arc }); return this; }
  spr(x, y = 440, pow = 1050) { this.springs.push({ x, y, pow, a: 0 }); return this; }
  pool(x, w, y, mode, top) { this.pools.push({ x, w, y, mode, top, s: 'liquid' }); this.objs.push({ t: 'con', x: x - 80, y, pool: this.pools.length - 1 }); return this; }
}
const LEVELS = [
  /* 1 Forest */ L => {
    L.g(-100, 1600).npc(260).pl(560, 345, 130).obj('butterfly', 0, 625, 345).orb(560, 290, 4).obj('fox', 0, 880).foe(1060, 90).pl(1130, 345, 120).pl(1290, 245, 130).obj('owl', 0, 1355, 245).orb(1510, 360, 4, 32, 60);
    L.g(1620, 1270).obj('snake', 0, 1760).obj('trout', 0, 2030).pl(1960, 330, 130).orb(1965, 290, 4).obj('frog', 0, 2290).foe(2430, 80).st(0, 2610).gate(0, 2800); L.ponds.push({ x: 1900, w: 260, y: 440 });
    L.g(3010, 1400).orb(2895, 360, 4, 32, 60).obj('sunflower', 1, 3130).spr(3290).pl(3350, 190, 170).obj('pine', 1, 3435, 190).orb(3360, 140, 4).obj('fern', 1, 3640).foe(3790, 80).pl(3900, 345, 130).obj('moss', 1, 3965, 345).st(1, 4110).gate(1, 4300);
    L.g(4530, 1000).pl(4420, 400, 90, [0, 60, 1]).pl(4650, 340, 110).pl(4800, 235, 130).obj('bat', 2, 4865, 235).obj('penguin', 2, 4990).foe(5090, 80).st(2, 5230).gate(2, 5410);
    L.g(5530, 1500).foe(5800, 100).foe(6100, 100).orb(5700, 310, 6).pl(5900, 345, 160).st(3, 6380).gem(6700); L.chaos = [6200, 230];
  },
  /* 2 Digestion: travel down through the body */ L => {
    L.top = -60; L.bot = 1240; L.g(-100, 1000).npc(240).tooth(380, 60, 46).tooth(440, 60, 76).obj('mouth', 0, 590).foe(740, 70).orb(380, 290, 4);
    L.wall(1060, -600, 190, 1560); [[985, 550], [900, 660], [985, 770], [900, 880], [985, 990]].forEach(q => L.pl(q[0], q[1], 75)); L.obj('oesophagus', 0, 937, 880).orb(1022, 520, 1).orb(937, 630, 1).orb(1022, 740, 1);
    L.g(900, 520, 1100).g(1580, 800, 1100).pl(1450, 1050, 100, [0, 34, 1.4]).obj('stomach', 0, 1750, 1100).foe(1920, 80, 1100).pl(1900, 1000, 130).orb(1905, 950, 4).spr(2160, 1100, 980); L.acid.push({ x: 1420, w: 160, y: 1130 }, { x: 2380, w: 150, y: 1130 });
    L.g(2530, 900, 1100).pl(2230, 880, 120).pl(2405, 1020, 90, [40, 0, 1.2]).orb(2240, 830, 3); for (let i = 0; i < 5; i++) L.tooth(2640 + i * 95, 44, 34 + (i % 2) * 30, 1100); L.obj('smallint', 0, 2960 + 230, 1100).foe(3320, 70, 1100).orb(2650, 990, 6, 80);
    L.g(3430, 1500, 1100).pl(3500, 1000, 120).pl(3650, 900, 140).obj('largeint', 0, 3720, 900).orb(3510, 950, 3).foe(3900, 110, 1100).obj('rectum', 0, 4130, 1100).st(0, 4380, 1100).gate(0, 4570, 1100);
    L.g(5050, 1100, 1100).pl(4950, 1040, 80, [0, 40, 1]).pl(5150, 1000, 120).pl(5300, 895, 140).obj('juices', 1, 5370, 895).orb(5310, 845, 3).obj('villi', 1, 5560, 1100).foe(5680, 70, 1100).st(1, 5850, 1100).gate(1, 6030, 1100); L.acid.push({ x: 4930, w: 120, y: 1130 });
    L.g(6150, 1400, 1100).foe(6400, 90, 1100).foe(6680, 90, 1100).pl(6480, 1000, 160).orb(6490, 950, 4).st(2, 6950, 1100).gem(7260, 1100); L.chaos = [6790, 890];
  },
  /* 3 Tooth Kingdom */ L => {
    L.g(-100, 1400).npc(240).tooth(470, 90, 60).obj('incisor', 0, 515, 380).foe(680, 80).tooth(830, 84, 80).tooth(918, 84, 150).tooth(1006, 80, 76).obj('canine', 0, 960, 290).orb(1110, 320, 5, 40, 40);
    L.g(1410, 1400).tooth(1480, 110, 70).pl(1650, 300, 120).orb(1660, 250, 3).obj('premolar', 0, 1710, 300).foe(1850, 90).tooth(2040, 130, 60).obj('molar', 0, 2105, 380).foe(2300, 80).st(0, 2480).gate(0, 2670);
    L.g(2930, 1300).obj('apple', 1, 3040).spr(3200).pl(3260, 180, 150).obj('chicken', 1, 3335, 180).orb(3265, 130, 4).foe(3480, 90).tooth(3620, 100, 70).obj('nuts', 1, 3670, 370).foe(3800, 60).st(1, 3930).gate(1, 4110);
    L.g(4350, 1200).pl(4240, 400, 90, [0, 50, 1.1]).obj('toothbrush', 2, 4470).pl(4620, 340, 120).pl(4790, 240, 130).obj('floss', 2, 4855, 240).foe(4700, 90).obj('dentist', 2, 5030).st(2, 5200).gate(2, 5390);
    L.g(5660, 1500).pl(5560, 390, 80).foe(5880, 90).foe(6100, 90).foe(6300, 70).tooth(5980, 90, 60).st(3, 6520).gem(6840); L.chaos = [6360, 230];
  },
  /* 4 Nutrition City */ L => {
    L.g(-100, 1500).npc(240).obj('bread', 0, 470).pl(580, 345, 144).obj('chicken', 0, 650, 345).pl(780, 245, 144).obj('oil', 0, 850, 245).orb(790, 190, 4).foe(960, 110).obj('orange', 0, 1200).orb(1410, 350, 4, 32, 50);
    L.g(1530, 1500).spr(1640).pl(1700, 190, 168).obj('milk', 0, 1780, 190).orb(1705, 140, 4).foe(1900, 90).pl(2000, 345, 144).obj('broccoli', 0, 2070, 345).obj('water', 0, 2290).foe(2430, 70).st(0, 2610).gate(0, 2800);
    L.g(3260, 1150).pl(3060, 400, 120, [50, 0, 1.1]).orb(3060, 340, 4).obj('rice', 1, 3390).pl(3500, 345, 120).pl(3650, 245, 144).obj('apple', 1, 3720, 245).foe(3600, 90).obj('cola', 1, 3880).st(1, 4040).gate(1, 4230);
    L.g(4530, 900).orb(4420, 360, 3, 40, 40).pl(4430, 400, 80).foe(4700, 80).pl(4790, 340, 144).obj('egg', 2, 4860, 340).orb(4800, 290, 3).st(2, 5060).gate(2, 5250);
    L.g(5540, 1500).pl(5450, 400, 72).foe(5750, 90).foe(6020, 90).pl(5860, 345, 168).orb(5870, 290, 4).st(3, 6330).gem(6650); L.chaos = [6150, 230];
  },
  /* 5 Habitats */ L => {
    L.g(-100, 4950).npc(230); BIOMES.forEach((b, i) => L.signs.push({ t: 'sign', b, x: BIOME_X + BIOME_W * i + 330, y: 440 })); L.low.push({ x: BIOME_X + 2 * BIOME_W, w: BIOME_W });
    L.obj('camel', 0, 560).obj('squirrel', 0, 1230).obj('lion', 0, 1890).obj('clownfish', 0, 2560).obj('polarbear', 0, 3200).obj('frog', 0, 3880).foe(950, 60).foe(1620, 60).foe(2880, 70).foe(3560, 70);
    L.pl(880, 345, 120).orb(890, 290, 3).pl(1500, 345, 130).orb(1510, 290, 3).pl(2180, 330, 120).pl(2280, 210, 110).orb(2285, 150, 3).pl(2800, 345, 120).orb(2810, 290, 3).pl(4180, 345, 120).orb(4190, 290, 3).st(0, 4580).gate(0, 4770);
    L.g(4970, 1420).obj('grass', 1, 5080).pl(5190, 345, 130).obj('grasshopper', 1, 5255, 345).spr(5430).pl(5480, 180, 150).obj('bluebird', 1, 5555, 180).orb(5490, 130, 3).foe(5640, 80).pl(5750, 340, 120).pl(5890, 240, 110).obj('hawk', 1, 5945, 240).obj('mushroom', 1, 5990).st(1, 6120).gate(1, 6300);
    L.g(6520, 900).pl(6420, 400, 80, [0, 40, 1]).obj('snake', 2, 6650).foe(6800, 80).pl(6890, 340, 130).obj('eagle', 2, 6955, 340).st(2, 7130).gate(2, 7320);
    L.g(7540, 1500).foe(7760, 90).foe(8050, 90).pl(7880, 345, 150).orb(7890, 290, 4).st(3, 8330).gem(8650); L.chaos = [8150, 230];
  },
  /* 6 Laboratory */ L => {
    L.g(-100, 1400).npc(240).obj('ice', 0, 470).pl(580, 345, 130).obj('stone', 0, 645, 345).foe(760, 90).obj('water', 0, 930).pl(1030, 345, 120).pl(1180, 245, 120).obj('milk', 0, 1240, 245).orb(1040, 290, 3);
    L.g(1420, 1200).orb(1308, 360, 4, 32, 50).obj('balloon', 0, 1560).foe(1720, 90).pl(1850, 345, 130).obj('steam', 0, 1915, 345).st(0, 2110).gate(0, 2300);
    L.pool(2620, 330, 440, 'cool').g(2950, 450).obj('spoon', 1, 3060).foe(3180, 60).pool(3400, 220, 440, 'heat', 90).g(3620, 1250, 210).orb(3480, 330, 4, 0).obj('drop', 1, 3760, 210).foe(3920, 80, 210).st(1, 4130, 210).gate(1, 4320, 210); for (let i = 0; i < 4; i++) L.orb(3510, 360 - i * 55, 1);
    L.pool(4870, 330, 210, 'cool').g(5200, 900).obj('honey', 2, 5420).pl(5550, 345, 120).orb(5560, 290, 3).foe(5640, 80).st(2, 5800).gate(2, 5990);
    L.g(6220, 1450).pl(6120, 390, 80, [0, 40, 1]).foe(6450, 90).foe(6720, 90).pl(6560, 345, 150).orb(6570, 290, 4).st(3, 7000).gem(7330); L.chaos = [6830, 230];
  },
  /* 7 Water cycle: sea, sky, mountain */ L => {
    L.top = -1000; L.bot = 560; L.g(-100, 2110).npc(240).pl(560, 345, 130).pl(700, 245, 140).obj('sun', 0, 770, 245).orb(570, 290, 3).foe(900, 100).obj('water', 0, 1120).foe(1270, 60).st(0, 1410).gate(0, 1600); L.ponds.push({ x: 1010, w: 220, y: 440 });
    L.drafts.push({ x: 1800, y: -600, w: 170, h: 1040 }); for (let i = 0; i < 10; i++) L.orb(1885, 330 - i * 85, 1);
    L.g(2010, 480, -420).g(2620, 300, -420, 'cloud').obj('cloud', 1, 2770, -420).pl(2960, -470, 110, [0, 40, 1]).g(3110, 300, -500, 'cloud').obj('rain', 1, 3260, -500).orb(3120, -560, 5).g(3520, 560, -440, 'cloud').foe(3600, 50, -440).st(1, 3760, -440).gate(1, 3950, -440);
    L.g(4190, 290, -360); [[4480, -230], [4770, -90], [5060, 50], [5350, 190]].forEach((q, i) => { L.g(q[0], 290, q[1]).orb(q[0] + 60, q[1] - 60, 4); if (i % 2) L.foe(q[0] + 150, 70, q[1]); L.solids[L.solids.length - 1].x = q[0]; });
    L.g(5640, 1150, 320).obj('lake', 2, 5880, 320).foe(6050, 70, 320).st(2, 6250, 320).gate(2, 6440, 320); L.ponds.push({ x: 5780, w: 200, y: 320 });
    L.g(6790, 1500).foe(7000, 90).foe(7280, 90).pl(7120, 345, 150).orb(7130, 290, 4).st(3, 7560).gem(7890); L.chaos = [7390, 230];
  },
  /* 8 Sound City */ L => {
    L.g(-100, 1300).npc(240).obj('drum', 0, 480).spr(640).pl(700, 190, 170).obj('guitar', 0, 785, 190).orb(705, 140, 4).foe(900, 100).pl(1010, 345, 120).obj('bell', 0, 1070, 345).spr(1170, 440, 900).orb(1210, 280, 4, 40, 60);
    L.g(1360, 1400).foe(1520, 90).obj('speaker', 0, 1680).pl(1790, 345, 120).pl(1940, 245, 140).obj('band', 0, 2010, 245).orb(1950, 190, 3).foe(2150, 90).st(0, 2370).gate(0, 2570);
    L.g(3120, 1100).spr(2710).pl(2810, 250, 100).pl(2970, 250, 100, [0, 60, 1.3]).orb(2815, 200, 3).obj('flute', 1, 3010 + 220).foe(3380, 90).pl(3490, 340, 120).pl(3640, 240, 130).obj('ear', 1, 3705, 240).st(1, 3850).gate(1, 4040);
    L.g(4340, 1150).pl(4240, 390, 80, [0, 40, 1.2]).obj('wood', 2, 4470).spr(4610, 440, 1150).pl(4670, 110, 160).obj('moon', 2, 4750, 110).orb(4680, 60, 4).foe(4850, 90).st(2, 5110).gate(2, 5300);
    L.g(5590, 1500).pl(5510, 390, 70).foe(5800, 90).spr(5930).pl(6000, 200, 160).orb(6010, 150, 4).foe(6120, 90).st(3, 6420).gem(6740); L.chaos = [6260, 230];
  },
  /* 9 Light Kingdom */ L => {
    L.dark = 1; L.g(-100, 1400).npc(230).obj('torch', 0, 430).pl(560, 345, 130).obj('bulb', 0, 625, 345).foe(760, 80).obj('fire', 0, 940).pl(1050, 345, 110).pl(1180, 245, 130).obj('star', 0, 1245, 245).orb(1060, 290, 3);
    L.g(1420, 1300).orb(1308, 360, 4, 32, 50).foe(1580, 80).pl(1690, 340, 120).pl(1840, 235, 140).obj('sun', 0, 1910, 235).obj('moon', 0, 2070).st(0, 2280).gate(0, 2470);
    L.g(2840, 1000).orb(2730, 360, 3, 40, 50).pl(2740, 400, 70).obj('mirror', 1, 2970).foe(3100, 70).pl(3190, 340, 130).obj('book', 1, 3255, 340).st(1, 3440).gate(1, 3630);
    L.g(3960, 1900).pl(3860, 400, 80, [0, 50, 1]).obj('glass', 2, 4080).pl(4190, 345, 130).obj('frosted', 2, 4255, 345).foe(4390, 80).obj('wood', 2, 4530).spr(4680).pl(4730, 190, 150).obj('plastic', 2, 4805, 190).orb(4735, 140, 3).obj('cardboard', 2, 5000).foe(5150, 70).st(2, 5340).gate(2, 5530);
    L.g(5980, 1500).pl(5880, 390, 80).foe(6200, 90).foe(6480, 90).pl(6320, 345, 150).orb(6330, 290, 4).st(3, 6770).gem(7090); L.chaos = [6600, 230];
  },
  /* 10 Sky Fortress */ L => {
    for (let i = 0; i < 9; i++) { const x = i * 700 - (i ? 0 : 100), y = 440 - (i % 3) * 45; L.g(x, i ? 580 : 680, y); if (!i) L.npc(200); L.st(i, i * 700 + (i ? 250 : 340), y).gate(i, i * 700 + 520, y); L.orb(i * 700 + 590, y - 90, 3, 40, 30); }
    L.g(6300, 900).gem(6700);
  }
];

/* ---------- 7. GAME ENGINE ---------- */
const cv = $('#cv'), ctx = cv.getContext('2d');
function resize() {
  const w = innerWidth, h = innerHeight; G.vw = clamp(540 * w / h, 720, 1340); const s = Math.min(w / G.vw, h / 540), k = Math.min(2, window.devicePixelRatio || 1);
  cv.style.width = G.vw * s + 'px'; cv.style.height = 540 * s + 'px'; cv.width = Math.round(G.vw * s * k); cv.height = Math.round(540 * s * k); G.scale = s; G.px = s * k;
}
addEventListener('resize', resize);
const WD = () => WORLDS[G.w];
const isDone = m => WD().exam ? save.exam[m] !== undefined : save.stars[G.w + '-' + m] !== undefined;
const current = () => { const n = WD().missions.length; for (let m = 0; m < n; m++) if (!isDone(m)) return m; return n; };
const found = id => !!save.cards[G.w + ':' + id];
const missing = m => ((WD().missions[m] || {}).find || []).filter(id => !found(id));

function startWorld(w) {
  if (w === 9 && Object.keys(save.exam).length >= 9) save.exam = {};
  G.w = w; G.mode = 'play'; G.paused = G.busy = false; const L = G.L = new Level(); LEVELS[w](L); L.w = L.end - 40;
  const m = current(), s = m >= WD().missions.length ? L.spawns[0] : L.spawns[m];
  L.gates.forEach(g => { if (isDone(g.m)) g.up = 1; });
  if (w === 4) L.objs.forEach(o => { if (o.t === 'obj' && o.m === 0 && found(o.id)) { const sg = L.signs.find(q => BIO_OF[o.id] === q.b); o.x = sg.x + 110; } });
  G.p = { x: s.x, y: s.y, vx: 0, vy: 0, dir: 1, on: true, t: 0, inv: 0, coy: 0, buf: 0, safe: { ...s }, carry: null, trail: [] };
  G.energy = 5; G.fx = []; G.shots = []; G.shotT = 3; G.chaosGone = m >= WD().missions.length ? 99 : 0; G.talked = m > 0; G.darkNow = null;
  G.cam.x = clamp(s.x - G.vw / 2, 0, L.w - G.vw); G.cam.y = clamp(s.y - 360, L.top, L.bot - 540); save.at = w; store();
  $('#screen').hidden = true; $('#hud').hidden = false; $('#touch').hidden = !matchMedia('(pointer:coarse)').matches; bust($('#face'), LOOKS[save.look]); updateHud(true);
  if (m === 0) { G.talked = true; talk(WD().intro); } else toast(`${WD().name}: ${m < WD().missions.length ? 'mission ' + (m + 1) : 'all missions complete'}`);
}
const BIO_OF = { squirrel: 'forest', camel: 'desert', clownfish: 'ocean', lion: 'grass', frog: 'pond', polarbear: 'polar' };
const BIO_NAME = { forest: 'Forest', desert: 'Desert', ocean: 'Ocean', grass: 'Grassland', pond: 'Pond', polar: 'Polar region' };
const BIO_HINT = { squirrel: 'The squirrel needs trees to climb and nuts to eat.', camel: 'The camel has wide feet for walking on hot sand.', clownfish: 'The clownfish needs salty water and coral.', lion: 'The lion hunts in wide, open, grassy places.', frog: 'The frog needs fresh water to lay its eggs.', polarbear: 'The polar bear has thick fur. It needs snow and ice.' };

/* ---- HUD ---- */
const PHASES = ['Explore', 'Discover', 'Learn', 'Experiment', 'Solve', 'Challenge', 'Reward'];
function objective() {
  const W = WD(), m = current(), M = W.missions[m];
  if (!M) return [save.crystals.includes(G.w) && !W.exam ? 'World complete! Touch the crystal to leave.' : 'Take the Knowledge Crystal!', 6];
  const miss = missing(m).length, n = (M.find || []).length; let ph = M.boss ? 5 : m === 0 ? (miss === n ? 0 : miss ? 1 : 2) : m === 1 ? 3 : 4;
  if (W.exam) return [`Door ${m + 1} of 9: <em>${M.t}</em>`, 5];
  if (G.p && G.p.carry) return [`Carry the ${W.cards[G.p.carry.id][0].toLowerCase()} to its habitat sign`, 1];
  return [miss ? `${M.go} <em>${n - miss}/${n}</em>` : M.boss ? `<em>${M.go}</em>` : `Go to the glowing station: <em>${M.t}</em>`, ph];
}
function updateHud() {
  if (G.mode !== 'play') return; const [o, ph] = objective(); $('#objective').innerHTML = o;
  $('#phases').innerHTML = PHASES.map((p, i) => `<li class="${i < ph ? 'done' : i === ph ? 'now' : ''}">${p}</li>`).join('');
  $('#hudName').textContent = save.name || 'Explorer'; $('#hudLevel').textContent = `Level ${level()} ${rank()}`;
  $('#hudEnergy').style.width = G.energy * 20 + '%'; $('#hudEnergy').parentNode.classList.toggle('low', G.energy < 3); $('#hudXp').style.width = (save.xp % 300) / 3 + '%'; $('#hudXpT').textContent = save.xp + ' XP';
  $('#hudCrystals').innerHTML = WORLDS.slice(0, 9).map((w, i) => `<img src="assets/sprites/crystal.svg" alt="${w.name} crystal${save.crystals.includes(i) ? ' (collected)' : ''}" title="${w.name}" class="${save.crystals.includes(i) ? 'got' : ''}" style="--h:${i * 40}deg">`).join('');
}

/* ---- Dialogue ---- */
let dlg = null;
function talk(lines, done, who) {
  who = who || WD().npc; dlg = { lines: [...lines], i: 0, done }; G.busy = true; G.keys = {}; const D = $('#dialog'); D.hidden = false; $('.who', D).textContent = who.name; bust($('canvas', D), who, 0); nextLine(true);
}
function nextLine(first) {
  if (!dlg) return; if (!first) { SFX.click(); dlg.i++; }
  if (dlg.i >= dlg.lines.length) { const f = dlg.done; dlg = null; $('#dialog').hidden = true; G.busy = false; if (f) f(); return; }
  const t = dlg.lines[dlg.i], P = $('#dialog p'); $('#dialog button').textContent = dlg.i < dlg.lines.length - 1 ? 'Next' : 'OK'; P.textContent = t; SFX.talk(); setTimeout(() => SFX.talk(), 90);
}
$('#dialog').onclick = () => nextLine();

/* ---- Discovery card ---- */
function showCard(w, id, then) {
  const [t, tag, facts, st] = WORLDS[w].cards[id], P = $('#panel'), was = G.busy; G.busy = true; P.hidden = false; SFX.open();
  P.innerHTML = `<div class="card" role="dialog" aria-label="${t}"><div><div class="pic">${spr(id)}</div>${st ? '<div class="pt" style="margin-top:10px"></div>' : ''}</div><div><span class="tag">${tag}</span><h2>${t}</h2><ul>${facts.map(f => `<li>${f}</li>`).join('')}</ul><div class="row"><button class="btn small" id="cOk">Got it!</button>${INSTR[id] ? '<button class="btn small alt" id="cPlay">Play it</button>' : ''}</div></div></div>`;
  if (st) { const s = new Particles(5, 5, 250, 140, 30); mkCanvas($('.pt', P), 260, 150, (c, T, dt) => { c.fillStyle = '#0b1240'; c.fillRect(0, 0, 260, 150); s.step(st, dt); s.draw(c); }).style.cssText += ';width:100%;border-radius:12px;display:block'; }
  const pl = $('#cPlay', P); if (pl) { INSTR[id](); pl.onclick = () => { INSTR[id](); const i = $('.pic .sp', P); i.style.animation = 'none'; void i.offsetWidth; i.style.animation = 'shake .25s 3'; }; }
  const ok = $('#cOk', P); setTimeout(() => ok.focus(), 30); ok.onclick = () => { P.hidden = true; P.innerHTML = ''; G.busy = was; SFX.click(); if (then) then(); };
}

/* ---- Interaction ---- */
function things() { const L = G.L; return [...L.objs, ...L.signs].filter(o => !(o.t === 'gem' && current() < WD().missions.length) && o !== G.p.carry && !(o.t === 'npc' && o.m !== undefined && Math.abs(o.x - G.p.x) > G.vw)); }
function nearest() {
  let best = null, bd = 1e9; const p = G.p;
  things().forEach(o => { if (o.t === 'gem') return; if (p.carry && o.t !== 'sign') return; if (!p.carry && o.t === 'sign') return; const dx = Math.abs(o.x - p.x), dy = Math.abs(o.y - p.y); if (dx < 74 && dy < 90) { let d = dx + dy; if (o.t === 'obj' && !found(o.id)) d -= 30; if (o.t === 'npc') d += 25; if (d < bd) { bd = d; best = o; } } }); return best;
}
function verb(o) { return o.t === 'npc' ? 'Talk' : o.t === 'st' ? (isDone(o.m) ? 'Play again' : 'Start') : o.t === 'con' ? (G.L.pools[o.pool].s === 'liquid' ? (G.L.pools[o.pool].mode === 'cool' ? 'Cool' : 'Heat') : 'Reset') : o.t === 'sign' ? 'Release here' : G.w === 4 && o.m === 0 && !found(o.id) ? 'Carry' : G.w === 7 && INSTR[o.id] ? 'Play' : G.w === 3 ? 'Collect' : 'Study'; }
function interact(o) {
  if (!o || G.busy || G.paused) return; const W = WD(), L = G.L, p = G.p; p.vx = 0;
  if (o.t === 'npc') { const m = current(), M = W.missions[m], miss = missing(m);
    talk(!M ? [W.outro] : W.exam ? ['Walk to the next glowing door. Read carefully, and trust what you know.'] : miss.length ? [`Mission ${m + 1}: ${M.t}.`, W.missions[m].carry ? BIO_HINT[miss[0]] : `You still need to find: ${miss.map(i => W.cards[i][0].toLowerCase()).join(', ')}. Follow the yellow arrow!`] : M.boss ? ['Professor Chaos is ahead! Dodge his orbs and reach the glowing station.'] : [`You found everything! Go to the glowing station and press E.`]); return; }
  if (o.t === 'obj') {
    if (W.missions[o.m].carry && !found(o.id)) { p.carry = o; SFX.open(); toast(BIO_HINT[o.id]); updateHud(); return; }
    discover(o); return;
  }
  if (o.t === 'sign') { const a = p.carry; if (!a) return;
    if (BIO_OF[a.id] === o.b) { p.carry = null; a.x = o.x + 110; a.y = o.y; SFX.good(); burst(a.x, a.y - 40, '#8dff9a', 16); discover(a); } else { SFX.bad(); toast(`This is the ${BIO_NAME[o.b].toLowerCase()}. ${BIO_HINT[a.id]}`); } return; }
  if (o.t === 'con') { const q = L.pools[o.pool]; L.solids = L.solids.filter(s => s.q !== q); L.drafts = L.drafts.filter(s => s.q !== q);
    if (q.s === 'liquid') { q.s = q.mode === 'cool' ? 'solid' : 'gas'; if (q.s === 'solid') { L.solids.push({ x: q.x, y: q.y + 4, w: q.w, h: 70, kind: 'ice', q }); toast('Freezing! The liquid water became solid ice. You can walk on it.'); } else { L.drafts.push({ x: q.x + 10, y: q.top, w: q.w - 20, h: q.y + 90 - q.top, q }); toast('Evaporation! The water became a gas. Jump in and ride the steam up!'); } } else { q.s = 'liquid'; toast('The water is liquid again.'); } SFX.gate(); burst(q.x + q.w / 2, q.y, '#bfeeff', 24); return; }
  if (o.t === 'st') {
    const m = current(), miss = missing(o.m);
    if (o.m > m) { toast('Finish the earlier mission first.'); SFX.bad(); return; }
    if (miss.length && !isDone(o.m)) { const n = W.missions[o.m].find.length; talk([`Not yet! Explore first. You have found ${n - miss.length} of ${n}. Look for: ${miss.map(i => W.cards[i][0].toLowerCase()).join(', ')}.`]); return; }
    if (W.exam && isDone(o.m)) { toast('This door is already open.'); return; }
    runMission(G.w, o.m, () => missionDone(o.m));
  }
}
function discover(o) {
  const key = G.w + ':' + o.id, first = !save.cards[key]; o.a = 1; burst(o.x, o.y - 40, '#ffe066', 14);
  showCard(G.w, o.id, () => {
    if (first) { save.cards[key] = 1; addXp(10); const m = current(), left = missing(m).length; updateHud(); if (!left && WD().missions[m] && (WD().missions[m].find || []).includes(o.id)) { toast('You found everything! Go to the glowing station.', 'gold'); SFX.gate(); }
      const total = WORLDS.slice(0, 9).reduce((n, w) => n + Object.keys(w.cards).length, 0); if (Object.keys(save.cards).length >= total) award('Curious Mind', 'book'); }
  });
}
function missionDone(m) {
  const L = G.L, g = L.gates.find(q => q.m === m); if (g && !g.up) { g.up = .01; SFX.gate(); G.shake = .5; toast('The barrier is open!', 'gold'); }
  G.energy = 5; G.shots = []; updateHud(); if (current() >= WD().missions.length) { if (!G.chaosGone) G.chaosGone = .01; setTimeout(() => { if (G.mode === 'play' && !G.busy) talk([WD().outro]); }, 900); }
}
function burst(x, y, col, n = 10) { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(60, 240); G.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, l: rnd(.4, .9), c: col }); } }
function hurt(dx = 0) {
  const p = G.p; if (p.inv > 0) return; G.energy--; p.inv = 1.6; p.vx = dx; p.vy = -380; SFX.hurt(); G.shake = .3; burst(p.x, p.y - 30, '#ff8a8a', 10);
  if (G.energy <= 0) { G.energy = 5; p.x = p.safe.x; p.y = p.safe.y; p.vx = p.vy = 0; toast('You needed a rest. Your energy is full again!'); } updateHud();
}
function respawn() { const p = G.p; p.x = p.safe.x; p.y = p.safe.y - 4; p.vx = p.vy = 0; p.trail = []; }

/* ---- Update ---- */
function update(dt) {
  const L = G.L, p = G.p, K = G.keys; G.t += dt;
  L.plats.forEach(s => { if (!s.mv) return; const a = Math.sin(G.t * s.mv[2]), nx = s.x0 + s.mv[0] * a, ny = s.y0 + s.mv[1] * a; s.dx = nx - s.x; s.dy = ny - s.y; s.x = nx; s.y = ny; });
  L.gates.forEach(g => { if (g.up > 0 && g.up < 1) g.up = Math.min(1, g.up + dt * 1.2); });
  for (let i = G.fx.length; i--;) { const f = G.fx[i]; f.l -= dt; f.vy += 500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.l <= 0) G.fx.splice(i, 1); }
  if (G.chaosGone && G.chaosGone < 5) G.chaosGone += dt; G.shake = Math.max(0, G.shake - dt); L.springs.forEach(s => s.a = Math.max(0, s.a - dt * 4)); L.objs.forEach(o => { if (o.a) o.a = Math.max(0, o.a - dt * .5); });
  if (G.busy) { p.run = 0; moveCam(dt); return; }

  const low = L.low.some(q => p.x > q.x && p.x < q.x + q.w), dir = (K.right ? 1 : 0) - (K.left ? 1 : 0), acc = p.on ? 2600 : 1700;
  if (dir) { p.vx = clamp(p.vx + dir * acc * dt, -275, 275); p.dir = dir; } else p.vx = Math.abs(p.vx) < acc * dt ? 0 : p.vx - Math.sign(p.vx) * acc * dt;
  p.coy = p.on ? .1 : p.coy - dt; p.buf -= dt; p.inv -= dt; p.drop = (p.drop || 0) - dt; if (K.down) p.drop = .15;
  if (p.buf > 0 && (p.coy > 0 || (low && p.vy > -40))) { p.vy = low ? -430 : -730; p.buf = p.coy = 0; p.on = false; SFX.jump(); burst(p.x, p.y, low ? '#dff6ff' : '#ffffffaa', 4); }
  if (!K.jump && p.vy < -260 && !p.launched && !low) p.vy += 2600 * dt; if (p.vy >= 0) p.launched = false;
  const dr = L.drafts.find(q => p.x > q.x && p.x < q.x + q.w && p.y > q.y && p.y < q.y + q.h + 30);
  if (dr) p.vy = lerp(p.vy, p.y < dr.y + 60 ? -30 : -430, dt * 6); else p.vy = Math.min(p.vy + (low ? 620 : 1900) * dt, low ? 190 : 820);

  const hw = 13, h = 56, walls = [...L.solids, ...L.gates.filter(g => g.up < 1).map(g => ({ x: g.x, y: g.y - 1500, w: g.w, h: 1500 }))];
  p.x = clamp(p.x + p.vx * dt, 20, L.w - 20);
  for (const s of walls) if (p.x + hw > s.x && p.x - hw < s.x + s.w && p.y > s.y + 2 && p.y - h < s.y + s.h) { p.x = p.x < s.x + s.w / 2 ? s.x - hw : s.x + s.w + hw; p.vx = 0; }
  const py = p.y; p.y += p.vy * dt; p.on = false; let ground = null;
  for (const s of walls) if (p.x + hw > s.x + .5 && p.x - hw < s.x + s.w - .5 && p.y > s.y && p.y - h < s.y + s.h) { if (py <= s.y + 12 && p.vy >= 0) { p.y = s.y; p.vy = 0; p.on = true; ground = s; } else if (p.vy < 0) { p.y = s.y + s.h + h + .1; p.vy = 0; } }
  if (p.vy >= 0 && !(p.drop > 0)) for (const s of L.plats) if (p.x + hw > s.x && p.x - hw < s.x + s.w && py <= s.y - (s.dy || 0) + 6 && p.y >= s.y - 1) { p.y = s.y; p.vy = 0; p.on = true; if (s.mv) { p.x += s.dx; p.y = s.y + .5; } }
  if (ground && (ground.kind === 'g' || ground.kind === 'cloud') && p.x > ground.x + 50 && p.x < ground.x + ground.w - 50 && !L.foes.some(f => !f.dead && Math.abs(f.x - p.x) < 130)) p.safe = { x: p.x, y: p.y };
  p.run = p.on ? Math.abs(p.vx) / 275 : 0; p.t += dt * (p.run ? Math.max(.5, p.run) : 1);
  if (p.run > .8 && Math.random() < .12) G.fx.push({ x: p.x, y: p.y, vx: -p.dir * 30, vy: -40, l: .35, c: '#ffffff88' });

  L.springs.forEach(s => { if (p.vy > 0 && Math.abs(p.x - s.x) < 40 && p.y > s.y - 24 && p.y < s.y + 14) { p.vy = -s.pow; p.launched = true; p.on = false; p.y = s.y - 25; s.a = 1; SFX.spring(); if (G.w === 7) INSTR.drum(.5); } });
  L.springs.forEach(s => { if (p.on && Math.abs(p.x - s.x) < 30 && Math.abs(p.y - s.y) < 4) { p.vy = -s.pow; p.launched = true; p.on = false; s.a = 1; SFX.spring(); } });
  for (let i = L.orbs.length; i--;) { const o = L.orbs[i]; if (Math.abs(o.x - p.x) < 30 && Math.abs(o.y - (p.y - 28)) < 42) { L.orbs.splice(i, 1); save.orbs++; save.xp += 2; SFX.orb(); burst(o.x, o.y, '#4de8ff', 5); if (save.orbs === 100) award('Atom Collector', 'juices'); updateHud(); } }
  L.foes.forEach(f => {
    if (f.dead) { f.dead += dt; return; } f.x += f.dir * 55 * dt; if (Math.abs(f.x - f.x0) > f.r) { f.dir = f.x > f.x0 ? -1 : 1; f.x = clamp(f.x, f.x0 - f.r, f.x0 + f.r); }
    if (Math.abs(f.x - p.x) < 30 && p.y > f.y - 38 && p.y - h < f.y) { if (p.vy > 80 && p.y < f.y - 8) { f.dead = .01; p.vy = K.jump ? -700 : -460; p.launched = true; SFX.stomp(); burst(f.x, f.y - 16, '#d9b8ff', 14); save.squashed++; save.xp += 10; if (save.squashed === 15) award('Muddle Buster', 'fire'); store(); updateHud(); } else hurt(p.x < f.x ? -320 : 320); }
  });
  L.foes = L.foes.filter(f => f.dead < .5);
  L.acid.forEach(a => { if (p.x > a.x && p.x < a.x + a.w && p.y > a.y) { hurt(); respawn(); p.vy = 0; } });
  if (p.y > L.bot + 70) { if (p.inv > 0) p.inv = 0; hurt(); respawn(); }
  // Professor Chaos throws orbs in the last part of each world
  const W = WD(), bm = W.missions.findIndex(q => q.boss);
  if (L.chaos && bm >= 0 && current() === bm && p.x > L.spawns[bm].x - 60) { G.shotT -= dt; if (G.shotT <= 0) { G.shotT = 2.6; const [bx, by] = L.chaos, d = clamp(p.x - bx, -600, 600); if (Math.abs(p.x - bx) < 640 && Math.abs(p.x - bx) > 60) { G.shots.push({ x: bx, y: by + 20, vx: d / 1.25, vy: -190 }); tone(500, .2, 'sawtooth', .05, 200); } } }
  for (let i = G.shots.length; i--;) { const s = G.shots[i]; s.vy += 520 * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (Math.hypot(s.x - p.x, s.y - p.y + 28) < 32) { hurt(s.vx > 0 ? 260 : -260); G.shots.splice(i, 1); } else if (s.y > L.bot - 100) { burst(s.x, s.y, '#ff6fa8', 8); G.shots.splice(i, 1); } }
  if (p.carry) { p.carry.x = p.x; p.carry.y = p.y - 58; }
  p.trail.push([p.x, p.y]); if (p.trail.length > 26) p.trail.shift();
  const gem = L.objs.find(o => o.t === 'gem'); if (gem && current() >= W.missions.length && Math.abs(gem.x - p.x) < 44 && Math.abs(gem.y - p.y) < 90) { worldComplete(); return; }
  moveCam(dt);
}
function moveCam(dt) { const L = G.L, p = G.p; const tx = clamp(p.x - G.vw / 2 + p.dir * 60, 0, Math.max(0, L.w - G.vw)), ty = clamp(p.y - 360, L.top, L.bot - 540); G.cam.x = lerp(G.cam.x, tx, 1 - Math.exp(-dt * 5)); G.cam.y = lerp(G.cam.y, ty, 1 - Math.exp(-dt * 7)); }

/* ---- Draw ---- */
function drawWater(c, x, y, w, h, t, col = '#3fa9f5') { c.fillStyle = col; c.beginPath(); c.moveTo(x, y + h); for (let i = 0; i <= w; i += 10) c.lineTo(x + i, y + Math.sin(i * .05 + t * 3) * 3); c.lineTo(x + w, y + h); c.fill(); c.globalAlpha = .5; for (let i = 0; i < w / 60; i++) rr(c, x + 14 + i * 60 + Math.sin(t + i) * 6, y + 12 + (i % 2) * 10, 26, 3, 2, '#fff'); c.globalAlpha = 1; }
function draw() {
  const c = ctx, L = G.L, p = G.p, t = G.t, k = G.px, cx = G.cam.x, cy = G.cam.y, sh = G.shake > 0 ? Math.sin(t * 70) * G.shake * 12 : 0; c.setTransform(k, 0, 0, k, 0, 0);
  SCENE[G.w](c, cx, cy, t); c.save(); c.translate(-Math.round(cx * 2) / 2 + sh, -Math.round(cy * 2) / 2); const vis = (x, m = 140) => x > cx - m && x < cx + G.vw + m;
  // water, acid and steam behind the ground
  L.pools.forEach(q => { if (!vis(q.x, 500)) return; c.fillStyle = '#16457f'; c.fillRect(q.x, q.y, q.w, 700); if (q.s === 'liquid') drawWater(c, q.x, q.y + 34, q.w, 660, t, '#3fb4f0'); else if (q.s === 'gas') drawWater(c, q.x, q.y + 100, q.w, 600, t, '#3fb4f0'); });
  L.acid.forEach(a => { if (!vis(a.x, 300)) return; drawWater(c, a.x, a.y, a.w, 300, t, '#b8dc3a'); for (let i = 0; i < 6; i++) blob(c, a.x + 14 + i * a.w / 6, a.y + 40 - (t * 40 + i * 23) % 60, 4, 4, '#e4ff8a'); });
  if (G.w === 6) drawWater(c, 2400, 470, 1900, 500, t, '#2f8fe0');
  L.drafts.forEach(d => { if (!vis(d.x, 300)) return; const g = c.createLinearGradient(0, d.y, 0, d.y + d.h); g.addColorStop(0, '#ffffff00'); g.addColorStop(.2, '#ffffff55'); g.addColorStop(1, '#ffffff88'); c.fillStyle = g; c.fillRect(d.x, d.y, d.w, d.h); for (let i = 0; i < d.h / 34; i++) { const y = d.y + d.h - (t * 170 + i * 34) % d.h; blob(c, d.x + d.w * hash(i) + Math.sin(t * 3 + i) * 8, y, 6 + i % 4 * 3, 6 + i % 4 * 3, '#ffffffaa'); } });
  L.solids.forEach(s => { if (s.kind === 'wall') { if (vis(s.x, 300)) { rr(c, s.x, s.y, s.w, s.h, 40, TILE[G.w][1]); rr(c, s.x, s.y, 16, s.h, 8, TILE[G.w][0]); rr(c, s.x + s.w - 16, s.y, 16, s.h, 8, TILE[G.w][0]); rr(c, s.x, s.y + s.h - 18, s.w, 18, 9, TILE[G.w][0]); } } else drawGround(c, s, cx, cy); });
  L.ponds.forEach(q => { if (vis(q.x, 400)) { blob(c, q.x + q.w / 2, q.y + 14, q.w / 2 + 12, 24, '#e9d8a0'); blob(c, q.x + q.w / 2, q.y + 13, q.w / 2, 18, '#3fa9f5'); for (let i = 0; i < 4; i++) rr(c, q.x + 30 + i * q.w / 5 + Math.sin(t * 2 + i) * 6, q.y + 8 + (i % 2) * 8, 26, 3, 2, '#d9f5ff'); } });
  L.plats.forEach(s => { if (vis(s.x, 260)) drawPlat(c, s); });
  L.springs.forEach(s => { if (!vis(s.x)) return; const q = s.a * 10; if (G.w === 7) { rr(c, s.x - 36, s.y - 22 + q / 2, 72, 22, 8, '#e63946'); blob(c, s.x, s.y - 22 + q, 36, 9, '#fff2d8'); line(c, [[s.x - 30, s.y - 14], [s.x - 12, s.y - 2], [s.x + 6, s.y - 14], [s.x + 24, s.y - 2]], '#ffd23f', 2.5); } else if (G.w === 0) { rr(c, s.x - 11, s.y - 20, 22, 20, 6, '#f7e8d0'); blob(c, s.x, s.y - 20 + q, 38, 15, '#e0474c'); blob(c, s.x - 14, s.y - 24 + q, 6, 4, '#fff'); blob(c, s.x + 13, s.y - 22 + q, 7, 4, '#fff'); } else { line(c, [[s.x - 18, s.y], [s.x + 18, s.y - 6], [s.x - 18, s.y - 12 + q / 2], [s.x + 18, s.y - 17 + q]], '#7d8fb8', 4); rr(c, s.x - 34, s.y - 25 + q, 68, 10, 5, '#ffb92e'); } });
  L.signs.forEach(s => { if (!vis(s.x)) return; rr(c, s.x - 5, s.y - 90, 10, 92, 3, '#7a4c28'); rr(c, s.x - 68, s.y - 122, 136, 44, 10, '#f2d7a0'); rr(c, s.x - 64, s.y - 118, 128, 36, 8, '#fff3d6'); c.font = '600 19px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#4a2a10'; c.fillText(BIO_NAME[s.b], s.x, s.y - 93); });
  const cur = current(), near = G.busy ? null : nearest();
  L.gates.forEach(g => { if (!vis(g.x) || g.up >= 1) return; const a = 1 - g.up; c.globalAlpha = a; const x = g.x + 13; rr(c, g.x - 8, g.y - 400, 42, 14, 6, '#5a45b8'); rr(c, g.x - 8, g.y - 12, 42, 14, 6, '#5a45b8'); c.globalAlpha = a * .5; c.fillStyle = '#b48cff'; c.fillRect(g.x + 2, g.y - 390 - g.up * 200, 22, 380); c.globalAlpha = a; for (let i = 0; i < 3; i++) { c.strokeStyle = ['#4de8ff', '#fff', '#ff8fe0'][i]; c.lineWidth = 3; c.beginPath(); for (let y = 0; y <= 380; y += 12) c.lineTo(x + Math.sin(y * .05 + t * 6 + i * 2) * 9, g.y - 390 + y); c.stroke(); } blob(c, x, g.y - 120, 24, 24, '#2b1c6b'); rr(c, x - 9, g.y - 122, 18, 15, 3, '#ffd23f'); c.strokeStyle = '#ffd23f'; c.lineWidth = 3.5; c.beginPath(); c.arc(x, g.y - 122, 6, Math.PI, 0); c.stroke(); c.globalAlpha = 1; });
  things().forEach(o => {
    if (!vis(o.x) || o.t === 'sign') return; const nr = o === near;
    if (o.t === 'npc') { c.save(); c.translate(o.x, o.y); c.scale(p.x < o.x ? -1 : 1, 1); c.scale(1.12, 1.12); person(c, WD().npc, t + o.x, { mood: nr ? 1 : 0 }); c.restore(); if (o.m === undefined && !nr && cur === 0 && !WD().exam) label(c, '!', o.x, o.y - 98 + Math.sin(t * 4) * 5, 34, '#ffd23f'); }
    else if (o.t === 'st') { const on = o.m === cur && !missing(o.m).length, dn = isDone(o.m); if (on) { c.globalAlpha = .35 + Math.sin(t * 4) * .15; blob(c, o.x, o.y - 50, 74, 80, '#4de8ff'); c.globalAlpha = 1; } rr(c, o.x - 34, o.y - 22, 68, 22, 6, '#3a2890'); rr(c, o.x - 10, o.y - 44, 20, 26, 4, '#5a45b8'); rr(c, o.x - 46, o.y - 104, 92, 66, 12, dn ? '#1f9d63' : on ? '#4de8ff' : '#6a5a9e'); rr(c, o.x - 39, o.y - 97, 78, 52, 8, '#140f45'); if (dn) { line(c, [[o.x - 16, o.y - 72], [o.x - 4, o.y - 60], [o.x + 18, o.y - 84]], '#5ff0a0', 7); } else label(c, WD().exam ? String(o.m + 1) : WD().missions[o.m].boss ? '!' : String(o.m + 1), o.x, o.y - 58, 36, on ? '#ffd23f' : '#a493ec'); if (on) label(c, WD().missions[o.m].t, o.x, o.y - 116, 17, '#ffe066'); }
    else if (o.t === 'con') { const q = L.pools[o.pool], col = q.mode === 'cool' ? '#4fc3f7' : '#ff6a4d'; rr(c, o.x - 20, o.y - 46, 40, 46, 7, '#5f6f95'); rr(c, o.x - 26, o.y - 72, 52, 32, 8, '#33415f'); rr(c, o.x - 21, o.y - 67, 42, 22, 5, col); label(c, q.mode === 'cool' ? 'COOL' : 'HEAT', o.x, o.y - 51, 13); const th = q.s === 'liquid' ? .4 : q.mode === 'cool' ? .12 : 1; rr(c, o.x + 30, o.y - 70, 8, 64, 4, '#fff'); rr(c, o.x + 31, o.y - 8 - 58 * th, 6, 58 * th, 3, '#ff4d5e'); }
    else if (o.t === 'gem') { const y = o.y - 66 + Math.sin(t * 2.5) * 10; for (let i = 0; i < 8; i++) { c.save(); c.translate(o.x, y); c.rotate(t * .5 + i * TAU / 8); c.globalAlpha = .25; poly(c, [[0, 0], [-14, 130], [14, 130]], '#fff6b0'); c.restore(); } c.globalAlpha = 1; c.save(); c.filter = `hue-rotate(${WD().gem * 40}deg)`; drawSprite(c, 'crystal', o.x, y, 96); c.restore(); }
    else {
      const f = found(o.id), hop = (G.w === 0 || G.w === 4) && o.m === 0 ? Math.abs(Math.sin(t * 2.4 + o.x)) * 7 : Math.sin(t * 2 + o.x) * 3, sk = o.a > .4 && G.w === 7 ? Math.sin(t * 60) * 5 : 0, y = o.y - 36 - hop;
      if (!f) { c.globalAlpha = .4 + Math.sin(t * 3 + o.x) * .15; blob(c, o.x, y, 46, 46, '#fff6b0'); c.globalAlpha = 1; } blob(c, o.x, o.y + 1, 30, 5, '#0003');
      if (sk) for (let i = 1; i < 4; i++) { c.strokeStyle = '#ffe066'; c.globalAlpha = .7 - i * .15; c.lineWidth = 4; c.beginPath(); c.arc(o.x, y, 30 + i * 16 + (t * 60) % 16, -.7, .7); c.stroke(); c.beginPath(); c.arc(o.x, y, 30 + i * 16 + (t * 60) % 16, Math.PI - .7, Math.PI + .7); c.stroke(); } c.globalAlpha = 1;
      drawSprite(c, o.id, o.x + sk, y, 70); if (f) { blob(c, o.x + 28, y - 28, 11, 11, '#1f9d63'); line(c, [[o.x + 23, y - 28], [o.x + 27, y - 24], [o.x + 33, y - 32]], '#fff', 3); } else if (!nr) star4(c, o.x + 30, y - 30, 8 + Math.sin(t * 5) * 3, '#fff');
    }
  });
  L.orbs.forEach((o, i) => { if (!vis(o.x)) return; const y = o.y + Math.sin(t * 3 + o.x * .05) * 4; c.strokeStyle = '#4de8ff'; c.lineWidth = 2; c.beginPath(); c.ellipse(o.x, y, 12, 5, t * 2, 0, TAU); c.stroke(); c.strokeStyle = '#d9b8ff'; c.beginPath(); c.ellipse(o.x, y, 12, 5, t * 2 + 1.5, 0, TAU); c.stroke(); blob(c, o.x, y, 4.5, 4.5, '#ffd23f'); });
  L.foes.forEach(f => { if (vis(f.x)) drawMuddle(c, f, t); });
  if (L.chaos && (!G.chaosGone || G.chaosGone < 4) && vis(L.chaos[0], 500)) { const gone = G.chaosGone || 0, [bx, by] = L.chaos; c.save(); c.translate(bx + Math.sin(t) * 40 * (gone ? 0 : 1) + gone * gone * 160, by + Math.sin(t * 2) * 14 - gone * gone * 60); c.rotate(gone * 5); blob(c, 0, 12, 44, 12, '#5a2a8a'); blob(c, 0, 6, 34, 8, '#ff3f8e'); c.scale((p.x < bx ? -1 : 1) * 1.5, 1.5); person(c, CHAOS, t, { mood: G.shotT < .5 ? 1 : 0 }); c.restore(); }
  G.shots.forEach(s => { blob(c, s.x, s.y, 17, 17, '#ff3f8e66'); blob(c, s.x, s.y, 11, 11, '#ff3f8e'); label(c, '?', s.x, s.y + 6, 16); });
  // Munch the apple bite follows the player in the digestion world
  if (G.w === 1 && p.trail.length) { const [mx, my] = p.trail[0], s = my > 1000 ? (mx > 3400 ? 4 : mx > 2450 ? 3 : mx > 1300 ? 2 : 1) : mx > 880 ? 1 : 0, y = my - 18 + Math.sin(t * 6) * 3; if (s === 0) drawSprite(c, 'apple', mx - 4, y - 4, 40); else { const col = ['', '#d98b4a', '#e0b24a', '#f2cf5b', '#8a5a35'][s], r = [0, 15, 17, 13, 14][s]; blob(c, mx, y, r + Math.sin(t * 5) * 2, r, col); if (s === 3) for (let i = 0; i < 6; i++) blob(c, mx + Math.cos(t * 2 + i) * 22, y + Math.sin(t * 2 + i) * 14, 3, 3, '#ffd23f'); blob(c, mx - 5, y - 3, 3.5, 4, '#fff'); blob(c, mx + 5, y - 3, 3.5, 4, '#fff'); blob(c, mx - 4, y - 3, 1.8, 2, '#1c1533'); blob(c, mx + 6, y - 3, 1.8, 2, '#1c1533'); } }
  if (!(p.inv > 0 && Math.sin(t * 40) > .3)) { c.save(); c.translate(p.x, p.y); c.scale(p.dir, 1); person(c, LOOKS[save.look], p.t, { run: p.run, air: !p.on, mood: p.carry ? 1 : 0 }); c.restore(); }
  if (p.carry) drawSprite(c, p.carry.id, p.x, p.y - 96, 66);
  G.fx.forEach(f => { c.globalAlpha = Math.min(1, f.l * 2); blob(c, f.x, f.y, 4.5 * f.l + 1, 4.5 * f.l + 1, f.c); }); c.globalAlpha = 1;
  L.low.forEach(q => { if (vis(q.x, 900)) { c.fillStyle = '#1a8fe026'; c.fillRect(q.x, cy, q.w, 440 - cy); for (let i = 0; i < 12; i++) { c.strokeStyle = '#ffffff99'; c.lineWidth = 2; c.beginPath(); c.arc(q.x + hash(i) * q.w, 440 - (t * 50 + i * 60) % 440, 4 + i % 3 * 2, 0, TAU); c.stroke(); } } });
  c.restore(); if (L.dark) darkness(c, cx, cy, t);
  // prompt for the nearest object
  if (near) { const x = near.x - cx, y = near.y - cy - (near.t === 'st' ? 146 : near.t === 'npc' ? 100 : near.t === 'sign' ? 140 : 92), v = verb(near); c.font = '600 18px Fredoka, sans-serif'; const w = c.measureText(v).width + 52; rr(c, x - w / 2, y - 18, w, 34, 17, '#140f45ee'); rr(c, x - w / 2 + 5, y - 13, 26, 24, 7, '#ffd23f'); c.textAlign = 'center'; c.fillStyle = '#472600'; c.fillText('E', x - w / 2 + 18, y + 5); c.fillStyle = '#fff'; c.fillText(v, x + 15, y + 5); }
  guide(c, cx, cy, t);
}
function guide(c, cx, cy, t) {
  if (G.busy) return; const m = current(), miss = missing(m), L = G.L, p = G.p; let T = null;
  if (p.carry) return; if (m >= WD().missions.length) T = L.objs.find(o => o.t === 'gem'); else if (miss.length) T = L.objs.filter(o => o.t === 'obj' && miss.includes(o.id)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]; else T = L.objs.find(o => o.t === 'st' && o.m === m); if (!T) return;
  const x = T.x - cx, y = T.y - cy - 40; if (x > 30 && x < G.vw - 30 && y > 110 && y < 530) { if (Math.abs(T.x - p.x) > 90) { const yy = T.y - cy - (T.t === 'st' ? 150 : T.t === 'gem' ? 140 : 94) + Math.sin(t * 5) * 6; poly(c, [[x - 13, yy - 16], [x + 13, yy - 16], [x, yy + 2]], '#ffd23f'); } return; }
  const ax = clamp(x, 46, G.vw - 46), ay = clamp(y, 170, 490), a = Math.atan2(y - ay, x - ax); c.save(); c.translate(ax + Math.cos(a) * Math.sin(t * 6) * 5, ay + Math.sin(a) * Math.sin(t * 6) * 5); blob(c, 0, 0, 26, 26, '#140f45dd'); c.rotate(a); poly(c, [[-9, -12], [15, 0], [-9, 12], [-3, 0]], '#ffd23f'); c.restore();
}
let darkCv; function darkness(c, cx, cy, t) {
  const m = current(), nf = WORLDS[8].missions[0].find.filter(found).length, want = m >= 4 ? 0 : m === 3 ? .12 : m === 2 ? .3 : m === 1 ? .45 : .8 - nf * .055; G.darkNow = G.darkNow === null ? want : lerp(G.darkNow, want, .02); if (G.darkNow < .02) return;
  if (!darkCv) darkCv = document.createElement('canvas'); const W = darkCv.width = Math.ceil(G.vw / 2), H = darkCv.height = 270, d = darkCv.getContext('2d'); d.fillStyle = `rgba(8,4,36,${G.darkNow})`; d.fillRect(0, 0, W, H); d.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r) => { x = (x - cx) / 2; y = (y - cy) / 2; r /= 2; const g = d.createRadialGradient(x, y, r * .25, x, y, r); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); d.fillStyle = g; d.fillRect(x - r, y - r, r * 2, r * 2); };
  hole(G.p.x, G.p.y - 30, 190 + Math.sin(t * 5) * 5); G.L.objs.forEach(o => { if (o.t === 'st' && o.m === m) hole(o.x, o.y - 60, 130); if (o.t === 'npc') hole(o.x, o.y - 40, 90); if (o.t === 'obj' && o.m === 0) hole(o.x, o.y - 36, found(o.id) && !['moon'].includes(o.id) ? 330 : 70); if (o.t === 'obj' && o.m) hole(o.x, o.y - 36, 80); });
  d.globalCompositeOperation = 'source-over'; c.drawImage(darkCv, 0, 0, G.vw, 540);
}

/* ---- Main loop ---- */
let lastT = performance.now(), accT = 0;
function frame(now) {
  const dt = Math.min(.1, (now - lastT) / 1000); lastT = now;
  if (G.mode === 'play' && G.L) { if (!G.paused) { accT += dt; while (accT >= 1 / 60) { update(1 / 60); accT -= 1 / 60; if (G.mode !== 'play') break; } } if (G.mode === 'play' && !$('#panel .act')) draw(); }
  else if (G.mode === 'title') drawTitle(dt);
  requestAnimationFrame(frame);
}

/* ---- Controls ---- */
const KEY = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump', ArrowDown: 'down', s: 'down', S: 'down' };
const press = k => { if (k === 'jump' && !G.keys.jump && G.p) G.p.buf = .13; G.keys[k] = true; };
addEventListener('keydown', e => {
  if (e.target.matches && e.target.matches('input')) return; audio();
  if (dlg && !$('#dialog').hidden) { if ([' ', 'Enter', 'e', 'E'].includes(e.key)) { e.preventDefault(); if (!e.repeat) nextLine(); } return; }
  if ($('#cOk') && ['e', 'E'].includes(e.key) && !e.repeat) { $('#cOk').click(); return; }
  if (G.mode !== 'play') return; if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && !e.repeat) { if (!G.busy || G.paused) togglePause(); return; }
  if (e.key === 'm' || e.key === 'M') return toggleSound(); if (G.busy || G.paused) return; if (e.key === 'i' || e.key === 'I') return journal();
  const k = KEY[e.key]; if (k) { e.preventDefault(); press(k); } if ((e.key === 'e' || e.key === 'E' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); interact(nearest()); }
});
addEventListener('keyup', e => { const k = KEY[e.key]; if (k) G.keys[k] = false; });
addEventListener('blur', () => { G.keys = {}; });
cv.addEventListener('pointerdown', e => {
  audio(); if (G.mode !== 'play' || G.busy || G.paused) return; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / G.scale + G.cam.x, y = (e.clientY - r.top) / G.scale + G.cam.y;
  const o = things().filter(q => q.t !== 'gem' && (G.p.carry ? q.t === 'sign' : q.t !== 'sign')).find(q => Math.abs(q.x - x) < 50 && y < q.y + 14 && y > q.y - 120); if (!o) return; if (Math.hypot(o.x - G.p.x, o.y - G.p.y) < 170) interact(o); else toast('Walk closer first!');
});
$$('#touch button').forEach(b => { const k = b.dataset.k; b.addEventListener('pointerdown', e => { e.preventDefault(); audio(); b.classList.add('dn'); if (k === 'use') { if (!G.busy) interact(nearest()); } else press(k); });['pointerup', 'pointercancel', 'pointerleave'].forEach(v => b.addEventListener(v, () => { b.classList.remove('dn'); G.keys[k] = false; })); });
$('#btnPause').onclick = () => { if (!G.busy || G.paused) togglePause(); $('#btnPause').blur(); }; $('#btnSound').onclick = () => { toggleSound(); $('#btnSound').blur(); }; $('#btnBag').onclick = () => { if (!G.busy && !G.paused) journal(); $('#btnBag').blur(); };

/* ---------- 8. SCREENS ---------- */
const S = $('#screen');
function screen(html, clear) { S.innerHTML = html; S.classList.toggle('clear', !!clear); S.hidden = false; S.scrollTop = 0; $('#toasts').innerHTML = ''; }
const on = (s, f) => { const b = $(s, S); if (b) b.onclick = e => { audio(); SFX.click(); f(e); }; };

/* The title picture: the explorer runs through every world */
let titleX = 0;
function drawTitle(dt) {
  const c = ctx; G.t += dt; titleX += dt * 90; c.setTransform(G.px, 0, 0, G.px, 0, 0); const t = G.t; G.w = 0; SCENE[0](c, titleX, 0, t); c.save(); c.translate(-titleX, 0); drawGround(c, { x: titleX - 200, y: 450, w: G.vw + 400, h: 300, kind: 'g' }, titleX, 0);
  const px = titleX + G.vw * .3, A = ['fox', 'frog', 'rabbit', 'duck']; A.forEach((a, i) => drawSprite(c, a, px - 80 - i * 64, 420 - Math.abs(Math.sin(t * 6 + i)) * 16, 62)); c.save(); c.translate(px, 450); c.scale(1.6, 1.6); person(c, LOOKS[save.look], t, { run: 1 }); c.restore();
  c.save(); c.translate(titleX + G.vw * .76 + Math.sin(t) * 24, 400 + Math.sin(t * 2) * 12); blob(c, 0, 12, 50, 13, '#5a2a8a'); blob(c, 0, 6, 38, 8, '#ff3f8e'); c.scale(-1.6, 1.6); person(c, CHAOS, t, {}); c.restore();
  for (let i = 0; i < 9; i++) { const a = t * .35 + i * TAU / 9, x = titleX + G.vw / 2 + Math.cos(a) * G.vw * .41, y = 185 + Math.sin(a) * 128; c.save(); c.filter = `hue-rotate(${i * 40}deg)`; drawSprite(c, 'crystal', x, y, 50); c.restore(); } c.restore();
}
function title() {
  G.mode = 'title'; $('#hud').hidden = $('#touch').hidden = true; $('#panel').hidden = true; G.paused = G.busy = false; const has = !!save.name;
  screen(`<div class="center" style="place-content:start center;padding-top:9vh"><h1 class="logo">Science Quest<small>The Lost Knowledge of Planet Earth</small></h1><div class="row mid" style="margin-top:10px">${has ? '<button class="btn gold" id="go">Continue</button><button class="btn alt" id="nw">New game</button>' : '<button class="btn gold" id="nw">Start the quest</button>'}<button class="btn" id="hw">How to play</button><button class="btn alt" id="tc">For teachers</button></div>${has ? `<p class="keys">${esc(save.name)}: ${save.crystals.length} of 9 crystals, ${save.xp} XP</p>` : ''}</div>`, true);
  on('#go', map); on('#nw', has ? () => confirmBox('Start a new game?', 'This will erase the saved game on this computer.', () => { const s = save.sfx; save = freshSave(); save.sfx = s; store(); create(); }, title) : create); on('#hw', () => help(title)); on('#tc', teacher);
}
function confirmBox(t, p, yes, no) { screen(`<div class="center"><div class="box" style="max-width:460px;display:grid;gap:14px"><h2>${t}</h2><p>${p}</p><div class="row mid"><button class="btn alt" id="n">No, go back</button><button class="btn gold" id="y">Yes</button></div></div></div>`, G.mode === 'title'); on('#y', yes); on('#n', no); }
function create() {
  screen(`<div class="center"><h1 style="font-size:40px">Create your Science Explorer</h1><div class="looks">${LOOKS.map((_, i) => `<button data-i="${i}" aria-label="Explorer ${i + 1}"><canvas width="208" height="232"></canvas></button>`).join('')}</div><label for="nm">What is your name?</label><input class="field" id="nm" maxlength="16" autocomplete="off" placeholder="Type your name"><button class="btn gold" id="ok">Begin</button></div>`, true);
  const mark = () => $$('.looks button', S).forEach((b, i) => { b.classList.toggle('on', i === save.look); bust($('canvas', b), LOOKS[i], i === save.look ? 1 : 0); }); mark(); $$('.looks button', S).forEach(b => b.onclick = () => { audio(); save.look = +b.dataset.i; SFX.click(); mark(); });
  const f = $('#nm', S); f.value = save.name; f.focus(); const go = () => { save.name = f.value.trim() || 'Explorer'; store(); story(); }; on('#ok', go); f.onkeydown = e => { if (e.key === 'Enter') { audio(); go(); } };
}
function story() {
  const P = [['crystal', 'Long ago, nine Knowledge Crystals kept the science of Planet Earth safe.'], ['', 'Then Professor Chaos came! He scattered the crystals across nine worlds. People began to forget how nature works.'], ['star', `Only a young Science Explorer can help. That is you, ${esc(save.name)}! Explore, experiment and win back every crystal.`]]; let i = 0;
  const show = () => { screen(`<div class="center"><div style="height:210px;display:grid;place-items:center">${P[i][0] ? `<div class="big">${spr(P[i][0])}</div>` : '<canvas width="420" height="420" style="width:210px"></canvas>'}</div><p style="font-size:25px;max-width:660px;line-height:1.4">${P[i][1]}</p><button class="btn gold" id="nx">${i < 2 ? 'Next' : 'To the map!'}</button></div>`); const c = $('canvas', S); if (c) bust(c, CHAOS); on('#nx', () => ++i < 3 ? show() : map()); $('#nx', S).focus(); }; show();
}
function help(back) {
  screen(`<div class="center"><div class="box" style="max-width:720px;display:grid;gap:14px;text-align:left"><h2 style="font-size:30px">How to play</h2><div class="keys" style="justify-content:flex-start"><span><kbd>←</kbd><kbd>→</kbd> or <kbd>A</kbd><kbd>D</kbd> Move</span><span><kbd>Space</kbd> Jump</span><span><kbd>E</kbd> Interact</span><span><kbd>I</kbd> Backpack</span><span><kbd>P</kbd> Pause</span><span><kbd>M</kbd> Sound</span></div><ul class="recap"><li>Follow the yellow arrow. Press E near glowing objects to study them.</li><li>When you find everything, go to the glowing station to start the mission.</li><li>Drag items with the mouse. You can also click an item, then click its place.</li><li>Jump on Muddles to clear them. If you lose all your energy, you just start again nearby.</li><li>Finish all the missions, beat Professor Chaos and touch the crystal!</li></ul><button class="btn" id="bk">Back</button></div></div>`, G.mode === 'title'); on('#bk', back);
}
function teacher() {
  screen(`<div class="center"><div class="box" style="max-width:640px;display:grid;gap:14px;text-align:left"><h2 style="font-size:30px">For teachers</h2><p>Worlds open one by one. Turn this on to open every world and the final examination straight away, for example to teach one topic in class.</p><label class="row" for="un" style="font-size:19px"><input type="checkbox" id="un" style="width:26px;height:26px" ${save.unlockAll ? 'checked' : ''}> Open all worlds</label><p>Progress is saved in this browser only. Each computer keeps one saved game.</p><button class="btn" id="bk">Back</button></div></div>`, true); $('#un', S).onchange = e => { save.unlockAll = e.target.checked; if (!save.name) save.name = 'Explorer'; store(); }; on('#bk', title);
}

/* ---- World map ---- */
const NODES = [[9, 70], [25, 82], [41, 70], [28, 43], [10, 19], [44, 16], [61, 32], [59, 78], [77, 72], [89, 26]];
function map() {
  G.mode = 'map'; G.paused = G.busy = false; $('#hud').hidden = $('#touch').hidden = true; $('#panel').hidden = true; const nextW = WORLDS.findIndex((w, i) => i < 9 && !save.crystals.includes(i)), nx = nextW < 0 ? 9 : nextW;
  const pts = NODES.map(n => [n[0] * 10, n[1] * 5.13]); let d = `M${pts[0]}`; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; d += `Q${(a[0] + b[0]) / 2 + (b[1] - a[1]) * .25} ${(a[1] + b[1]) / 2 - (b[0] - a[0]) * .25} ${b}`; }
  const lk = '<svg class="lock" viewBox="0 0 24 24"><path d="M6 10V7a6 6 0 0 1 12 0v3h1v11H5V10zm3 0h6V7a3 3 0 0 0-6 0z"/></svg>';
  screen(`<div class="mapwrap"><header><h1>World map</h1><span class="keys">${esc(save.name || 'Explorer')} · Level ${level()} ${rank()} · ${save.crystals.length}/9 crystals</span><button class="btn small" id="jr">Backpack</button>${save.examBest && save.examBest.pct >= 60 ? '<button class="btn small gold" id="ct">Certificate</button>' : ''}<button class="btn small alt" id="hm">Title screen</button></header><div class="mapscroll"><div class="map"><svg viewBox="0 0 1000 513" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="#0008" stroke-width="16" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#b48cff" stroke-width="7" stroke-linecap="round" stroke-dasharray="2 16"/></svg>${WORLDS.map((w, i) => { const op = isOpen(i), dn = i < 9 ? save.crystals.includes(i) : !!save.examBest; return `<button class="node ${op ? 'open' : ''} ${dn ? 'done' : ''} ${i === nx && op ? 'next' : ''}" data-w="${i}" ${op ? '' : 'disabled'} style="left:${NODES[i][0]}%;top:${NODES[i][1]}%" aria-label="${w.name}${op ? '' : ' (locked)'}"><span class="disc"><canvas width="220" height="220"></canvas>${op ? '' : lk}</span>${dn ? `<span class="gem" style="filter:hue-rotate(${w.gem * 40}deg)">${spr('crystal')}</span>` : ''}<b>${i < 9 ? i + 1 + '. ' : ''}${w.name}</b><small>${i < 9 ? (op ? `${w.topic}<br>${starsOf(i)} of ${w.missions.length * 3} stars` : w.topic) : save.examBest ? `Best score: ${save.examBest.pct}%` : 'Final examination'}</small></button>`; }).join('')}</div></div></div>`);
  $$('.node', S).forEach(b => { const i = +b.dataset.w; b.onclick = () => { audio(); SFX.gate(); startWorld(i); }; const paint = () => { const c = $('canvas', b).getContext('2d'), vw = G.vw, w0 = G.w; G.vw = 540; G.w = i; c.setTransform(220 / 540, 0, 0, 220 / 540, 0, 0); if (i === 4) BIO.forest(c, 300, 1); else SCENE[i](c, 300, i === 1 ? 500 : 0, 1); drawGround(c, { x: 0, y: 440, w: 900, h: 200, kind: 'g' }, 300, 0); drawSprite(c, w_icon(i), 270, 350, 230); G.vw = vw; G.w = w0; }; paint(); setTimeout(() => { if (b.isConnected) paint(); }, 500); });
  on('#jr', () => journal(0)); on('#hm', title); on('#ct', certificate); const f = $('.node.next', S); if (f) f.focus({ preventScroll: true });
}
const w_icon = i => WORLDS[i].badge[1];

/* ---- Pause, backpack ---- */
function togglePause() {
  if (G.paused) { G.paused = G.busy = false; S.hidden = true; return; } G.paused = G.busy = true; G.keys = {}; const M = WD().missions[current()];
  screen(`<div class="center"><h1 style="font-size:46px">Paused</h1><p style="font-size:20px">${WD().name}${M ? ': ' + M.t : ''}</p><div class="row mid" style="max-width:620px"><button class="btn gold" id="rs">Resume</button><button class="btn" id="bg">Backpack</button><button class="btn" id="hp">How to play</button><button class="btn" id="sd">${save.sfx ? 'Turn sound off' : 'Turn sound on'}</button><button class="btn alt" id="rt">Restart this world</button><button class="btn alt" id="mp">World map</button></div></div>`);
  const again = () => { G.paused = false; togglePause(); }; on('#rs', togglePause); on('#bg', () => journal(G.w, again)); on('#hp', () => help(again)); on('#sd', () => { toggleSound(); again(); }); on('#mp', map); $('#rs', S).focus();
  on('#rt', () => confirmBox('Restart this world?', 'You will play the missions in this world again. Your XP and crystals are safe.', () => { WD().missions.forEach((_, m) => delete save.stars[G.w + '-' + m]); Object.keys(save.cards).forEach(k => { if (k.startsWith(G.w + ':')) delete save.cards[k]; }); if (WD().exam) save.exam = {}; store(); startWorld(G.w); }, again));
}
function journal(tab = Math.min(G.w, 8), back) {
  const play = G.mode === 'play', close = back || (play ? () => { G.busy = G.paused = false; S.hidden = true; } : map); G.busy = true; G.paused = play; G.keys = {}; if (tab > 8) tab = 0; const W = WORLDS[tab], ids = Object.keys(W.cards);
  screen(`<div class="sheet"><div class="row"><h1 style="font-size:34px;flex:1">Explorer backpack</h1><button class="btn small" id="cl">Close</button></div><div class="tabs">${WORLDS.slice(0, 9).map((w, i) => `<button data-t="${i}" class="${i === tab ? 'on' : ''}">${w.name}</button>`).join('')}</div><div class="box"><h3 style="margin-bottom:12px">Discoveries: ${ids.filter(i => save.cards[tab + ':' + i]).length} of ${ids.length}</h3><div class="items">${ids.map(i => save.cards[tab + ':' + i] ? `<button class="item" data-c="${i}">${spr(i)}${W.cards[i][0]}</button>` : `<div class="item none">${spr(i)}Not found yet</div>`).join('')}</div></div><div class="box"><h3 style="margin-bottom:12px">Badges and records</h3><div class="row">${save.badges.map(b => `<span class="badge">${spr(b[1])}${b[0]}</span>`).join('') || '<p>Finish a world to earn your first badge.</p>'}</div><p style="margin-top:12px">Muddles cleared: ${save.squashed} · Science atoms: ${save.orbs} · XP: ${save.xp}</p></div></div>`);
  on('#cl', close); $$('[data-t]', S).forEach(b => b.onclick = () => { SFX.click(); journal(+b.dataset.t, back); }); $$('[data-c]', S).forEach(b => b.onclick = () => { S.hidden = true; showCard(tab, b.dataset.c, () => { S.hidden = false; }); });
}

/* ---- Rewards, exam result, certificate ---- */
function worldComplete() {
  G.mode = 'reward'; $('#hud').hidden = $('#touch').hidden = true; if (WD().exam) return examResult(); const w = G.w, W = WD(), first = !save.crystals.includes(w); if (first) { save.crystals.push(w); store(); addXp(150); award(...W.badge); } SFX.win(); confetti(160);
  const all = save.crystals.length >= 9;
  screen(`<div class="center"><div class="big" style="filter:hue-rotate(${W.gem * 40}deg) drop-shadow(0 0 30px #fff8)">${spr('crystal')}</div><h1 style="font-size:38px">${W.name} crystal restored!</h1><div class="row mid"><span class="badge">${spr(W.badge[1])}${W.badge[0]}</span><span class="keys">${starsOf(w)} of ${W.missions.length * 3} stars${first ? ' · +150 XP' : ''}</span></div><ul class="recap">${W.recap.map(r => `<li>${r}</li>`).join('')}</ul>${all ? '<p style="font-size:20px;color:var(--sun)">You have all nine crystals! The Ultimate Science Challenge is open.</p>' : ''}<div class="row mid"><button class="btn gold" id="nx">${all ? 'Go to the final challenge' : w < 8 ? 'Next world' : 'World map'}</button><button class="btn alt" id="mp">World map</button></div></div>`);
  on('#nx', () => all ? startWorld(9) : w < 8 ? startWorld(w + 1) : map()); on('#mp', map); $('#nx', S).focus();
}
function examResult() {
  const E = save.exam; let g = 0, n = 0; for (const k in E) { g += E[k][0]; n += E[k][1]; } const pct = n ? Math.round(g / n * 100) : 0, pass = pct >= 60; const today = new Date();
  if (!save.examBest || pct > save.examBest.pct) save.examBest = { pct, date: `${today.getDate()} ${today.toLocaleString('en-GB', { month: 'long' })} ${today.getFullYear()}` }; store(); if (pass) { award(...WORLDS[9].badge); confetti(200); SFX.win(); }
  screen(`<div class="center"><h1 style="font-size:44px">${pass ? 'You are a Science Master!' : 'Good try, explorer!'}</h1><p class="read" style="font-size:56px">${pct}%</p><p style="font-size:20px">${g} of ${n} answers were right the first time. ${pass ? 'The knowledge of Planet Earth is safe.' : 'You need 60% to pass. Visit the worlds with low scores, then try again.'}</p><div class="scores">${WORLDS[9].missions.map((m, i) => `<div><span>${m.t}</span><b style="color:${E[i] && E[i][0] / E[i][1] >= .6 ? 'var(--good)' : 'var(--sun)'}">${E[i] ? `${E[i][0]}/${E[i][1]}` : '-'}</b></div>`).join('')}</div><div class="row mid">${pass ? '<button class="btn gold" id="ct">See my certificate</button>' : ''}<button class="btn" id="rt">Take the challenge again</button><button class="btn alt" id="mp">World map</button></div></div>`);
  on('#ct', certificate); on('#rt', () => { save.exam = {}; WORLDS[9].missions.forEach((_, m) => delete save.stars['9-' + m]); store(); startWorld(9); }); on('#mp', map);
}
function certificate() {
  const b = save.examBest, lv = b.pct >= 90 ? 'with distinction' : b.pct >= 75 ? 'with merit' : ''; let framed = true; try { framed = window.self !== window.top; } catch (e) { /* inside another site */ }
  screen(`<div class="sheet"><div class="cert"><div class="gems">${WORLDS.slice(0, 9).map((_, i) => `<span style="filter:hue-rotate(${i * 40}deg)">${spr('crystal')}</span>`).join('')}</div><h1>Science Master</h1><p>This certificate is awarded to</p><p class="name">${esc(save.name)}</p><p style="max-width:560px">who explored nine worlds, restored the Knowledge Crystals and passed the Ultimate Science Challenge ${lv}</p><p style="font:600 34px Fredoka;color:#c47a0a">${b.pct}%</p><p>${b.date}</p><p style="font:600 18px Fredoka;color:#5a2bd0">Science Quest: The Lost Knowledge of Planet Earth</p></div><div class="row mid">${framed ? '' : '<button class="btn gold" id="pr">Print</button>'}<button class="btn alt" id="mp">World map</button></div></div>`); on('#pr', () => window.print()); on('#mp', map);
}

/* ---- Start ---- */
resize(); $('#btnSound').classList.toggle('muted', !save.sfx);
['crystal', ...WORLDS.flatMap(w => [...Object.keys(w.cards), w.badge[1]]), 'rabbit', 'duck', 'cheese', 'carrot'].forEach(image);
title(); requestAnimationFrame(frame);
