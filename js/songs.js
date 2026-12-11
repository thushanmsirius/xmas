/* ==========================================================
   Christmas song list (all traditional / public-domain carols).

   How a song is written:
   - melody: "NOTE:BEATS" items, e.g. "E5:1" = E in octave 5 for one beat.
             "R:1" is a one-beat rest. "|" marks bar lines (only for reading).
   - chords: one chord per bar, used to play the bass line.
             If the section starts with a pickup note, the first chord
             belongs to that pickup (set "pickup" to its length in beats).
   - form:   the order the sections are played in. This is what makes
             each song the full version (every verse and chorus).
   - lead:   "bell", "flute" or "violin".
   - counter (optional, per section): a second line played on bells
             under the lead. Must be the same length as the melody.
   - drums   (optional, per section): true adds a driving beat.
   ========================================================== */

/** Repeats a bar of notes, e.g. the four-note figure in Carol of the Bells. */
function repeatBars(barText, times) {
    const bars = [];
    for (let count = 0; count < times; count++) {
        bars.push(barText);
    }
    return bars.join(' | ');
}

// The famous repeating four-note bell figure (one 3/4 bar)
const CAROL_BELL_FIGURE = 'Bb4:1 A4:0.5 Bb4:0.5 G4:1';

const SONGS = [
    {
        title: 'Jingle Bells',
        beatsPerMinute: 160,
        beatsPerBar: 4,
        lead: 'bell',
        sleighBells: true,
        sections: {
            verse: {
                pickup: 0,
                melody: 'G4:1 E5:1 D5:1 C5:1 | G4:3 G4:0.5 G4:0.5 | G4:1 E5:1 D5:1 C5:1 | A4:4 | ' +
                        'A4:1 F5:1 E5:1 D5:1 | B4:4 | G5:1 G5:1 F5:1 D5:1 | E5:4 | ' +
                        'G4:1 E5:1 D5:1 C5:1 | G4:4 | G4:1 E5:1 D5:1 C5:1 | A4:3 A4:1 | ' +
                        'A4:1 F5:1 E5:1 D5:1 | G5:1 G5:1 G5:1 G5:1 | A5:1 G5:1 F5:1 D5:1 | C5:4',
                chords: 'C C C F | F G G C | C C C F | F G G C'
            },
            chorus: {
                pickup: 0,
                melody: 'E5:1 E5:1 E5:2 | E5:1 E5:1 E5:2 | E5:1 G5:1 C5:1.5 D5:0.5 | E5:4 | ' +
                        'F5:1 F5:1 F5:1.5 F5:0.5 | F5:1 E5:1 E5:1 E5:0.5 E5:0.5 | E5:1 D5:1 D5:1 E5:1 | D5:2 G5:2 | ' +
                        'E5:1 E5:1 E5:2 | E5:1 E5:1 E5:2 | E5:1 G5:1 C5:1.5 D5:0.5 | E5:4 | ' +
                        'F5:1 F5:1 F5:1.5 F5:0.5 | F5:1 E5:1 E5:1 E5:0.5 E5:0.5 | G5:1 G5:1 F5:1 D5:1 | C5:4',
                chords: 'C C C C | F C D G | C C C C | F C G C'
            }
        },
        form: ['verse', 'chorus', 'verse', 'chorus']
    },
    {
        title: 'We Wish You a Merry Christmas',
        beatsPerMinute: 160,
        beatsPerBar: 3,
        lead: 'bell',
        sleighBells: true,
        sections: {
            wish: {
                pickup: 1,
                melody: 'D4:1 | G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 | E4:1 E4:1 E4:1 | A4:1 A4:0.5 B4:0.5 A4:0.5 G4:0.5 | F#4:1 D4:1 D4:1 | ' +
                        'B4:1 B4:0.5 C5:0.5 B4:0.5 A4:0.5 | G4:1 E4:1 D4:0.5 D4:0.5 | E4:1 A4:1 F#4:1 | G4:2',
                chords: 'D | G C A D | B E D G'
            },
            tidings: {
                pickup: 1,
                melody: 'D4:1 | G4:1 G4:1 G4:1 | F#4:2 F#4:1 | G4:1 F#4:1 E4:1 | D4:2 A4:1 | ' +
                        'B4:1 A4:1 G4:1 | D5:1 D4:1 D4:0.5 D4:0.5 | E4:1 A4:1 F#4:1 | G4:2',
                chords: 'D | G D A D | G D D G'
            }
        },
        form: ['wish', 'tidings', 'wish', 'tidings', 'wish', 'tidings', 'wish', 'tidings']
    },
    {
        title: 'Deck the Halls',
        beatsPerMinute: 132,
        beatsPerBar: 4,
        lead: 'bell',
        sleighBells: true,
        sections: {
            verse: {
                pickup: 0,
                melody: 'G5:1.5 F5:0.5 E5:1 D5:1 | C5:1 D5:1 E5:1 C5:1 | D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5 | C5:1 B4:1 C5:2 | ' +
                        'G5:1.5 F5:0.5 E5:1 D5:1 | C5:1 D5:1 E5:1 C5:1 | D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5 | C5:1 B4:1 C5:2 | ' +
                        'D5:1.5 E5:0.5 F5:1 D5:1 | E5:1.5 F5:0.5 G5:1 D5:1 | E5:0.5 F#5:0.5 G5:1 A5:0.5 B5:0.5 C6:1 | B5:1 A5:1 G5:2 | ' +
                        'G5:1.5 F5:0.5 E5:1 D5:1 | C5:1 D5:1 E5:1 C5:1 | A5:0.5 A5:0.5 A5:0.5 A5:0.5 G5:1.5 F5:0.5 | E5:1 D5:1 C5:2',
                chords: 'C C G C | C C G C | G C D G | C C F C'
            }
        },
        form: ['verse', 'verse', 'verse']
    },
    {
        title: 'Silent Night',
        beatsPerMinute: 88,
        beatsPerBar: 3,
        lead: 'flute',
        sleighBells: false,
        sections: {
            verse: {
                pickup: 0,
                melody: 'G5:1.5 A5:0.5 G5:1 | E5:3 | G5:1.5 A5:0.5 G5:1 | E5:3 | D6:2 D6:1 | B5:3 | C6:2 C6:1 | G5:3 | ' +
                        'A5:2 A5:1 | C6:1.5 B5:0.5 A5:1 | G5:1.5 A5:0.5 G5:1 | E5:3 | A5:2 A5:1 | C6:1.5 B5:0.5 A5:1 | G5:1.5 A5:0.5 G5:1 | E5:3 | ' +
                        'D6:2 D6:1 | F6:1.5 D6:0.5 B5:1 | C6:3 | E6:3 | C6:1.5 G5:0.5 E5:1 | G5:1.5 F5:0.5 D5:1 | C5:6',
                chords: 'C C C C | G G C C | F F C C | F F C C | G G C C | C G C C'
            }
        },
        form: ['verse', 'verse', 'verse']
    },
    {
        title: 'Joy to the World',
        beatsPerMinute: 104,
        beatsPerBar: 2,
        lead: 'bell',
        sleighBells: false,
        sections: {
            verse: {
                pickup: 0,
                melody: 'C6:1 B5:0.75 A5:0.25 | G5:1.5 F5:0.5 | E5:1 D5:1 | C5:1.5 G5:0.5 | A5:1.5 A5:0.5 | B5:1.5 B5:0.5 | C6:1.5 C6:0.5 | ' +
                        'C6:0.5 B5:0.5 A5:0.5 G5:0.5 | G5:0.75 F5:0.25 E5:1 | E5:0.5 E5:0.5 E5:0.5 E5:0.25 F5:0.25 | G5:1.5 F5:0.25 E5:0.25 | ' +
                        'D5:0.5 D5:0.5 D5:0.5 D5:0.25 E5:0.25 | F5:1.5 E5:0.5 | C6:1.5 A5:0.5 | G5:0.75 F5:0.25 E5:0.5 F5:0.5 | E5:1 D5:1 | C5:2',
                chords: 'C G C C | F G C C | C C C G | G F C G | C'
            }
        },
        form: ['verse', 'verse', 'verse']
    },
    {
        title: 'Good King Wenceslas',
        beatsPerMinute: 120,
        beatsPerBar: 4,
        lead: 'bell',
        sleighBells: true,
        sections: {
            verse: {
                pickup: 0,
                melody: 'G5:1 G5:1 G5:1 A5:1 | G5:1 G5:1 D5:2 | E5:1 D5:1 E5:1 F#5:1 | G5:2 G5:2 | ' +
                        'G5:1 G5:1 G5:1 A5:1 | G5:1 G5:1 D5:2 | E5:1 D5:1 E5:1 F#5:1 | G5:2 G5:2 | ' +
                        'D6:1 C6:1 B5:1 A5:1 | B5:1 A5:1 G5:2 | E5:1 D5:1 E5:1 F#5:1 | G5:2 G5:2 | ' +
                        'D5:1 D5:1 E5:1 F#5:1 | G5:1 G5:1 A5:2 | D6:1 C6:1 B5:1 A5:1 | G5:2 C6:2 | G5:4',
                chords: 'G G C G | G G C G | D G C G | D G D C | G'
            }
        },
        form: ['verse', 'verse', 'verse']
    },
    {
        // Traditional melody (Mykola Leontovych, 1914). Original arrangement:
        // bell figure throughout, violin lead, and a beat that drops in and builds.
        title: 'Carol of the Bells',
        beatsPerMinute: 168,
        beatsPerBar: 3,
        lead: 'violin',
        sleighBells: false,
        sections: {
            // Bells alone, setting the mood
            intro: {
                pickup: 0,
                drums: false,
                melody: 'R:12',
                counter: repeatBars(CAROL_BELL_FIGURE, 4),
                chords: 'G G G G'
            },
            // Violin plays the figure, then answers a third higher; the beat drops in
            call: {
                pickup: 0,
                drums: true,
                melody: repeatBars('Bb5:1 A5:0.5 Bb5:0.5 G5:1', 4) + ' | ' + repeatBars('D6:1 C6:0.5 D6:0.5 Bb5:1', 4),
                counter: repeatBars(CAROL_BELL_FIGURE, 8),
                chords: 'G G G G | G G G G'
            },
            // The falling "one seems to hear" phrase, twice
            theme: {
                pickup: 0,
                drums: true,
                melody: 'G5:1 G5:0.5 G5:0.5 F5:0.5 Eb5:0.5 | D5:1 D5:0.5 D5:0.5 C5:0.5 Bb4:0.5 | C5:1 C5:0.5 C5:0.5 D5:0.5 C5:0.5 | G4:3 | ' +
                        'G5:1 G5:0.5 G5:0.5 F5:0.5 Eb5:0.5 | D5:1 D5:0.5 D5:0.5 C5:0.5 Bb4:0.5 | C5:1 C5:0.5 C5:0.5 D5:0.5 C5:0.5 | G4:3',
                counter: repeatBars(CAROL_BELL_FIGURE, 8),
                chords: 'G Eb C G | G Eb C G'
            },
            // Climbing runs up to a big high note before the theme returns
            climb: {
                pickup: 0,
                drums: true,
                melody: 'G4:0.5 A4:0.5 Bb4:0.5 C5:0.5 D5:0.5 Eb5:0.5 | F5:0.5 G5:0.5 A5:0.5 Bb5:0.5 A5:1 | G5:3 | D5:3 | ' +
                        'G4:0.5 A4:0.5 Bb4:0.5 C5:0.5 D5:0.5 Eb5:0.5 | F#5:0.5 G5:0.5 A5:0.5 Bb5:0.5 C6:1 | D6:3 | D6:3',
                counter: repeatBars(CAROL_BELL_FIGURE, 8),
                chords: 'G F Eb D | G D D D'
            },
            // Beat stops; long violin notes fall away over the bells
            outro: {
                pickup: 0,
                drums: false,
                melody: 'G5:3 | D5:3 | Bb4:3 | G4:3',
                counter: repeatBars(CAROL_BELL_FIGURE, 4),
                chords: 'G G G G'
            }
        },
        form: ['intro', 'call', 'theme', 'call', 'climb', 'theme', 'theme', 'call', 'climb', 'theme', 'call', 'outro']
    }
];
