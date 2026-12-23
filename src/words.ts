import type { Rng } from './core/rng';

export interface MovementTheme { title: string; sub: string; tags: string[]; mood: 'dark' | 'bright' | 'mystic' | 'machine' | 'tender' | 'joy'; bpm: [number, number]; /** scenes to visit, in order */ cast?: string[] }
export const THEMES: MovementTheme[] = [
  { title: 'A Day on Earth', sub: 'one rotation, no refunds', tags: ['joy', 'garden', 'sky', 'sea'], mood: 'joy', bpm: [118, 126], cast: ['tree', 'meadow', 'butterflies', 'clouds', 'koi', 'ocean', 'lanterns', 'fireworks', 'aurora', 'nebula'] },
  { title: 'Powers of Ten', sub: 'for Charles and Ray Eames', tags: ['life', 'cosmos', 'garden'], mood: 'bright', bpm: [122, 130], cast: ['petri', 'snow', 'jelly', 'koi', 'meadow', 'city', 'clouds', 'planet', 'ride', 'particles', 'blackhole'] },
  { title: 'Carnival of the Animals', sub: 'after Saint-Saëns, 1886', tags: ['joy', 'life', 'sea', 'garden'], mood: 'joy', bpm: [120, 130], cast: ['butterflies', 'shoal', 'peacock', 'koi', 'neko', 'jelly', 'clouds', 'ocean', 'dancers', 'candy', 'meadow'] },
  { title: 'Saturday Night', sub: 'gravity optional', tags: ['joy', 'culture', 'machine', 'light'], mood: 'joy', bpm: [124, 132], cast: ['ride', 'dancers', 'gem', 'neko', 'dancers', 'tunnel', 'retro', 'fireworks'] },
  { title: 'The Deep', sub: 'most of the planet is this', tags: ['sea', 'life', 'flesh'], mood: 'tender', bpm: [112, 120], cast: ['shoal', 'jelly', 'ocean', 'bubbles', 'gyroid', 'koi', 'shoal', 'jelly', 'ocean'] },
  { title: 'Midwinter', sub: 'the light is coming back', tags: ['winter', 'light', 'crystal', 'sky'], mood: 'joy', bpm: [116, 124], cast: ['snow', 'aurora', 'nave', 'gem', 'snow', 'lanterns', 'polytope', 'fireworks'] },
  { title: 'Ode to Joy', sub: 'after Schiller, after Beethoven, after midnight', tags: ['joy', 'light', 'culture', 'sky'], mood: 'joy', bpm: [126, 134], cast: ['clouds', 'nave', 'tree', 'dancers', 'ride', 'butterflies', 'fireworks', 'dancers'] },
  { title: 'Hanami', sub: 'looking at flowers, seriously', tags: ['garden', 'joy', 'life'], mood: 'tender', bpm: [114, 122], cast: ['tree', 'koi', 'marble', 'meadow', 'rose', 'tree', 'lanterns', 'butterflies'] },
  { title: 'Over the Rainbow', sub: 'by road', tags: ['joy', 'cosmos', 'sky', 'light'], mood: 'joy', bpm: [128, 138], cast: ['meadow', 'ride', 'bubbles', 'clouds', 'ride', 'gem', 'planet', 'fireworks'] },
  { title: 'Water Remembers Ink', sub: 'for the marblers of Istanbul', tags: ['chemistry', 'joy', 'culture', 'garden'], mood: 'mystic', bpm: [116, 126], cast: ['marble', 'bubbles', 'chrome', 'koi', 'marble', 'petri', 'butterflies'] },
  { title: 'Sainte-Chapelle', sub: 'colour as architecture, 1248', tags: ['light', 'culture', 'crystal'], mood: 'mystic', bpm: [118, 126], cast: ['nave', 'rose', 'gem', 'nave', 'hyper', 'quasi', 'aurora'] },
  { title: 'Morphogenesis', sub: 'after Turing, 1952', tags: ['chemistry', 'life'], mood: 'mystic', bpm: [118, 126] },
  { title: 'On Growth and Form', sub: "after D'Arcy Thompson, 1917", tags: ['life', 'math'], mood: 'tender', bpm: [112, 122] },
  { title: 'Null Geodesics', sub: 'light has no other choice', tags: ['cosmos'], mood: 'dark', bpm: [120, 128] },
  { title: 'Forbidden Symmetry', sub: 'after Shechtman, 1982', tags: ['crystal', 'math'], mood: 'bright', bpm: [126, 136] },
  { title: 'Print Gallery', sub: 'for M. C. Escher', tags: ['math', 'culture'], mood: 'mystic', bpm: [116, 128] },
  { title: 'Imitation Game', sub: 'the machine dreams it is dreaming', tags: ['machine', 'mind'], mood: 'machine', bpm: [130, 142] },
  { title: 'The Garden of Forking Paths', sub: 'for Borges', tags: ['mind', 'math', 'garden'], mood: 'tender', bpm: [110, 122], cast: ['library', 'hyper', 'tree', 'library', 'mandel', 'polytope', 'library', 'tunnel'] },
  { title: 'Primordial Soup', sub: 'add lightning, wait', tags: ['chemistry', 'life', 'flesh'], mood: 'dark', bpm: [116, 126] },
  { title: 'Music of the Spheres', sub: 'for Kepler', tags: ['cosmos', 'crystal'], mood: 'bright', bpm: [120, 130] },
  { title: 'Doors of Perception', sub: 'everything as it is, infinite', tags: ['mind', 'flesh', 'crystal'], mood: 'mystic', bpm: [122, 134] },
  { title: 'Unité d’Habitation', sub: 'population: glider', tags: ['machine', 'culture'], mood: 'machine', bpm: [128, 140] },
  { title: 'Strange Loop', sub: 'you are here ∴ you are here', tags: ['mind', 'math', 'culture'], mood: 'mystic', bpm: [124, 134] },
  { title: 'Coral Mathematics', sub: 'the reef does not know it is counting', tags: ['life', 'math', 'flesh'], mood: 'tender', bpm: [112, 122] },
  { title: 'Sugar Rush', sub: 'best before: always', tags: ['joy', 'culture', 'chemistry'], mood: 'joy', bpm: [128, 140], cast: ['candy', 'ride', 'neko', 'candy', 'bubbles', 'dancers', 'gem', 'candy'] },
  { title: 'Bazaar at the End of Time', sub: 'low culture, high frequency', tags: ['culture', 'machine', 'chemistry'], mood: 'bright', bpm: [132, 144] },
  { title: 'Soft Tissue', sub: 'you are mostly surface', tags: ['flesh', 'chemistry'], mood: 'dark', bpm: [114, 124] },
  { title: 'Four Dimensions Good', sub: 'three dimensions better', tags: ['math', 'crystal'], mood: 'bright', bpm: [126, 138] },
];

