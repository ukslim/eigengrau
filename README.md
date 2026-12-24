# EIGENGRAU

An endless psychedelic demo that makes itself up as it goes, running live in your browser. It is also an experiment: what does Claude Opus 5.6 do with a small, ambitious prompt and free rein?

**[Watch the demo](https://john.hartnup.uk/eigengrau/)** · **[Watch the making-of](https://john.hartnup.uk/eigengrau/making-of.html)** (ten minutes, narrated)

[![The word EIGENGRAU beside a huge flower of peacock feathers in magenta, gold and orange](public/share.jpg)](https://john.hartnup.uk/eigengrau/)

> **Warning:** contains flashing light, strobing patterns and rapid motion. See [Photosensitivity](#photosensitivity).

## The experiment

This was the brief:

> Create me an infinitely generating procedurally generated psychedelic demo, running in a modern browser. Use vite, typescript, no JS framework, webgl, wasm if it helps. Make it as spectacular and technically impressive as you can. Use every trick in the book - fractals, cellular autonoma, plasma, 3D, 2D, wireframe, combined, remixed. Let it transition from scene to scene combining the elements in different ways so the viewer never gets bored. Don't be constrained by what I've described - go wild. Be inspired by nature, science, maths, philosophy, chemistry, high and low culture.

Claude also had permission to check its own work in a headless browser, and to hand simpler jobs to Claude Sonnet. When the first version was finished, it got one more nudge:

> Use the rest of [the token limit] to amp this up and make it even more joyfully spectacular and beautiful. Don't be constrained by old-school size limits, this is a modern website delivered to people with broadband.

Nobody asked for whales, a cathedral, hyperbolic tilings, a knitted finish or a dancing crowd. Claude chose the scenes, the music, the name and the structure, and wrote all the code. A third prompt asked for a ten-minute film boasting about how it was done, and Claude wrote, scored and animated that too. This README is also its work.

Eigengrau is the grey you see with your eyes shut. This is not that.

## What you get

Breaching whales, dancing cats, flower meadows, stained-glass cathedrals, fractals, living simulations, up to a million particles and four-dimensional solids, set to a synth soundtrack composed as it plays. Any of it may be repainted mid-shot as a Van Gogh, a mosaic or a jumper. The tools are Vite, TypeScript, WebGL2 and an AssemblyScript synth compiled to WASM. There is no framework, and there are no video, model or texture files.

## Running it

```sh
npm install
npm run dev       # compiles the synth, then starts Vite
npm run build     # synth, type-check, bundle into dist/
npm run preview   # serves dist/ (build first)
```

You need Node `^20.19` or `>=22.12` (Vite's requirement), and a browser with WebGL2, float render targets (`EXT_color_buffer_float`), AudioWorklet and WASM SIMD. A real GPU helps. Render resolution drops by itself when frames are missed. Touch devices and weaker GPUs also get fewer particles and less grass.

Click or press a key to start with sound.

| Key | Action |
| --- | --- |
| Space, Right arrow | Skip to the next shot |
| F | Fullscreen (double-click also enters it; Esc leaves) |
| M | Mute |
| I | What am I looking at (HUD) |
| N | New universe (new seed, reload) |
| S | Next medium: impasto, pointillist, press, woodblock, leaded glass, bricks, knitted, neon, terminal, mosaic, watercolour (until the next shot) |
| W | Next space warp (until the next shot) |
| P | Postcard: saves the current frame as a PNG |

It also plays along. Move the pointer and the camera leans, and particles follow; press or drag and the picture ripples, each ripple sounding a note from the current chord. Touch works the same way. Phones and tablets have no keys, so tapping the top right corner opens a menu with the same controls.

## The making of

[`making-of.html`](https://john.hartnup.uk/eigengrau/making-of.html) is a ten-minute narrated film about how all this was made. To see it locally, run `npm run dev` and open <http://localhost:5173/making-of.html>. There is no video in it. The demo's own engine draws the scenes live, with diagrams on top, timed to a pre-mixed soundtrack.

Space or K plays and pauses, Left and Right move five seconds, Up and Down move by chapter, C toggles captions, M mutes, F is fullscreen.

| File | Job |
| --- | --- |
| `tools/making-of/script.mjs` | The narration, with pauses, music cues and pronunciations |
| `tools/making-of/build.mjs` | Script to speech, then the demo's composer and WASM synth, then the mix. Writes `public/making-of/film.m4a` and `film.json` |
| `tools/making-of/speak.py` | Speaks the lines with Kokoro and notes when each word starts |
| `src/making-of/shots.ts` | Which scene is on screen when |
| `src/making-of/acts.ts` | The diagrams, one function of time per chapter |

Every visual is timed from words in the script, so after changing the text or the voice, rebuild the soundtrack and the pictures follow:

```sh
node tools/making-of/build.mjs                   # needs ffmpeg and uv; fetches the voice model (350 MB) once
VOICE=bm_george node tools/making-of/build.mjs   # another Kokoro voice
WAVS=<folder> node tools/making-of/build.mjs     # any other engine: one <line id>.wav per line
```

The narrator is `bf_emma` from [Kokoro](https://github.com/hexgrad/kokoro), an openly licensed (Apache 2.0) text-to-speech model, run through [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx).

## Filming it

`tools/film/film.mjs` turns either page into a 3840 × 2160, 60 fps, 10-bit HEVC MP4 in `films/`. Nothing is screen-recorded: the engine advances exactly 1/60 s per frame, however long the frame takes, and the synth renders the matching 800 samples.

```sh
node tools/film/film.mjs making-of
node tools/film/film.mjs making-of --nocc                   # no captions in the picture...
node tools/film/captions.mjs                                # ...and an .srt to upload beside it
node tools/film/film.mjs demo --seed=eigengrau --dur=1800   # any seed, any number of seconds
node tools/film/film.mjs demo --stills=12,300               # PNGs of single moments
```

Scenes are drawn at 7680 × 4320 and averaged down. It takes hours. The picture is written in one-minute pieces, so if it is interrupted, run the same command again and it carries on. Once you are happy with the film, delete its `.work` folder. Needs Google Chrome, and ffmpeg with libx265. The options are listed at the top of the file.

## Sharing a universe

The page puts a seed in the URL hash (`#k3f9qa`; any string will do). The seed determines the score: themes, tempo, music, shot list, palettes and transitions. Type a different one after the `#` and the page starts that universe. Send the URL and the recipient gets the same programme from the beginning, not from where you were. It is not pixel-identical: simulations depend on frame timing and particle counts on the GPU. Changing the code, such as adding a scene, also reshuffles what a seed means.

## How it fits together

```
score -> transport/composer -> director -> shot = scene(s) + field + mix + warp + feedback + medium -> transition -> post
```

| Stage | File | Job |
| --- | --- | --- |
| Score | `src/score.ts` | Seeded, endless sequence of movements: theme (`src/words.ts`), tempo, sections (intro, build, drop, break, outro) and shots. Some themes carry a `cast`: scenes to visit in order, so the movement tells a story |
| Transport | `src/audio/transport.ts` | Master clock. Composes a few seconds ahead, sound on or off, so picture and music share the same notes |
| Composer | `src/audio/composer.ts` | Pure function from movement, section and bar to notes |
| Synth | `assembly/synth.ts`, `src/audio/worklet.js` | WASM instruments and effects in an AudioWorklet |
| Director | `src/director.ts` | Warms upcoming shots off-stage, changes them on the beat, renders what is showing |
| Scenes | `src/scenes/`, `src/shaders/scenes/`, `src/shaders/mesh/` | What you see |
| Field | `src/fields/fields.ts` | A live simulation that scenes wear as skin, light or landscape |
| Mix and warp | `src/shaders/post/layer.glsl` | Combines up to two scenes (depth key, additive, lens, field mask, brightest), then bends the space (kaleidoscope, Droste, mirror folds, liquid lens, inversion, little planet, compound eye) |
| Feedback | `src/shaders/post/feedback.glsl` | The previous frame, zoomed, rotated and hue-shifted |
| Medium | `src/shaders/post/style.glsl` | Repaints the finished shot in one of eleven materials |
| Transition | `src/shaders/post/transition.glsl` | Sixteen ways to leave a shot |
| Post | `src/renderer.ts`, `src/shaders/post/` | Bloom, streaks, tone map, grain, title cards |

## Scenes

| id | What is going on |
| --- | --- |
| `petri` | The field itself, lit five ways |
| `planet` | Sphere, torus, knot or capsule with the field as displaced skin |
| `kifs` | Kaleidoscopic iterated function system, with a flight path carved through it |
| `apollo` | Apollonian packing by repeated sphere inversion |
| `bulb` | Mandelbulb and quaternion Julia sets |
| `klein` | Pseudo-Kleinian limit set: box folds and inversions |
| `gyroid` | Triply periodic surfaces: gyroid, Schwarz P, diamond |
| `blackhole` | Null geodesics round a Schwarzschild black hole, with a Doppler-beamed disc |
| `nebula` | Self-shadowed volumetric noise |
| `city` | Grid-traversed towers whose windows run a cellular automaton |
| `chrome` | Metaballs in chrome, glass or soap |
| `hyper` | {p,q} tilings of the hyperbolic plane under Möbius translation |
| `mandel` | Deep Mandelbrot zoom by perturbation around a BigInt reference orbit computed in a worker |
| `quasi` | Quasicrystals as sums of standing waves, sharing a bed with plasma |
| `tunnel` | The tunnel, with a morphing cross-section |
| `rose` | Log-polar rose window of generated tracery |
| `terrain` | Ridged-noise or field-driven landscape under a very large sun |
| `pulsar` | Stacked pulse profiles of CP 1919, with hidden-line removal |
| `retro` | Rotozoomer, copper bars, twister and a scroller |
| `voxel` | 96³ three-dimensional cellular automaton, ray-walked |
| `particles` | GPU particles: strange attractors, orbitals, Chladni figures, parametric surfaces, DNA, galaxy, flow, text |
| `polytope` | 4D polytopes and Hopf fibrations in stereographic projection |
| `swarm` | Instanced solids: phyllotaxis, plasma city, helix, torus murmuration, Menger sponge, urchin |

The bright half of the programme:

| id | What is going on |
| --- | --- |
| `meadow` | 240,000 blades of grass, 42,000 flowers, butterflies, and sometimes a rainbow |
| `tree` | A branching tree that grows during the shot, blossoms, and sheds petals |
| `butterflies` | Thousands of butterflies in a column, heart or garland; the field patterns their wings |
| `shoal` | Tropical fish as a bait ball or a river |
| `clouds` | Volumetric cumulus with hot-air balloons, and sometimes a whale |
| `ocean` | Open water at sunset; something breaches every sixteen beats |
| `jelly` | Jellyfish as glowing densities under shafts of light |
| `koi` | A pond from above, with lilies and caustics |
| `bubbles` | Ray-traced soap films with thin-film interference |
| `marble` | Ebru marbling: drops and combs inverted exactly, per pixel |
| `gem` | Cut stones with total internal reflection and dispersion |
| `nave` | Endless cathedral; each light shaft is traced back to its pane of stained glass |
| `library` | Borges' hexagonal galleries, with flying books |
| `snow` | Crystals grown live with Reiter's cellular model |
| `aurora` | Aurora over a frozen lake, a wood and one lit cabin |
| `fireworks` | Shells on the half-beat over a city; every spark is a closed-form trajectory |
| `lanterns` | Sky lanterns over a lake |
| `dancers` | A crowd posed by inverse kinematics on the beat |
| `neko` | Lucky cats, waving in time |
| `candy` | Gummy bears, lollipops, doughnuts |
| `peacock` | Feathers at the golden angle |
| `ride` | The rainbow road |

## Living fields

| id | Simulation |
| --- | --- |
| `rd` | Gray-Scott reaction-diffusion |
| `cyclic` | Griffeath's cyclic cellular automaton |
| `life` | Life-like and Generations rules |
| `wolfram` | Scrolling elementary cellular automata |
| `smoothlife` | Life on a continuum |
| `turing` | McCabe's multi-scale Turing patterns |
| `wave` | Ripple tank |
| `physarum` | Slime mould agents and their trails |
| `fluid` | Grid fluid with advected dye |

## Development URL parameters

| Parameter | Effect |
| --- | --- |
| `scene=<id>` | Hold one shot indefinitely; skips the intro |
| `scene=<id>:<variant>` | Or `variant=`. `particles`: mode names joined by `+` (`lorenz aizawa thomas halvorsen dadras chenlee orbital chladni knot supershape klein dna galaxy flow text shells heart flower`). `polytope`: `tesseract 16-cell 24-cell 600-cell 120-cell hopf hopf-rings duoprism`. `swarm`: `0` to `5`, in the table's order. `butterflies`: `1` to `3`. `shoal`: `0` or `1` |
| `field=<id>` | Field to use (with `scene`) |
| `b=<id>` | Second scene (with `scene`) |
| `mix=<n>` | 0 solo, 1 depth key (default with `b`), 2 additive, 3 lens, 4 field mask, 5 brightest (with `scene`) |
| `warp=<n>` | 0 none, then 1 to 7 in the order listed under "Mix and warp" (with `scene`) |
| `style=<n>` | Medium: 0 none, then 1 to 11 in the order listed under S (with `scene`) |
| `fb=<0..1>` | Feedback amount (with `scene`) |
| `amt`, `pal`, `crt`, `beats` | Field strength, palette seed, CRT effect, shot length used for progress (with `scene`) |
| `ft=<0..15>` | Force every transition in the running score to one type (no effect with `scene`) |
| `start=<beat>` | Start the clock at this beat |
| `seed=<string>` | Set the seed, overriding the hash |
| `stereo`, `depth` | Two eyes: see [Stereoscopic 3D](#stereoscopic-3d) |
| `calm` | See below |
| `nointro` | Skip the title screen; the first click or key press then starts sound |
| `notitle` | No movement title cards |
| `manual` | No animation loop or resolution scaling; drive it from `window.__demo` (`shoot`, `bench`, `soak` in `src/main.ts`) |

Example: `?scene=particles:lorenz+aizawa&warp=1&fb=0.7`

## Stereoscopic 3D

Add `?stereo` to the address, for example `?stereo&scene=nave`. Every scene, fold and medium has depth.

| Parameter | Effect |
| --- | --- |
| `stereo` or `stereo=cross` | Side by side with the eyes swapped, to view by crossing your eyes |
| `stereo=parallel` | Side by side, left eye on the left: for a phone in a Cardboard-style viewer |
| `stereo=tv` | The same, squeezed to half width, as 3D televisions and headset video players expect |
| `stereo=red` | For red-cyan glasses. Colours suffer |
| `stereo=mirror` | For one flat mirror: see below |
| `gap=<0..60>` | With `mirror`, how much of the screen's width to leave black in the middle: 10 by default |
| `depth=<0..3>` | Strength: 1 by default, 0 is flat |

**The mirror.** Stand a mirror tile upright on the middle of the screen's width, edge-on to the screen, shiny side to the right, and put your nose to its near edge. The left eye looks straight at the left picture. The right eye looks into the mirror, where the right picture, which is drawn back to front, lands on top of the left one. A mirror that reaches half way to the screen needs a gap of about 6 cm; a longer one needs less.

**How it works.** Usually each eye gets its own drawing of the scene. There are two cases where that fails: a fold would turn each eye's view a different way, and brush strokes laid on twice would not match. Then the scene is drawn once, from between the eyes, with the depth of every pixel beside its colour. Picture and depth are folded and painted together, and each eye's view is made at the very end by sliding the finished picture sideways by its depth (`relief.glsl`). Scenes that are all surface, marked `relief` in `SCENES`, are always done that way, from a height they supply. The HUD (I) says which is happening.

**Scene changes** have a place in space too. The iris is a hole in the old picture with the new one behind it, melting columns hang in front, the spiral winds away into the distance, glitched blocks jump nearer and further. Five of them (shatter, dive, drain, hex flip, datamosh: `TWIST` in `director.ts`) turn, stretch or drag the picture, so they are drawn once with depth, like a fold: the shards tumble towards you, and the plughole is at infinity. Video feedback grows from each eye's own horizon, so its echoes really do come nearer. Ripples, title cards, the frame of the compound eye and the bulge of the CRT glass have depths of their own.

**The page** (title screen, menu, HUD) is shown once for each eye, except with `stereo=red`, where it stays at the screen. **The making-of** takes the same parameters: `making-of.html?stereo=tv`. Its drawings are made once for each eye, on a sheet of paper at the screen, with the words in front of it. **On film:** `node tools/film/film.mjs demo --query=stereo=tv` makes a half-width side-by-side film for headsets and 3D televisions.

**What is only approximate.** Smoke, sparks and particles have one depth per pixel once they are folded, painted or caught in one of those five scene changes: the average of what is there.

**In a new scene.** Call `eye(ro, p, cam, foc, D)` after `look()` and before making the ray, and `ahead(t, rd, cam)` when the ray hits something. `foc` is the ray's z, and `D` is how far ahead the screen should seem to be, in the scene's own units: nearer things float in front of it. About 1.5 times the distance of the nearest thing in view is comfortable. After `eye()`, `p` is at infinity; `sheet(p, s)` gives it back for a flat layer at another depth. Without a camera, set `sS` yourself: 1 is infinitely far, 0 is the screen, negative is in front. Scenes made of geometry pass that distance to `cam()` and call `deep(1., 1.)` in the fragment shader. Anything placed relative to the camera must use the position from before `eye()`, or the eyes will disagree about where it is.

## Adding a scene

1. Create `src/shaders/scenes/yourname.glsl`:

```glsl
#include frag
vec4 render(vec2 p){          // p: centred, y runs -1..1
  return vec4(pal(length(p) - uTime * 0.2), 1.0);   // linear HDR rgb; alpha 1 = solid, 0 = see-through
}
#include scenefoot
```

2. Add one entry to `SCENES` in `src/scenes/index.ts`:

```ts
frag('yourname', { cost: 1, front: true, field: [0, 1], scale: 1, tags: ['math'] }),
```

`cost` (about 1 cheap to 3 heavy) decides what can share the screen, `back` and `front` how it layers, `scale` its render resolution, and `tags` which themes favour it. Uniforms are listed in `src/shaders/lib/common.glsl`. Scenes built from real geometry extend `Outdoor` in `src/scenes/gardens.ts`. View it with `?scene=yourname`.

## Photosensitivity

This demo contains flashing light, strobing patterns and rapid motion. If you have photosensitive epilepsy, or suspect you might, do not run it.

With the `prefers-reduced-motion` system setting, or `?calm`, the visual response to kick, snare and hat drops to 35%, the flash on phase changes is turned off, and white-out and glitch transitions become plain fades. It is calmer, not still, and not certified safe: fast cuts, camera motion and most of the rest remain. The setting is read once, when the page loads.

## Publishing

Every push to `main` is built and published to GitHub Pages by [this workflow](.github/workflows/pages.yml). Pull requests are built but not published.

The published site counts visits with [GoatCounter](https://www.goatcounter.com/), which uses no cookies: page views, demo starts, how many minutes it stays on screen, and how far through the film people get. Nothing is counted in development.

`dist/` is a static site with relative paths, so it works from any host or sub-folder. If you publish a copy, change or remove the GoatCounter plugin in `vite.config.ts`, or your visitors will be counted in my statistics. Change the `john.hartnup.uk` addresses in `index.html` and `making-of.html` and the paths in `public/404.html` as well.

## Licence

Public domain, under the [Unlicense](LICENSE).
