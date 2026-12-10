/* ==========================================================
   Christmas music made with the Web Audio API.
   No audio files are needed: the bells, bass and sleigh bells
   are synthesized, so it works offline on any kiosk.
   Songs are public-domain carols.
   ========================================================== */

const MASTER_VOLUME = 0.55;
const SONG_GAP_SECONDS = 1.5;       // pause between songs
const SCHEDULE_AHEAD_SECONDS = 1;   // queue the next song this early to avoid gaps

// Each track is a list of [note, beats]. "R" is a rest.
const SONGS = [
    {
        name: 'Jingle Bells',
        beatsPerMinute: 168,
        beatsPerBar: 4,
        melody: [
            ['E5', 1], ['E5', 1], ['E5', 2],
            ['E5', 1], ['E5', 1], ['E5', 2],
            ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
            ['E5', 4],
            ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
            ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
            ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1],
            ['D5', 2], ['G5', 2],
            ['E5', 1], ['E5', 1], ['E5', 2],
            ['E5', 1], ['E5', 1], ['E5', 2],
            ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
            ['E5', 4],
            ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
            ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
            ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1],
            ['C5', 4]
        ],
        bass: [
            ['C3', 2], ['G2', 2], ['C3', 2], ['G2', 2], ['C3', 2], ['G2', 2], ['C3', 2], ['G2', 2],
            ['F2', 2], ['C3', 2], ['C3', 2], ['G2', 2], ['D3', 2], ['A2', 2], ['G2', 2], ['D3', 2],
            ['C3', 2], ['G2', 2], ['C3', 2], ['G2', 2], ['C3', 2], ['G2', 2], ['C3', 2], ['G2', 2],
            ['F2', 2], ['C3', 2], ['C3', 2], ['G2', 2], ['G2', 2], ['D3', 2], ['C3', 4]
        ]
    },
    {
        name: 'We Wish You a Merry Christmas',
        beatsPerMinute: 150,
        beatsPerBar: 3,
        melody: [
            ['D5', 1],
            ['G5', 1], ['G5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F#5', 0.5],
            ['E5', 1], ['E5', 1], ['E5', 1],
            ['A5', 1], ['A5', 0.5], ['B5', 0.5], ['A5', 0.5], ['G5', 0.5],
            ['F#5', 1], ['D5', 1], ['D5', 1],
            ['B5', 1], ['B5', 0.5], ['C6', 0.5], ['B5', 0.5], ['A5', 0.5],
            ['G5', 1], ['E5', 1], ['D5', 0.5], ['D5', 0.5],
            ['E5', 1], ['A5', 1], ['F#5', 1],
            ['G5', 2], ['R', 1]
        ],
        bass: [
            ['R', 1],
            ['G2', 3], ['C3', 3], ['A2', 3], ['D3', 3],
            ['B2', 3], ['E3', 3], ['C3', 2], ['D3', 1],
            ['G2', 2], ['R', 1]
        ]
    }
];

function ChristmasMusic() {
    this.context = null;
    this.masterGain = null;
    this.reverb = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.songIndex = 0;
    this.nextSongTimer = null;
}

/** Creates the audio graph. Safe to call more than once. */
ChristmasMusic.prototype.init = function () {
    if (this.context) {
        return;
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
        return;
    }

    this.context = new AudioContextClass();

    this.masterGain = this.context.createGain();
    this.masterGain.gain.value = this.muted ? 0 : MASTER_VOLUME;
    this.masterGain.connect(this.context.destination);

    // A light reverb makes the bells sound like they are outside in the snow
    this.reverb = this.context.createConvolver();
    this.reverb.buffer = this.createReverbImpulse(2.2);
    const reverbLevel = this.context.createGain();
    reverbLevel.gain.value = 0.35;
    this.reverb.connect(reverbLevel);
    reverbLevel.connect(this.masterGain);

    this.noiseBuffer = this.createNoiseBuffer();
};

ChristmasMusic.prototype.isRunning = function () {
    return this.context !== null && this.context.state === 'running';
};

/** Tries to start playback. Browsers may keep it suspended until the user taps. */
ChristmasMusic.prototype.start = function () {
    this.init();
    if (!this.context) {
        return Promise.resolve(false);
    }

    const music = this;
    return this.context.resume().then(function () {
        if (music.nextSongTimer === null && music.isRunning()) {
            music.playSong(music.context.currentTime + 0.2);
        }
        return music.isRunning();
    }).catch(function () {
        return false;
    });
};

ChristmasMusic.prototype.setMuted = function (muted) {
    this.muted = muted;
    if (!this.masterGain) {
        return;
    }

    const now = this.context.currentTime;
    const target = muted ? 0 : MASTER_VOLUME;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(target, now + 0.3);
};

