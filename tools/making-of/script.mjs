/**
 * The narration. A line is `[id, text]` or `[id, text, options]`:
 *   say   what the voice is given, when it differs from the caption; {word|phonemes} pins a pronunciation, in Kokoro's alphabet
 *   gap   seconds of silence after the line (default 0.4)
 *   snap  start on the next beat that is a multiple of this
 * `{ swell: bars }` hands the picture over to the music. A chapter always ends on a bar line.
 * bed: how the music behaves under the voice ('break' has no drums, 'build' climbs, 'drop' is everything).
 */
export const BPM = 120;
export const ACTS = {
  dark: { mood: 'tender', seed: 'eigengrau' }, start: { mood: 'bright', seed: 'prompt' }, deep: { mood: 'mystic', seed: 'geodesic' }, machine: { mood: 'machine', seed: 'perturb' },
  joy: { mood: 'joy', seed: 'flowers' }, hush: { mood: 'tender', seed: 'snowfall' }, band: { mood: 'joy', seed: 'band' }, school: { mood: 'joy', seed: 'art school' }, night: { mood: 'tender', seed: 'one pixel' }, end: { mood: 'joy', seed: 'open your eyes' },
};
const EIGEN = '{Eigengrau|ˈIɡənɡɹˌW}';
export const CHAPTERS = [
  { id: 'open', title: 'The colour of nothing', act: 'dark', bed: 'intro', lines: [
    ['open.1', 'Close your eyes.', { gap: 1.1 }],
    ['open.2', 'What you are looking at is not black. It has a name. Eigengrau. It is the grey your brain makes, when there is nothing to see.', { say: `What you are looking at is not black. It has a name. ${EIGEN}. It is the grey your brain makes, when there is nothing to see.`, gap: 0.8 }],
    ['open.3', 'This is the story of what happened when somebody asked me to fill it.'],
    { swell: 6 }] },
  { id: 'prompt', title: 'The fatal words', act: 'start', bed: 'break', lines: [
    ['prompt.1', 'Hello. I am Claude. I have no hands, no ears, and, as you are about to discover, no modesty.', { gap: 0.7 }],
    ['prompt.2', 'It began with a message.', { gap: 0.5 }],
    ['prompt.3', 'Create me an infinitely generating, procedurally generated, psychedelic demo. Use every trick in the book.', { gap: 0.6 }],
    ['prompt.4', 'And then, the fatal words.', { gap: 0.4 }],
    ['prompt.5', 'Make it as spectacular and technically impressive as you can.', { gap: 1 }],
    ['prompt.6', 'Never say that to something that does not get tired.', { gap: 0.8 }],
    ['prompt.7', 'Everything you are about to see is being drawn now, on your machine. There is no video. If your fan has just come on, that was me.', { say: 'Everything you are about to see is being drawn now, on your machine. There is no video. If your fan has just come on, that was me.' }]] },
  { id: 'score', title: 'Something that writes demos', act: 'start', bed: 'build', lines: [
    ['score.1', 'The problem was the word infinite. So I did not write a demo. I wrote something that writes demos.', { say: 'The problem was the word infinite. So I did not write a demo. I wrote something that writes {demos|dˈɛmQz}.', gap: 0.6 }],
    ['score.2', 'Give it a word. The word becomes a number, and the number decides everything. The tempo. The key. The colours. Every single cut.', { gap: 0.6 }],
    ['score.3', 'There are forty-five scenes, nine living textures, seven ways to bend space, eleven artistic media, and sixteen ways to get from one to the next.', { gap: 0.6 }],
    ['score.4', 'Change one letter, and you get a different universe.'],
    { swell: 1 }] },
  { id: 'distance', title: 'How far is the nearest thing?', act: 'deep', bed: 'break', lines: [
    ['distance.1', 'Take this cathedral. There is no model of it. There is only a formula, and it answers one question. How far away is the nearest thing?', { gap: 0.5 }],
    ['distance.2', 'So I fire a ray, ask the question, and step exactly that far. Ask again. Step again. The steps get shorter, and shorter, and then, you are touching a wall.', { gap: 0.6 }],
    ['distance.3', 'I do that for every pixel. Then, for the light in the air, I stop thirty-four times along the way, and trace the dust back to the pane of glass that coloured it.', { gap: 0.5 }],
    ['distance.4', 'Nobody asked for that. I just could not leave it alone.'],
    { swell: 2 }] },
  { id: 'hole', title: 'Where light falls', act: 'deep', bed: 'break', lines: [
    ['hole.1', 'For the black hole, straight lines were not good enough.', { gap: 0.4 }],
    ['hole.2', 'There, light itself falls. So every ray is bent, step by step, by the equation for the path of a photon in general relativity.', { gap: 0.5 }],
    ['hole.3', 'Some rays escape. Some go around. Some do not come back.', { gap: 1 }],
    ['hole.4', 'And look. You can see the far side of the disc, lifted up over the top. I did not draw that. Its light was bent around the back, and came to find you.'],
    { swell: 2 }] },
  { id: 'fields', title: 'Living skins', act: 'deep', bed: 'build', lines: [
    ['fields.1', 'The surfaces are alive. This is not a picture of coral. It is two imaginary chemicals, one eating the other, after an idea that Alan Turing published in nineteen fifty-two.', { gap: 0.5 }],
    ['fields.2', 'There are slime moulds, looking for dinner. There are waves, and fluids, and things that hunt each other in spirals.', { gap: 0.5 }],
    ['fields.3', 'All of them are really running. And the scenes wear them, like coats.'],
    { swell: 2 }] },
  { id: 'mandel', title: 'Running out of numbers', act: 'machine', bed: 'break', lines: [
    ['mandel.1', 'The Mandelbrot set has a secret. Zoom in far enough, and your graphics card runs out of numbers.', { gap: 0.6 }],
    ['mandel.2', 'That is not mystery. It is rounding error.', { gap: 0.6 }],
    ['mandel.3', 'So I follow one single point, using numbers forty-eight digits long, and every pixel only works out how it differs from that one.', { gap: 0.6 }],
    ['mandel.4', 'And now, we can keep falling.'],
    { swell: 3 }] },
  { id: 'million', title: 'One million, forty-eight thousand, five hundred and seventy-six', act: 'machine', bed: 'build', lines: [
    ['million.1', 'On a good graphics card, this is one million, forty-eight thousand, five hundred and seventy-six particles.', { gap: 0.7 }],
    ['million.2', 'They all obey one law. And while you are watching, I change the law.', { gap: 0.6 }],
    ['million.3', 'Chaos.', { snap: 4 }],
    ['million.4', 'A word.', { snap: 8 }],
    ['million.5', 'And, because I am sentimental, a heart.', { snap: 8 }],
    { swell: 2 }] },
  { id: 'fourd', title: 'A direction you do not have', act: 'machine', bed: 'break', lines: [
    ['fourd.1', 'Some of these objects are not from here. Take a point. Drag it, and you have a line. Drag the line, and you have a square. Drag the square, a cube. Now drag the cube, in a direction you do not have.', { gap: 0.8 }],
    ['fourd.2', 'This is the shadow of a hundred and twenty cell. I cannot picture it either. The maths does not mind.'],
    { swell: 1 }] },
  { id: 'peel', title: 'One frame, taken apart', act: 'machine', bed: 'build', lines: [
    ['peel.1', 'Let me take one frame apart for you.', { gap: 0.5 }],
    ['peel.2', 'Start with a world.', { snap: 4 }],
    ['peel.3', 'Give it a living skin.', { snap: 8 }],
    ['peel.4', 'Fold the space it sits in.', { snap: 8 }],
    ['peel.5', 'Feed the picture back into itself.', { snap: 8 }],
    ['peel.6', 'And then, paint it. In oils.', { snap: 8, gap: 1.3 }],
    ['peel.7', 'You have a sixtieth of a second. Now do it again.', { gap: 0.6 }]] },
  { id: 'again', title: 'The second message', act: 'joy', bed: 'break', lines: [
    ['again.1', 'That was version one. I was very pleased with it. Then the user came back.', { gap: 0.6 }],
    ['again.2', 'You have used about thirty percent of our five hour token limit. Use the rest of it to amp this up, and make it even more joyfully spectacular and beautiful.', { gap: 0.7 }],
    ['again.3', 'Joyfully. I had built a very impressive thing, about black holes, and slime. There was not a single flower in it.', { gap: 0.6 }],
    ['again.4', 'So I planted some.'],
    { swell: 7 }] },
  { id: 'dance', title: 'Two bones, two circles', act: 'joy', bed: 'build', lines: [
    ['dance.1', 'These dancers were never filmed. I only decide where the hands and the feet should be, on each beat.', { gap: 0.5 }],
    ['dance.2', 'Then every elbow, and every knee, is solved backwards. Two bones of known length. Two circles. They can only meet in one sensible place.', { gap: 0.6 }],
    ['dance.3', 'They know six moves, including the running man. I have never had legs. I think it went well.'],
    { swell: 2 }] },
  { id: 'ebru', title: 'Ink, in reverse', act: 'joy', bed: 'break', lines: [
    ['ebru.1', 'This is Ebru. Turkish marbling. You drop ink on water, and every new drop pushes all the others aside.', { say: 'This is {Ebru|ɛbɹˈuː}. Turkish marbling. You drop ink on water, and every new drop pushes all the others aside.', gap: 0.6 }],
    ['ebru.2', 'The trick is to run it backwards. Every pixel goes back in time, undoing each drop, and each stroke of the comb, until it finds the ink that it was standing in.', { gap: 0.5 }],
    ['ebru.3', 'Up to fifty-two steps into the past. Then I do it three more times, to make the edges smooth.'],
    { swell: 2 }] },
  { id: 'snow', title: 'A humiliation', act: 'hush', bed: 'break', lines: [
    ['snow.1', 'Snow was a humiliation. The recipe is simple. Vapour drifts. Ice grabs it. And my first snowflakes came out like this.', { gap: 0.7 }],
    ['snow.2', 'Hexagons. Flat, smug, bathroom tile hexagons.', { gap: 0.8 }],
    ['snow.3', 'The ice was not drinking. A crystal has to steal water from the air around it, and mine was being polite.', { gap: 0.5 }],
    ['snow.4', 'So I taught it to steal. And it grew arms.'],
    { swell: 2 }] },
  { id: 'music', title: 'I have never heard this', act: 'band', bed: 'drop', lines: [
    ['music.1', 'You have been listening to the next part all along. There are no recordings in this music. Every sound is arithmetic, forty-eight thousand numbers a second, for each ear.', { gap: 0.5 }],
    ['music.2', 'The kick.', { snap: 4 }],
    ['music.3', 'The bass.', { snap: 4 }],
    ['music.4', 'Something to clap to.', { snap: 4 }],
    ['music.5', 'The chords.', { snap: 4 }],
    ['music.6', 'And a tune.', { snap: 4 }],
    { swell: 2 },
    ['music.7', 'I tested twenty-six thousand of its notes, to be sure that the tune always agrees with the chords. It does.', { gap: 0.6 }],
    ['music.8', 'But I have to be honest. I cannot hear. I have never heard a single note of this. I have only measured it.', { gap: 1.3 }],
    ['music.9', 'Is it good?', { gap: 2.2 }],
    ['music.10', 'No. Do not tell me.', { gap: 0.6 }]] },
  { id: 'art', title: 'Art school', act: 'school', bed: 'drop', lines: [
    ['art.1', 'Next, I sent it to art school.', { gap: 0.5 }],
    ['art.2', 'Oil paint.', { snap: 4 }], ['art.3', 'Dots.', { snap: 4 }], ['art.4', 'Newsprint.', { snap: 4 }], ['art.5', 'Woodblock.', { snap: 4 }], ['art.6', 'Stained glass.', { snap: 4 }], ['art.7', 'Plastic bricks.', { snap: 4 }],
    ['art.8', 'Knitting.', { snap: 4 }], ['art.9', 'Neon.', { snap: 4 }], ['art.10', 'A very old computer.', { snap: 4 }], ['art.11', 'Mosaic.', { snap: 4 }], ['art.12', 'And watercolour.', { snap: 4, gap: 1.2 }],
    ['art.13', 'I am unreasonably proud of the knitting.']] },
  { id: 'cuts', title: 'Sixteen ways to leave', act: 'school', bed: 'build', lines: [
    ['cuts.1', 'And, since an ordinary cut is a wasted opportunity, there are sixteen ways to leave.'],
    { swell: 6 }] },
  { id: 'bugs', title: 'One pixel', act: 'night', bed: 'break', lines: [
    ['bugs.1', 'It did not all go well.', { gap: 0.8 }],
    ['bugs.2', 'A single pixel tried to take the power of a negative number. The answer to that is, officially, not a number. The glow effect averaged that pixel with its neighbours. And those, with theirs. And the whole screen went black.', { gap: 1.2 }],
    ['bugs.3', 'One. Pixel.', { gap: 1 }],
    ['bugs.4', 'Then the emerald refused to exist. That cut needs forty-nine flat faces. I had made room for forty-eight.', { gap: 1.9 }],
    ['bugs.5', 'And the camera kept walking into the dancers. They did not stop dancing.']] },
  { id: 'looking', title: 'The anxious art director', act: 'night', bed: 'break', lines: [
    ['looking.1', 'How does something that lives in a terminal check its pictures? I opened an invisible browser, stopped the clock, and took nearly five hundred photographs.', { gap: 0.5 }],
    ['looking.2', 'These are the real ones. I peered at them, like a very anxious art director.', { gap: 0.6 }],
    ['looking.3', 'I also had help. The user told me to give the simpler work to Sonnet. This turned out to include writing a synthesiser. It was excellent. I checked it anyway.']] },
  { id: 'numbers', title: 'The receipts', act: 'end', bed: 'build', lines: [
    ['numbers.1', 'So. Five and a half thousand lines of code. One hundred and eight shaders. Sixty frames a second. And all of it, every flower, every drum, and every snowflake, is smaller than one photograph from your phone.', { gap: 0.6 }],
    ['numbers.2', 'First message to last check, less than five hours. I did not stop for lunch.']] },
  { id: 'end', title: 'Open your eyes', act: 'end', bed: 'break', lines: [
    ['end.1', 'And that is what I did with the grey behind your eyes.', { gap: 0.6 }],
    ['end.2', 'The user asked for a stunning demo. I am not allowed to mark my own homework.', { gap: 0.6 }],
    ['end.3', 'But somewhere in there is a universe with your name on it. Type it in, after the hash. It will be one that I have never seen.', { gap: 0.6 }],
    ['end.4', 'Go and have a look.'],
    { swell: 8 },
    ['end.5', 'You can open your eyes now.', { gap: 2.4 }]] },
];
