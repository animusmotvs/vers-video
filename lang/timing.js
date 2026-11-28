// timing.js - LÁNG: the one table to edit when a reading arrives.
//
// Every verse line has a start and an end in seconds. The animation is keyed to these numbers, not to absolute times:
// shots, poses and transitions are written as "line 7 start + 1.2 s", so moving a line here moves the motion that belongs to it.
// `at` holds the few words that are sync points inside a line (seconds from the line's own start).
// With a narration file: listen, write the real starts/ends here, and set AUDIO to the file name (relative to lang/).
window.BIDE = window.BIDE || {};
(function () {
  const B = window.BIDE;
  const LINES = [
    // measured on narration.m4a (pauses + syllable peaks). Title read at 0.92-1.67 ("Tóth Árpád") and 2.92-3.19 ("Láng").
    //  #   start  end    text                                   sync words (seconds from line start)
    [1, 4.31, 6.76, 'Eldobtam egy gyufát, s legott'],
    [2, 7.20, 9.05, 'Hetyke lobogásba fogott,', { Hetyke: 0.05 }],
    [3, 9.45, 11.54, 'Lábhegyre állt a kis nyulánk,', { 'Lábhegyre': 0.0 }],
    [4, 11.88, 14.18, 'Hegyes sipkájú sárga láng,'],
    [5, 14.71, 17.22, 'Vígat nyújtózott, furcsa törpe,'],
    [6, 17.52, 19.35, 'Izgett-mozgott, előre, körbe,'],
    [7, 19.60, 21.79, 'Lengett, táncolt, a zöldbe mart,', { mart: 1.85 }],
    [8, 22.24, 24.84, 'Nyilván pompás tűzvészt akart,'],
    [9, 25.09, 26.85, 'Piros csodát, izzó leget,'],
    [10, 27.00, 28.94, 'Égő erdőt, kigyúlt eget;'],            // then a long breath (to 30.7) before "De"
    [11, 30.72, 32.38, 'De gőggel álltak fenn a fák,', { De: 0.0 }],
    [12, 33.16, 35.12, 'És mosolygott minden virág,'],
    [13, 35.98, 37.68, 'Nem rezzent senki fel a vészre,'],
    [14, 38.50, 40.62, 'A száraz fű se vette észre,'],
    [15, 41.69, 43.00, 'S a lázas törpe láng lehűlt,'],
    [16, 44.15, 47.84, 'Elfáradt, és a földre ült,'],          // read slowly, in three pieces
    [17, 48.83, 50.69, 'Lobbant még egy-kettőt szegény,', { 'egy-kettőt': .8 }],
    [18, 51.48, 53.37, 'S meghalt a moha szőnyegén.'],
    [19, 54.28, 57.20, 'Nem látta senki más, csak én.', { 'csak én': 2.13 }]   // quietly, as if to oneself
  ];
  // All times above are seconds of the narration (absolute). The film opens on the title card (poet and title, written by hand);
  // the drawn story starts at START and runs to END (the last frame held two seconds after the fingers stop).
  const START = 3.75;        // title card 0 .. START (a painted transition straddles START); the match is let go on "Eldobtam"
  const END = 60.0;          // fingers stop ~57.9, then the last frame is held two seconds
  const AUDIO = 'narration.m4a'; // in lang/; tools/lang.mjs film --audio lang/narration.m4a muxes it

  // the shots are written in film time (0 = START): L() hands them line times already shifted
  const L = i => { const r = LINES[i - 1], o = START; return { n: r[0], t0: r[1] - o, t1: r[2] - o, text: r[3], at: w => r[1] - o + ((r[4] || {})[w] ?? 0) }; };
  // shots: id, start, end. Starts follow the lines, so they move with them.
  const SHOTS = () => [
    ['s1', 0, L(3).t0 - 0.2],          // the thrown match
    ['s2', L(3).t0 - 0.2, L(8).t0 - 0.2], // on tiptoe
    ['s3', L(8).t0 - 0.2, L(11).t0],   // as big as it imagines itself; the vision ends on "De"
    ['s4', L(11).t0, L(15).t0 - 0.1], // the size of the forest (wide frame held through line 14 and its breath)
    ['s5', L(15).t0 - 0.1, L(19).t0 - 1.4], // it sits down on the ground
    ['s6', L(19).t0 - 1.4, END - START] // the witness
  ];
  B.LANG = Object.assign(B.LANG || {}, { LINES, START, END, AUDIO, L, SHOTS, FPS: 24, W: 1080, H: 1920 });
})();