/** Schedules one whole song and queues the next one to follow it. */
ChristmasMusic.prototype.playSong = function (startTime) {
    const song = SONGS[this.songIndex];
    const secondsPerBeat = 60 / song.beatsPerMinute;

    const melodyBeats = this.scheduleTrack(song.melody, startTime, secondsPerBeat, this.playBell);
    this.scheduleTrack(song.bass, startTime, secondsPerBeat, this.playBass);
    this.scheduleSleighBells(melodyBeats, song.beatsPerBar, startTime, secondsPerBeat);

    const songEndTime = startTime + melodyBeats * secondsPerBeat + SONG_GAP_SECONDS;
    this.songIndex = (this.songIndex + 1) % SONGS.length;

    const music = this;
    const waitMilliseconds = Math.max((songEndTime - this.context.currentTime - SCHEDULE_AHEAD_SECONDS) * 1000, 0);
    this.nextSongTimer = setTimeout(function () {
        music.playSong(songEndTime);
    }, waitMilliseconds);
};

/** Plays each note of a track with the given instrument. Returns the track length in beats. */
ChristmasMusic.prototype.scheduleTrack = function (track, startTime, secondsPerBeat, instrument) {
    let beat = 0;

    for (let index = 0; index < track.length; index++) {
        const noteName = track[index][0];
        const beats = track[index][1];

        if (noteName !== 'R') {
            instrument.call(this, noteToFrequency(noteName), startTime + beat * secondsPerBeat, beats * secondsPerBeat);
        }
        beat += beats;
    }

    return beat;
};

ChristmasMusic.prototype.scheduleSleighBells = function (totalBeats, beatsPerBar, startTime, secondsPerBeat) {
    for (let beat = 0; beat < totalBeats; beat += 0.5) {
        const isOffBeat = beat % 1 !== 0;
        const isBarStart = beat % beatsPerBar === 0;
        let volume = 0.06;

        if (isOffBeat) {
            volume = 0.03;
        } else if (isBarStart) {
            volume = 0.09;
        }

        this.playSleighBell(startTime + beat * secondsPerBeat, volume);
    }
};

/* ---------- Instruments ---------- */

// A bell: a few sine waves with slightly "out of tune" overtones that fade out
ChristmasMusic.prototype.playBell = function (frequency, time, duration) {
    const partials = [
        { ratio: 1,    volume: 0.22, decay: 1.4 },
        { ratio: 2,    volume: 0.09, decay: 0.8 },
        { ratio: 3.01, volume: 0.05, decay: 0.5 },
        { ratio: 4.2,  volume: 0.025, decay: 0.3 }
    ];
    const ringTime = Math.max(duration, 0.4);

    for (let index = 0; index < partials.length; index++) {
        const partial = partials[index];
        const oscillator = this.context.createOscillator();
        const gain = this.context.createGain();
        const endTime = time + ringTime * partial.decay + 0.3;

        oscillator.type = 'sine';
        oscillator.frequency.value = frequency * partial.ratio;

        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(partial.volume, time + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

        oscillator.connect(gain);
        gain.connect(this.masterGain);
        gain.connect(this.reverb);

        oscillator.start(time);
        oscillator.stop(endTime + 0.05);
    }
};

// A soft, round bass note
ChristmasMusic.prototype.playBass = function (frequency, time, duration) {
    const oscillator = this.context.createOscillator();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    const endTime = time + duration * 0.95;

    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;

    filter.type = 'lowpass';
    filter.frequency.value = 600;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.28, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    oscillator.start(time);
    oscillator.stop(endTime + 0.05);
};

// Sleigh bells: a short burst of high-pitched noise
ChristmasMusic.prototype.playSleighBell = function (time, volume) {
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();

    source.buffer = this.noiseBuffer;

    filter.type = 'bandpass';
    filter.frequency.value = 8500;
    filter.Q.value = 1.2;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    // Start at a random point in the noise so every hit sounds a little different
    source.start(time, Math.random() * 0.5, 0.2);
};

/* ---------- Helpers ---------- */

ChristmasMusic.prototype.createNoiseBuffer = function () {
    const length = this.context.sampleRate;   // one second
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const samples = buffer.getChannelData(0);

    for (let index = 0; index < length; index++) {
        samples[index] = Math.random() * 2 - 1;
    }
    return buffer;
};

ChristmasMusic.prototype.createReverbImpulse = function (seconds) {
    const length = Math.round(this.context.sampleRate * seconds);
    const buffer = this.context.createBuffer(2, length, this.context.sampleRate);

    for (let channel = 0; channel < 2; channel++) {
        const samples = buffer.getChannelData(channel);
        for (let index = 0; index < length; index++) {
            const fade = Math.pow(1 - index / length, 3);
            samples[index] = (Math.random() * 2 - 1) * fade;
        }
    }
    return buffer;
};

const NOTE_OFFSETS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const A4_FREQUENCY = 440;
const A4_MIDI_NUMBER = 69;

/** Turns a note name like "F#5" into its frequency in Hz. */
function noteToFrequency(noteName) {
    const letter = noteName.charAt(0);
    let accidental = 0;
    let octaveText = noteName.slice(1);

    if (octaveText.charAt(0) === '#') {
        accidental = 1;
        octaveText = octaveText.slice(1);
    } else if (octaveText.charAt(0) === 'b') {
        accidental = -1;
        octaveText = octaveText.slice(1);
    }

    const octave = parseInt(octaveText, 10);
    const midiNumber = (octave + 1) * 12 + NOTE_OFFSETS[letter] + accidental;
    return A4_FREQUENCY * Math.pow(2, (midiNumber - A4_MIDI_NUMBER) / 12);
}
