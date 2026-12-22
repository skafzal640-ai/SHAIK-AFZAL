/* ============================================================
   CanopyAI — mock data inspired by the Nilgiri / Ooty ecosystem.
   Everything here is SIMULATED for demonstration purposes.
   ============================================================ */
(function () {
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randn(r) {
    let u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  const COLORS = {
    known: '#10B981', amber: '#F59E0B', unknown: '#A855F7', noise: '#64748B',
    bg: '#0B120F', card: '#131D19', text: '#E6F1EC', muted: '#8BA398'
  };

  /* ---------------- Sensor nodes (Nilgiri Bio-Map) ---------------- */
  // x, y are normalised map coordinates (0..1)
  const NODES = [
    { id: 'A01', name: 'Doddabetta Ridge', type: 'audio',  x: .62, y: .36, elev: 2580, hum: 71, status: 'known',   signals: 9120,  top: 'Nilgiri Pipit', batt: 86, last: '2 min ago' },
    { id: 'A02', name: 'Ooty Lake Shola', type: 'audio',  x: .56, y: .44, elev: 2240, hum: 78, status: 'known',   signals: 11840, top: 'Nilgiri Laughingthrush', batt: 74, last: '5 min ago' },
    { id: 'C03', name: 'Mukurthi Grassland', type: 'camera', x: .26, y: .30, elev: 2350, hum: 69, status: 'known',   signals: 4210,  top: 'Nilgiri Tahr', batt: 91, last: '11 min ago', obs: 'tahr' },
    { id: 'A04', name: 'Mukurthi Stream', type: 'audio',  x: .31, y: .41, elev: 1850, hum: 83, status: 'known',   signals: 13320, top: 'Malabar Whistling Thrush', batt: 68, last: '1 min ago', obs: 'thrush' },
    { id: 'C05', name: 'Avalanche Shola', type: 'camera', x: .36, y: .22, elev: 2100, hum: 88, status: 'unknown', signals: 5890,  top: 'Unidentified Nocturnal Mammal #02', batt: 59, last: '9 min ago', anomaly: true },
    { id: 'A06', name: 'Emerald Valley', type: 'audio',  x: .40, y: .52, elev: 1720, hum: 94, status: 'unknown', signals: 10440, top: 'Unidentified Amphibian Call #04', batt: 77, last: '3 min ago', obs: 'frog', anomaly: true },
    { id: 'C07', name: 'Upper Bhavani', type: 'camera', x: .22, y: .58, elev: 1980, hum: 85, status: 'known',   signals: 3380,  top: 'Malabar Giant Squirrel', batt: 82, last: '14 min ago' },
    { id: 'A08', name: 'Kotagiri Shola', type: 'audio',  x: .74, y: .52, elev: 1790, hum: 80, status: 'amber',   signals: 7710,  top: 'Unknown Canopy Trill #11', batt: 63, last: '4 min ago', obs: 'canopy', anomaly: true },
    { id: 'C09', name: 'Coonoor Ghat Forest', type: 'camera', x: .70, y: .72, elev: 1380, hum: 90, status: 'known',   signals: 6025,  top: 'Lion-tailed Macaque', batt: 71, last: '7 min ago', obs: 'macaque' },
    { id: 'A10', name: 'Avalanche Buffer Zone', type: 'audio',  x: .20, y: .18, elev: 2260, hum: 64, status: 'noise',   signals: 3950,  top: 'Chainsaw signature (alert)', batt: 49, last: '1 min ago', obs: 'noise', anomaly: true },
    { id: 'A11', name: 'Pykara Falls', type: 'audio',  x: .30, y: .68, elev: 1570, hum: 97, status: 'noise',   signals: 8230,  top: 'Waterfall / rain interference', batt: 55, last: '6 min ago' },
    { id: 'C12', name: 'Kodanad View', type: 'camera', x: .84, y: .30, elev: 1620, hum: 77, status: 'known',   signals: 2940,  top: 'Indian Giant Squirrel', batt: 93, last: '19 min ago' },
    { id: 'A13', name: 'Naduvattam Plantation Edge', type: 'audio',  x: .48, y: .70, elev: 1890, hum: 82, status: 'known',   signals: 9275,  top: 'Nilgiri Wood-pigeon', batt: 66, last: '8 min ago' },
    { id: 'A14', name: 'Glenmorgan Pine Belt', type: 'audio', x: .52, y: .22, elev: 2010, hum: 73, status: 'known',   signals: 5560,  top: 'Black-and-orange Flycatcher', batt: 80, last: '12 min ago' },
    { id: 'C15', name: 'Sandynallah Reserve', type: 'camera', x: .64, y: .60, elev: 2120, hum: 79, status: 'known',   signals: 3770,  top: 'Nilgiri Marten', batt: 88, last: '16 min ago' }
  ];

  const PLACES = [
    { name: 'Doddabetta', x: .62, y: .30, big: true },
    { name: 'Udhagamandalam (Ooty)', x: .54, y: .50, big: true },
    { name: 'Mukurthi NP', x: .22, y: .34 },
    { name: 'Coonoor', x: .70, y: .66 },
    { name: 'Kotagiri', x: .82, y: .46 },
    { name: 'Avalanche', x: .30, y: .14 },
    { name: 'Upper Bhavani', x: .15, y: .62 }
  ];

  /* ---------------- Priority investigation queue ---------------- */
  const QUEUE = [
    { title: 'Unidentified Amphibian Call #04', meta: 'Audio · A06 Emerald Valley · 1,720 m · 21:40', score: .93, cls: 'unknown', go: { view: 'lab', obs: 'frog' } },
    { title: 'Unknown Canopy Trill #11', meta: 'Audio · A08 Kotagiri Shola · 05:55', score: .84, cls: 'amber', go: { view: 'lab', obs: 'canopy' } },
    { title: 'Unidentified Nocturnal Mammal #02', meta: 'Camera · C05 Avalanche Shola · 02:14', score: .81, cls: 'unknown', go: { view: 'clusters', cluster: 'u3' } },
    { title: 'Possible Bat Echolocation Pattern #07', meta: 'Audio · A02 Ooty Lake Shola · 19:12', score: .77, cls: 'unknown', go: { view: 'clusters', cluster: 'u4' } },
    { title: 'Lion-tailed Macaque contact call — dialect shift', meta: 'Multimodal · C09 Coonoor Ghat · 08:03', score: .62, cls: 'amber', go: { view: 'lab', obs: 'macaque' } },
    { title: 'Chainsaw signature near buffer zone', meta: 'Audio · A10 Avalanche · ALERT to rangers', score: .58, cls: 'noise', go: { view: 'lab', obs: 'noise' } }
  ];

  /* ---------------- Observations for the Multimodal Lab ---------------- */
  const OBSERVATIONS = {
    thrush: {
      id: 'OBS-0412', key: 'thrush', title: 'Malabar Whistling Thrush — dawn chorus', kind: 'known',
      site: 'A04 Mukurthi Stream', time: '14 Nov 2026 · 05:42', elev: 1850, hum: 83, temp: 11, tod: 'Dawn',
      species: 'Malabar Whistling Thrush', sci: 'Myophonus horsfieldii',
      noise: { wind: .22, rain: .05, chainsaw: 0 }, scene: 'thrush',
      events: [
        { t0: 1.2, t1: 2.7, f0: 1800, f1: 4200, pattern: 'whistle', label: 'Malabar Whistling Thrush', cls: 'known', conf: .91 },
        { t0: 5.0, t1: 6.5, f0: 1800, f1: 4300, pattern: 'whistle', label: 'Malabar Whistling Thrush', cls: 'known', conf: .93 },
        { t0: 5.6, t1: 7.8, f0: 3900, f1: 6000, pattern: 'trill', label: 'Nilgiri Laughingthrush', cls: 'known', conf: .78 },
        { t0: 9.0, t1: 10.5, f0: 1900, f1: 4100, pattern: 'whistle', label: 'Malabar Whistling Thrush', cls: 'known', conf: .9 }
      ],
      boxes: [{ x: .50, y: .36, w: .17, h: .24, label: 'Malabar Whistling Thrush', conf: .62, tag: 'Occlusion 38% · leaf', cls: 'known' }],
      audio: { conf: .91, nov: .12, q: 1 }, image: { conf: .62, nov: .2, q: .7 }, meta: { plaus: .94 },
      reasons: [
        { m: 'audio', tone: 'ok', t: 'Rising 1.8–4.2 kHz whistle matches the Thrush prototype (cosine similarity 0.93).' },
        { m: 'audio', tone: 'ok', t: 'Overlapping 3.9–6.0 kHz trill separated as a second source (Nilgiri Laughingthrush) — source separation, not noise.' },
        { m: 'image', tone: 'warn', t: 'Bird is 38% occluded by foliage; the vision model alone is only 62% sure — handled by occlusion-aware pooling.' },
        { m: 'meta', tone: 'ok', t: 'Stream-side shola at 1,850 m, 83% RH, dawn: well inside the species\u2019 expected range (plausibility 0.94).' }
      ]
    },

    tahr: {
      id: 'OBS-0388', key: 'tahr', title: 'Nilgiri Tahr — grassland ridge', kind: 'known',
      site: 'C03 Mukurthi Grassland', time: '12 Nov 2026 · 09:17', elev: 2350, hum: 69, temp: 9, tod: 'Morning',
      species: 'Nilgiri Tahr', sci: 'Nilgiritragus hylocrius',
      noise: { wind: .85, rain: .1, chainsaw: 0 }, scene: 'tahr',
      events: [],
      boxes: [
        { x: .30, y: .34, w: .30, h: .44, label: 'Nilgiri Tahr', conf: .96, tag: 'Clear · adult', cls: 'known' },
        { x: .67, y: .46, w: .15, h: .32, label: 'Nilgiri Tahr (juvenile)', conf: .81, tag: 'Occlusion 22% · rock', cls: 'known' }
      ],
      audio: { conf: .2, nov: .3, q: .25 }, image: { conf: .96, nov: .05, q: 1 }, meta: { plaus: .97 },
      reasons: [
        { m: 'audio', tone: 'warn', t: 'Audio is dominated by wind rumble (0–600 Hz). No clear vocalisation — wind was separated and discarded, so audio adds little here.' },
        { m: 'image', tone: 'ok', t: 'Two animals detected; adult confidence 0.96, juvenile 0.81 despite partial rock occlusion.' },
        { m: 'meta', tone: 'ok', t: 'Open montane grassland at 2,350 m is core Tahr habitat (plausibility 0.97).' }
      ]
    },

    frog: {
      id: 'OBS-0419', key: 'frog', title: 'Unidentified Amphibian Call #04', kind: 'unknown',
      site: 'A06 Emerald Valley', time: '15 Nov 2026 · 21:40', elev: 1720, hum: 94, temp: 13, tod: 'Night',
      species: 'Unidentified Amphibian Call #04', sci: 'Candidate undescribed anuran',
      noise: { wind: .08, rain: .45, chainsaw: 0 }, scene: 'frog',
      events: [
        { t0: 1.0, t1: 2.4, f0: 2600, f1: 3800, pattern: 'pulse', label: 'Unidentified Amphibian #04', cls: 'unknown', conf: .31 },
        { t0: 4.1, t1: 5.5, f0: 2650, f1: 3850, pattern: 'pulse', label: 'Unidentified Amphibian #04', cls: 'unknown', conf: .33 },
        { t0: 7.0, t1: 8.4, f0: 2600, f1: 3900, pattern: 'pulse', label: 'Unidentified Amphibian #04', cls: 'unknown', conf: .29 },
        { t0: 8.0, t1: 10.5, f0: 900, f1: 1500, pattern: 'grunt', label: 'Ooty Bush Frog (background)', cls: 'known', conf: .83 }
      ],
      boxes: [{ x: .56, y: .60, w: .13, h: .12, label: 'Unknown anuran', conf: .18, tag: 'Low light · novel embedding', cls: 'unknown' }],
      audio: { conf: .31, nov: .88, q: .8 }, image: { conf: .18, nov: .7, q: .5 }, meta: { plaus: .78 },
      reasons: [
        { m: 'audio', tone: 'nov', t: 'Pulsed 2.6–3.9 kHz call sits 0.88 away from every known prototype — nearest is the Ooty Bush Frog, but the pulse rate is 2.3\u00d7 faster.' },
        { m: 'audio', tone: 'ok', t: 'Heavy rain speckle removed by noise separation; the call survives filtering, so it is not a rain artefact.' },
        { m: 'image', tone: 'nov', t: 'Small low-contrast shape on leaf litter; shape embedding also lies outside all known clusters (novelty 0.70).' },
        { m: 'meta', tone: 'ok', t: '94% RH at 1,720 m during the night is excellent amphibian habitat (plausibility 0.78) — a real organism is likely.' }
      ]
    },

    macaque: {
      id: 'OBS-0377', key: 'macaque', title: 'Lion-tailed Macaque troop — light rain', kind: 'known',
      site: 'C09 Coonoor Ghat Forest', time: '10 Nov 2026 · 08:03', elev: 1380, hum: 90, temp: 17, tod: 'Morning',
      species: 'Lion-tailed Macaque', sci: 'Macaca silenus',
      noise: { wind: .15, rain: .6, chainsaw: 0 }, scene: 'macaque',
      events: [
        { t0: 2.0, t1: 3.3, f0: 350, f1: 1400, pattern: 'grunt', label: 'Lion-tailed Macaque', cls: 'known', conf: .74 },
        { t0: 6.2, t1: 7.9, f0: 400, f1: 1600, pattern: 'grunt', label: 'Lion-tailed Macaque', cls: 'known', conf: .77 }
      ],
      boxes: [{ x: .36, y: .24, w: .27, h: .52, label: 'Lion-tailed Macaque', conf: .88, tag: 'Clear · adult', cls: 'known' }],
      audio: { conf: .74, nov: .2, q: .6 }, image: { conf: .88, nov: .08, q: 1 }, meta: { plaus: .9 },
      reasons: [
        { m: 'audio', tone: 'warn', t: 'Contact calls partially masked by rain (broadband speckle) — confidence reduced to 0.74 before filtering is applied.' },
        { m: 'image', tone: 'ok', t: 'Silver mane and tufted tail clearly visible; vision confidence 0.88.' },
        { m: 'meta', tone: 'ok', t: 'Evergreen forest at 1,380 m is inside the species\u2019 known altitudinal band (plausibility 0.90).' }
      ]
    },

    canopy: {
      id: 'OBS-0402', key: 'canopy', title: 'Unknown Canopy Trill #11', kind: 'ambiguous',
      site: 'A08 Kotagiri Shola', time: '13 Nov 2026 · 05:55', elev: 1790, hum: 80, temp: 12, tod: 'Dawn',
      species: 'Unknown Canopy Trill #11', sci: 'Unresolved passerine',
      noise: { wind: .3, rain: .05, chainsaw: 0 }, scene: 'canopy',
      events: [
        { t0: 1.5, t1: 3.4, f0: 4200, f1: 6900, pattern: 'trill', label: 'Canopy Trill #11', cls: 'amber', conf: .58 },
        { t0: 2.2, t1: 4.0, f0: 3000, f1: 5200, pattern: 'sweep', label: 'Second caller (unresolved)', cls: 'amber', conf: .44 },
        { t0: 8.0, t1: 9.8, f0: 4300, f1: 6900, pattern: 'trill', label: 'Canopy Trill #11', cls: 'amber', conf: .55 }
      ],
      boxes: [{ x: .60, y: .18, w: .11, h: .11, label: 'Bird? (unresolved)', conf: .41, tag: 'Occlusion 71% · canopy', cls: 'amber' }],
      audio: { conf: .58, nov: .45, q: .8 }, image: { conf: .41, nov: .4, q: .3 }, meta: { plaus: .8 },
      reasons: [
        { m: 'audio', tone: 'warn', t: 'Trill is close to two known flycatcher prototypes (similarity 0.58 / 0.51) but equally close to neither — genuinely ambiguous.' },
        { m: 'audio', tone: 'warn', t: 'A second overlapping caller (3.0–5.2 kHz) is only partly separable.' },
        { m: 'image', tone: 'warn', t: 'Subject is 71% hidden by canopy; the model refuses to guess and reports 0.41 confidence.' },
        { m: 'meta', tone: 'ok', t: 'Dawn activity at 1,790 m fits many passerines, so metadata does not break the tie (plausibility 0.80).' }
      ]
    },

    noise: {
      id: 'OBS-0430', key: 'noise', title: 'Rain / Wind Interference + distant chainsaw', kind: 'noise',
      site: 'A10 Avalanche Buffer Zone', time: '16 Nov 2026 · 07:31', elev: 2260, hum: 64, temp: 10, tod: 'Morning',
      species: 'Rain/Wind Interference', sci: 'Environmental artefact',
      noise: { wind: .75, rain: .55, chainsaw: .8 }, scene: 'empty',
      events: [],
      boxes: [],
      audio: { conf: .05, nov: .1 }, image: { conf: .04, nov: .05 }, meta: { plaus: .1 },
      reasons: [
        { m: 'audio', tone: 'ok', t: 'Harmonic stack at ~240 Hz multiples with on/off gating matches the chainsaw prototype (0.91). Wind rumble and broadband rain also detected.' },
        { m: 'audio', tone: 'ok', t: 'No tonal structure survives noise separation — nothing biological remains.' },
        { m: 'image', tone: 'ok', t: 'Trap triggered by moving branches: no animal-shaped region in frame.' },
        { m: 'meta', tone: 'warn', t: 'Chainsaw inside a protected buffer zone is not a natural source — flagged as a conservation alert, not discarded silently.' }
      ]
    }
  };
  const OBS_ORDER = ['thrush', 'tahr', 'frog', 'macaque', 'canopy', 'noise'];

  /* ---------------- Open-set embedding clusters ---------------- */
  const CLUSTER_DEFS = [
    // known species
    { id: 'k1', name: 'Malabar Whistling Thrush', sci: 'Myophonus horsfieldii', cls: 'known', cx: .20, cy: .72, sx: .035, sy: .04, rot: .4, n: 70, sig: { pattern: 'whistle', f0: 1800, f1: 4200 }, elev: '1,200–2,000 m', active: '05:00–08:00', mod: [92, 41], vis: 'Dark blue-violet plumage with glossy forehead patch; stream-side perches.' },
    { id: 'k2', name: 'Nilgiri Laughingthrush', sci: 'Montecincla cachinnans', cls: 'known', cx: .12, cy: .54, sx: .03, sy: .035, rot: -.3, n: 60, sig: { pattern: 'trill', f0: 3800, f1: 6000 }, elev: '1,500–2,500 m', active: '06:00–10:00', mod: [88, 57], vis: 'Grey-brown with chestnut crown, white supercilium; noisy flocks in shola.' },
    { id: 'k3', name: 'Lion-tailed Macaque', sci: 'Macaca silenus', cls: 'known', cx: .30, cy: .22, sx: .04, sy: .035, rot: .2, n: 75, sig: { pattern: 'grunt', f0: 350, f1: 1500 }, elev: '200–1,600 m', active: '07:00–16:00', mod: [71, 94], vis: 'Black body with silver-white mane and tufted tail.' },
    { id: 'k4', name: 'Malabar Giant Squirrel', sci: 'Ratufa indica', cls: 'known', cx: .42, cy: .36, sx: .03, sy: .03, rot: 0, n: 55, sig: { pattern: 'pulse', f0: 1200, f1: 2400 }, elev: '300–1,800 m', active: '06:00–11:00', mod: [60, 90], vis: 'Multi-coloured maroon / cream pelage, long bushy tail.' },
    { id: 'k5', name: 'Nilgiri Tahr', sci: 'Nilgiritragus hylocrius', cls: 'known', cx: .76, cy: .74, sx: .035, sy: .04, rot: -.5, n: 65, sig: { pattern: 'grunt', f0: 200, f1: 900 }, elev: '1,200–2,600 m', active: '07:00–17:00', mod: [18, 97], vis: 'Stocky mountain goat; saddleback pattern in adult males; curved horns.' },
    { id: 'k6', name: 'Nilgiri Wood-pigeon', sci: 'Columba elphinstonii', cls: 'known', cx: .34, cy: .82, sx: .03, sy: .03, rot: .3, n: 50, sig: { pattern: 'grunt', f0: 400, f1: 1000 }, elev: '1,000–2,000 m', active: '05:30–09:00', mod: [85, 62], vis: 'Chequered neck patch, chestnut-maroon body.' },
    { id: 'k7', name: 'Ooty Bush Frog', sci: 'Raorchestes ootyensis', cls: 'known', cx: .64, cy: .32, sx: .03, sy: .028, rot: .6, n: 55, sig: { pattern: 'pulse', f0: 1800, f1: 2800 }, elev: '1,800–2,400 m', active: '19:00–02:00', mod: [90, 22], vis: 'Small brown bush frog, tiny and cryptic.' },
    // environmental artefacts
    { id: 'n1', name: 'Wind (low-frequency rumble)', cls: 'noise', cx: .90, cy: .42, sx: .035, sy: .085, rot: .15, n: 90, sig: { pattern: 'broad-low', f0: 0, f1: 600 }, elev: 'all', active: 'all day', mod: [100, 0], vis: 'No visual correlate.' },
    { id: 'n2', name: 'Rain (broadband speckle)', cls: 'noise', cx: .82, cy: .15, sx: .06, sy: .03, rot: 0, n: 90, sig: { pattern: 'broadband', f0: 1000, f1: 8000 }, elev: 'all', active: 'monsoon / evening', mod: [100, 0], vis: 'Water droplets on lens.' },
    { id: 'n3', name: 'Chainsaw (harmonic stack)', cls: 'noise', cx: .92, cy: .70, sx: .02, sy: .04, rot: .2, n: 45, sig: { pattern: 'stack', f0: 240, f1: 4000 }, elev: 'buffer zones', active: '07:00–15:00', mod: [100, 0], vis: 'No visual correlate; human activity alert.' },
    // unknown bio-clusters
    { id: 'u1', name: 'Unidentified Amphibian Call #04', cls: 'unknown', cx: .52, cy: .13, sx: .018, sy: .018, rot: 0, n: 26, sig: { pattern: 'pulse', f0: 2600, f1: 3900 }, elev: '1,650–1,800 m', active: '20:30–23:30', mod: [94, 38], vis: 'Small anuran ~3 cm on leaf litter; shape embedding unlike any catalogued bush frog.' },
    { id: 'u2', name: 'Unknown Canopy Trill #11', cls: 'unknown', cx: .50, cy: .58, sx: .02, sy: .018, rot: .5, n: 22, sig: { pattern: 'trill', f0: 4200, f1: 6900 }, elev: '1,700–1,900 m', active: '05:30–07:30', mod: [87, 21], vis: 'Small canopy passerine, never fully visible; heavy occlusion.' },
    { id: 'u3', name: 'Unidentified Nocturnal Mammal #02', cls: 'unknown', cx: .60, cy: .91, sx: .02, sy: .016, rot: 0, n: 18, sig: { pattern: 'grunt', f0: 150, f1: 700 }, elev: '2,000–2,200 m', active: '01:00–04:00', mod: [47, 83], vis: 'Infrared frames show a slender, long-bodied animal ~40 cm with ringed tail — not matching marten or civet prototypes.' },
    { id: 'u4', name: 'Possible Bat Echolocation #07', cls: 'unknown', cx: .09, cy: .17, sx: .016, sy: .02, rot: -.4, n: 16, sig: { pattern: 'sweep', f0: 6000, f1: 8000 }, elev: '2,100–2,300 m', active: '19:00–21:00', mod: [96, 4], vis: 'No camera correlate (aerial, nocturnal).' }
  ];

  function buildClusters() {
    const r = mulberry32(77);
    const clusters = CLUSTER_DEFS.map(c => {
      const pts = [];
      const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
      for (let i = 0; i < c.n; i++) {
        const gx = randn(r) * c.sx, gy = randn(r) * c.sy;
        pts.push({ x: c.cx + gx * cs - gy * sn, y: c.cy + gx * sn + gy * cs });
      }
      return Object.assign({ pts, status: c.cls === 'unknown' ? 'pending' : 'auto', label: null }, c);
    });
    const known = clusters.filter(c => c.cls === 'known');
    clusters.forEach(c => {
      let best = null, bd = 9;
      known.forEach(k => {
        if (k === c) return;
        const d = Math.hypot(k.cx - c.cx, k.cy - c.cy);
        if (d < bd) { bd = d; best = k; }
      });
      c.nearest = best ? best.name : '—';
      c.dist = +(bd * 10).toFixed(2);
      const spread = (c.sx + c.sy) / 2;
      c.cohesion = Math.max(.35, Math.min(.98, 1 - spread * 9)).toFixed(2);
      c.novelty = c.cls === 'unknown' ? Math.min(.97, .55 + bd * 1.4).toFixed(2) : (c.cls === 'noise' ? '0.10' : (0.05 + spread * 2).toFixed(2));
    });
    return clusters;
  }

  /* ---------------- Ecological trends ---------------- */
  const TRENDS = {
    elevation: {
      bands: ['900–1200', '1200–1500', '1500–1800', '1800–2100', '2100–2400', '2400–2700'],
      known: [14, 22, 31, 27, 16, 6],
      unknown: [0, 1, 3, 2, 1, 0]
    },
    hourly: {
      audio: [14, 11, 9, 8, 10, 46, 88, 72, 44, 31, 24, 20, 18, 17, 19, 28, 52, 68, 57, 49, 61, 66, 38, 22],
      camera: [8, 9, 11, 7, 3, 6, 21, 34, 29, 18, 12, 9, 7, 9, 14, 22, 31, 24, 9, 4, 3, 4, 7, 8]
    },
    plausibility: [
      { name: 'Nilgiri Tahr @ 2,350 m', score: .97, cls: 'known' },
      { name: 'Nilgiri Laughingthrush @ 2,240 m', score: .95, cls: 'known' },
      { name: 'Malabar Whistling Thrush @ 1,850 m', score: .94, cls: 'known' },
      { name: 'Lion-tailed Macaque @ 1,380 m', score: .9, cls: 'known' },
      { name: 'Unidentified Amphibian #04 @ 1,720 m', score: .78, cls: 'unknown' },
      { name: 'Canopy Trill #11 @ 1,790 m', score: .8, cls: 'amber' },
      { name: 'Lion-tailed Macaque-like call @ 2,450 m', score: .21, cls: 'noise' }
    ]
  };
  (function () {
    const r = mulberry32(31);
    const pts = [];
    for (let i = 0; i < 64; i++) {
      const h = 55 + r() * 45;
      let rich = 4 + (h - 55) * 0.62 + randn(r) * 3.4;
      rich = Math.max(2, Math.min(40, rich));
      pts.push({ h: +h.toFixed(1), rich: +rich.toFixed(1), amph: h > 88 && r() < .55 });
    }
    TRENDS.humidity = pts;
  })();

  window.CanopyData = {
    COLORS, NODES, PLACES, QUEUE, OBSERVATIONS, OBS_ORDER, TRENDS,
    buildClusters, mulberry32, randn,
    BASE_KPI: { signals: 128430, known: 47, novel: 4, noise: 61.8 }
  };
})();
