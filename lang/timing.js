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
    //  #   start  end    text                                   sync words (seconds from line start)
    [1, 4.80, 7.40, 'Eldobtam egy gyufát, s legott'],
    [2, 7.60, 10.40, 'Hetyke lobogásba fogott,', { Hetyke: 0.05 }],
    [3, 11.20, 13.80, 'Lábhegyre állt a kis nyulánk,', { 'Lábhegyre': 0.0 }],
    [4, 13.90, 16.30, 'Hegyes sipkájú sárga láng,'],
    [5, 16.60, 19.00, 'Vígat nyújtózott, furcsa törpe,'],
    [6, 19.10, 21.60, 'Izgett-mozgott, előre, körbe,'],
    [7, 21.80, 24.60, 'Lengett, táncolt, a zöldbe mart,', { mart: 2.15 }],
    [8, 25.20, 27.80, 'Nyilván pompás tűzvészt akart,'],
    [9, 28.00, 30.40, 'Piros csodát, izzó leget,'],
    [10, 31.00, 34.60, 'Égő erdőt, kigyúlt eget;'],            // a bigger breath is allowed before this line
    [11, 36.00, 38.90, 'De gőggel álltak fenn a fák,', { De: 0.0 }],
    [12, 39.10, 41.70, 'És mosolygott minden virág,'],
    [13, 42.10, 44.70, 'Nem rezzent senki fel a vészre,'],
    [14, 44.90, 47.50, 'A száraz fű se vette észre,'],          // hold the wide frame a full breath after this
    [15, 48.60, 51.20, 'S a lázas törpe láng lehűlt,'],
    [16, 51.40, 54.20, 'Elfáradt, és a földre ült,'],
    [17, 54.80, 57.80, 'Lobbant még egy-kettőt szegény,'],
    [18, 58.20, 61.40, 'S meghalt a moha szőnyegén.'],
    [19, 63.40, 66.60, 'Nem látta senki más, csak én.', { 'csak én': 2.15 }]   // quietly, as if to oneself
  ];
  // All times above are seconds of the narration (absolute). The film opens on the title card (poet and title, written by hand);
  // the drawn story starts at START and runs to END (the last frame held two seconds after the fingers stop).
  const START = 4.0;         // title card 0 .. START (a painted transition straddles START)
  const END = 69.0;
  const AUDIO = null;        // e.g. 'lang.mp3' (in lang/) once it exists; tools/lang.mjs film --audio lang/lang.mp3 muxes it

  // the shots are written in film time (0 = START): L() hands them line times already shifted
  const L = i => { const r = LINES[i - 1], o = START; return { n: r[0], t0: r[1] - o, t1: r[2] - o, text: r[3], at: w => r[1] - o + ((r[4] || {})[w] ?? 0) }; };
  // shots: id, start, end. Starts follow the lines, so they move with them.
  const SHOTS = () => [
    ['s1', 0, L(3).t0 - 0.2],          // the thrown match
    ['s2', L(3).t0 - 0.2, L(8).t0 - 0.2], // on tiptoe
    ['s3', L(8).t0 - 0.2, L(11).t0],   // as big as it imagines itself; the vision ends on "De"
    ['s4', L(11).t0, L(15).t0 - 0.6], // the size of the forest
    ['s5', L(15).t0 - 0.6, L(19).t0 - 1.4], // it sits down on the ground
    ['s6', L(19).t0 - 1.4, END - START] // the witness
  ];
  B.LANG = Object.assign(B.LANG || {}, { LINES, START, END, AUDIO, L, SHOTS, FPS: 24, W: 1080, H: 1920 });
})();
