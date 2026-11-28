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
    [1, 0.80, 3.40, 'Eldobtam egy gyufát, s legott'],
    [2, 3.60, 6.40, 'Hetyke lobogásba fogott,', { Hetyke: 0.05 }],
    [3, 7.20, 9.80, 'Lábhegyre állt a kis nyulánk,', { 'Lábhegyre': 0.0 }],
    [4, 9.90, 12.30, 'Hegyes sipkájú sárga láng,'],
    [5, 12.60, 15.00, 'Vígat nyújtózott, furcsa törpe,'],
    [6, 15.10, 17.60, 'Izgett-mozgott, előre, körbe,'],
    [7, 17.80, 20.60, 'Lengett, táncolt, a zöldbe mart,', { mart: 2.15 }],
    [8, 21.20, 23.80, 'Nyilván pompás tűzvészt akart,'],
    [9, 24.00, 26.40, 'Piros csodát, izzó leget,'],
    [10, 27.00, 30.60, 'Égő erdőt, kigyúlt eget;'],            // a bigger breath is allowed before this line
    [11, 32.00, 34.90, 'De gőggel álltak fenn a fák,', { De: 0.0 }],
    [12, 35.10, 37.70, 'És mosolygott minden virág,'],
    [13, 38.10, 40.70, 'Nem rezzent senki fel a vészre,'],
    [14, 40.90, 43.50, 'A száraz fű se vette észre,'],          // hold the wide frame a full breath after this
    [15, 44.60, 47.20, 'S a lázas törpe láng lehűlt,'],
    [16, 47.40, 50.20, 'Elfáradt, és a földre ült,'],
    [17, 50.80, 53.80, 'Lobbant még egy-kettőt szegény,'],
    [18, 54.20, 57.40, 'S meghalt a moha szőnyegén.'],
    [19, 59.40, 62.60, 'Nem látta senki más, csak én.', { 'csak én': 2.15 }]   // quietly, as if to oneself
  ];
  const END = 65.0;          // the last frame is held two seconds after the fingers stop
  const AUDIO = null;        // e.g. 'narration.m4a' once it exists

  const L = i => { const r = LINES[i - 1]; return { n: r[0], t0: r[1], t1: r[2], text: r[3], at: w => r[1] + ((r[4] || {})[w] ?? 0) }; };
  // shots: id, start, end. Starts follow the lines, so they move with them.
  const SHOTS = () => [
    ['s1', 0, L(3).t0 - 0.2],          // the thrown match
    ['s2', L(3).t0 - 0.2, L(8).t0 - 0.2], // on tiptoe
    ['s3', L(8).t0 - 0.2, L(11).t0],   // as big as it imagines itself; the vision ends on "De"
    ['s4', L(11).t0, L(15).t0 - 0.6], // the size of the forest
    ['s5', L(15).t0 - 0.6, L(19).t0 - 1.4], // it sits down on the ground
    ['s6', L(19).t0 - 1.4, END]       // the witness
  ];
  B.LANG = Object.assign(B.LANG || {}, { LINES, END, AUDIO, L, SHOTS, FPS: 24, W: 1080, H: 1920 });
})();