/** Words the particles can spell. */
export const WORDS = ['BREATHE', 'YOU ARE\nHERE', 'WHY NOT', '∞', 'π', 'ψ', 'AGAIN', 'BE\nWATER', 'LOOK UP', 'HELLO\nWORLD', 'OM', 'ALIVE', 'φ', 'WAKE UP', 'EIGEN', '∮', 'JOY', 'YES', 'MORE', 'DANCE', 'BLOOM', 'STILL\nHERE', 'SHINE', 'LOVE', 'OH WOW', '♥', '☮'];

const GREETS = ['TURING', 'ESCHER', 'MANDELBROT', 'NOETHER', 'CONWAY', 'HOFSTADTER', 'LOVELACE', 'HOKUSAI', 'BORGES', 'HILMA AF KLINT', 'DELIA DERBYSHIRE', 'RAMANUJAN', 'JULIA', 'LORENZ', 'KLEIN', 'KANDINSKY', 'BRIDGET RILEY', 'XENAKIS', 'SAGAN', 'MIRZAKHANI', 'PENROSE', 'COXETER', 'ALICE COLTRANE', 'GIGER', 'THE SLIME MOULD', 'FARBRAUSCH', 'FAIRLIGHT', 'CONSPIRACY', 'MERCURY', 'FUTURE CREW', 'ASD', 'STILL', 'LOGICOMA', 'CTRL-ALT-TEST', 'INIGO QUILEZ', 'EVERY LAST CEPHALOPOD', 'SEURAT', 'VINCENT', 'WHOEVER INVENTED THE KNIT STITCH', 'THE LUCKY CATS', 'ADA', 'MOEBIUS', 'YAYOI KUSAMA', 'HAYAO MIYAZAKI', 'WENDY CARLOS', 'YOU'];
const ASIDES = ['THIS TEXT HAS BEEN SCROLLING SINCE 1985', 'NO TWO OF THESE HAVE EVER BEEN SEEN BEFORE', 'YOUR GPU SAYS HELLO', 'THERE ARE NO VIDEOS IN HERE, ONLY EQUATIONS', 'IF YOU CAN READ THIS YOU ARE IN THE LIGHT CONE', 'SEND NO MONEY', 'THE UNIVERSE IS ALSO REAL TIME', 'STAY FOR THE NEXT ONE, IT DOES NOT EXIST YET', 'EVERY FRAME IS A LIMITED EDITION OF ONE', 'WE APOLOGISE TO THE FOURTH DIMENSION', 'PRESS S FOR A DIFFERENT CENTURY', 'TOUCH THE SCREEN, IT LIKES IT', 'ALL WHALES IN THIS PRODUCTION PERFORM THEIR OWN STUNTS', 'NO BUTTERFLIES WERE SIMULATED WITHOUT CONSENT'];
export const scrollText = (r: Rng) => `${r.pick(ASIDES)}  ***  GREETINGS TO ${r.shuffle(GREETS).slice(0, 9).join(' · ')}  ***  ${r.pick(ASIDES)}  ***  `;
