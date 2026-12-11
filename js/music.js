/* ==========================================================
   Christmas music made with the Web Audio API.
   No audio files are needed: bells, flute, bass and sleigh bells
   are synthesized, so it works offline on any kiosk.
   The songs themselves live in songs.js.

   Notes are queued a little ahead of time by a small scheduler
   (instead of the whole song at once), so we can switch songs
   instantly when someone picks one from the list.
   ========================================================== */

const MASTER_VOLUME = 0.55;
const REVERB_LEVEL = 0.3;
const SONG_GAP_SECONDS = 2;          // pause between songs
const LOOKAHEAD_SECONDS = 0.4;       // how far ahead notes are queued
const SCHEDULER_INTERVAL_MS = 100;   // how often the queue is topped up
const SONG_FADE_OUT_SECONDS = 0.4;   // fade when switching songs

const PLAY_MODE_ALL = 'all';         // play the whole list, then start again
const PLAY_MODE_ONE = 'one';         // repeat the current song

function ChristmasMusic() {
    this.context = null;
    this.masterGain = null;
    this.reverbInput = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.playMode = PLAY_MODE_ALL;

    // State of the song that is playing now
    this.songIndex = 0;
    this.songBus = null;
    this.events = [];
    this.nextEventIndex = 0;
    this.songStartTime = 0;
    this.songEndTime = 0;
    this.secondsPerBeat = 0.5;
    this.leadInstrument = 'bell';

    // Called with the song index whenever a new song starts
    this.onSongChange = null;
}

/** Creates the audio graph and the scheduler. Safe to call more than once. */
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

    // A light reverb makes the music sound like it is outside in the snow
    const reverb = this.context.createConvolver();
    reverb.buffer = this.createReverbImpulse(2.2);
    const reverbLevel = this.context.createGain();
    reverbLevel.gain.value = REVERB_LEVEL;
    reverb.connect(reverbLevel);
    reverbLevel.connect(this.masterGain);
    this.reverbInput = reverb;

    this.noiseBuffer = this.createNoiseBuffer();

    const music = this;
    setInterval(function () {
        music.scheduleNotes();
    }, SCHEDULER_INTERVAL_MS);
};

ChristmasMusic.prototype.isRunning = function () {
    return this.context !== null && this.context.state === 'running';
};

ChristmasMusic.prototype.getSongTitles = function () {
    return SONGS.map(function (song) {
        return song.title;
    });
};

/** Tries to start playback. Browsers may keep it suspended until the user taps. */
ChristmasMusic.prototype.start = function () {
    this.init();
    if (!this.context) {
        return Promise.resolve(false);
    }

    const music = this;
    return this.context.resume().then(function () {
        if (music.songBus === null && music.isRunning()) {
            music.playSong(music.songIndex);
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

ChristmasMusic.prototype.setPlayMode = function (playMode) {
    this.playMode = playMode === PLAY_MODE_ONE ? PLAY_MODE_ONE : PLAY_MODE_ALL;
};

/** Stops whatever is playing and starts the song at the given index. */
ChristmasMusic.prototype.playSong = function (index) {
    this.init();
    if (!this.context) {
        return;
    }

    this.stopCurrentSong();

    const song = SONGS[index];
    const built = buildSongEvents(song);

    this.songIndex = index;
    this.events = built.events;
    this.nextEventIndex = 0;
    this.secondsPerBeat = 60 / song.beatsPerMinute;
    this.leadInstrument = song.lead;
    this.songStartTime = this.context.currentTime + 0.15;
    this.songEndTime = this.songStartTime + built.totalBeats * this.secondsPerBeat + SONG_GAP_SECONDS;

    // Each song gets its own volume bus so it can be faded out on its own
    this.songBus = this.context.createGain();
    this.songBus.connect(this.masterGain);
    this.songBus.connect(this.reverbInput);

    this.scheduleNotes();

    if (this.onSongChange) {
        this.onSongChange(index);
    }
};

ChristmasMusic.prototype.playNextSong = function () {
    this.playSong((this.songIndex + 1) % SONGS.length);
};

ChristmasMusic.prototype.stopCurrentSong = function () {
    if (!this.songBus) {
        return;
    }

    const oldBus = this.songBus;
    const now = this.context.currentTime;

    oldBus.gain.setValueAtTime(oldBus.gain.value, now);
    oldBus.gain.linearRampToValueAtTime(0, now + SONG_FADE_OUT_SECONDS);
    setTimeout(function () {
        oldBus.disconnect();
    }, (SONG_FADE_OUT_SECONDS + 0.2) * 1000);

    this.songBus = null;
};

/** Queues every note that starts within the lookahead window, and moves on when the song ends. */
ChristmasMusic.prototype.scheduleNotes = function () {
    if (!this.songBus) {
        return;
    }

    const now = this.context.currentTime;

    while (this.nextEventIndex < this.events.length) {
        const event = this.events[this.nextEventIndex];
        const eventTime = this.songStartTime + event.beat * this.secondsPerBeat;

        if (eventTime > now + LOOKAHEAD_SECONDS) {
            break;
        }

        this.playEvent(event, eventTime);
        this.nextEventIndex++;
    }

    const songFinished = this.nextEventIndex >= this.events.length && now >= this.songEndTime;
    if (!songFinished) {
        return;
    }

    if (this.playMode === PLAY_MODE_ONE) {
        this.playSong(this.songIndex);
    } else {
        this.playNextSong();
    }
};

ChristmasMusic.prototype.playEvent = function (event, time) {
    const duration = event.beats * this.secondsPerBeat;

    if (event.kind === 'lead' && this.leadInstrument === 'flute') {
        this.playFlute(event.frequency, time, duration);
    } else if (event.kind === 'lead' && this.leadInstrument === 'violin') {
        this.playViolin(event.frequency, time, duration);
    } else if (event.kind === 'lead' || event.kind === 'counter') {
        this.playBell(event.frequency, time, duration);
    } else if (event.kind === 'bass') {
        this.playBass(event.frequency, time, duration);
    } else if (event.kind === 'sleigh') {
        this.playSleighBell(time, event.volume);
    } else if (event.kind === 'kick') {
        this.playKick(time);
    } else if (event.kind === 'snare') {
        this.playSnare(time);
    } else if (event.kind === 'hat') {
        this.playHiHat(time, event.volume);
    }
};

/* ---------- Instruments ---------- */

// A bell: a few sine waves with slightly "out of tune" overtones that fade out.
// "output" is optional: songs play into their own bus, sound effects pass the master volume.
ChristmasMusic.prototype.playBell = function (frequency, time, duration, output) {
    const partials = [
        { ratio: 1,    volume: 0.22,  decay: 1.4 },
        { ratio: 2,    volume: 0.09,  decay: 0.8 },
        { ratio: 3.01, volume: 0.05,  decay: 0.5 },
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
        gain.connect(output || this.songBus);

        oscillator.start(time);
        oscillator.stop(endTime + 0.05);
    }
};

// A soft flute: a filtered triangle wave with a gentle vibrato, held for the whole note
ChristmasMusic.prototype.playFlute = function (frequency, time, duration) {
    const oscillator = this.context.createOscillator();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    const vibrato = this.context.createOscillator();
    const vibratoDepth = this.context.createGain();
    const noteEnd = time + duration * 0.95;
    const releaseEnd = noteEnd + 0.3;

    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;

    // Vibrato: a slow wobble of the pitch, like a real player's breath
    vibrato.frequency.value = 5;
    vibratoDepth.gain.value = frequency * 0.006;
    vibrato.connect(vibratoDepth);
    vibratoDepth.connect(oscillator.frequency);

    filter.type = 'lowpass';
    filter.frequency.value = 2400;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.22, time + 0.06);
    gain.gain.setValueAtTime(0.18, Math.max(noteEnd - 0.05, time + 0.07));
    gain.gain.exponentialRampToValueAtTime(0.0001, releaseEnd);

    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(this.songBus);

    oscillator.start(time);
    vibrato.start(time);
    oscillator.stop(releaseEnd + 0.05);
    vibrato.stop(releaseEnd + 0.05);
};

// A violin: two slightly detuned sawtooth waves (a fuller, bowed sound), filtered,
// with a short bow attack and vibrato that starts a moment after the note, like a real player
ChristmasMusic.prototype.playViolin = function (frequency, time, duration) {
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    const vibrato = this.context.createOscillator();
    const vibratoDepth = this.context.createGain();
    const noteEnd = time + duration * 0.92;
    const releaseEnd = noteEnd + 0.18;
    const detuneCents = [-5, 5];

    vibrato.frequency.value = 5.5;
    vibratoDepth.gain.setValueAtTime(0, time);
    vibratoDepth.gain.linearRampToValueAtTime(frequency * 0.007, time + Math.min(0.25, duration * 0.6));
    vibrato.connect(vibratoDepth);

    filter.type = 'lowpass';
    filter.frequency.value = Math.min(frequency * 6, 5000);
    filter.Q.value = 1.5;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.09, time + 0.04);
    gain.gain.setValueAtTime(0.075, Math.max(noteEnd - 0.03, time + 0.05));
    gain.gain.exponentialRampToValueAtTime(0.0001, releaseEnd);

    for (let index = 0; index < detuneCents.length; index++) {
        const oscillator = this.context.createOscillator();
        oscillator.type = 'sawtooth';
        oscillator.frequency.value = frequency;
        oscillator.detune.value = detuneCents[index];
        vibratoDepth.connect(oscillator.frequency);
        oscillator.connect(filter);
        oscillator.start(time);
        oscillator.stop(releaseEnd + 0.05);
    }

    filter.connect(gain);
    gain.connect(this.songBus);

    vibrato.start(time);
    vibrato.stop(releaseEnd + 0.05);
};

// Kick drum: a sine wave that drops quickly in pitch
ChristmasMusic.prototype.playKick = function (time) {
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(150, time);
    oscillator.frequency.exponentialRampToValueAtTime(45, time + 0.12);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.7, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.35);

    oscillator.connect(gain);
    gain.connect(this.songBus);

    oscillator.start(time);
    oscillator.stop(time + 0.4);
};

// Snare drum: a burst of noise plus a short low "body" tone
ChristmasMusic.prototype.playSnare = function (time) {
    const noise = this.context.createBufferSource();
    const noiseFilter = this.context.createBiquadFilter();
    const noiseGain = this.context.createGain();
    const body = this.context.createOscillator();
    const bodyGain = this.context.createGain();

    noise.buffer = this.noiseBuffer;
    noiseFilter.type = 'highpass';
    noiseFilter.frequency.value = 1500;

    noiseGain.gain.setValueAtTime(0.0001, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.28, time + 0.004);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.2);

    body.type = 'triangle';
    body.frequency.value = 190;
    bodyGain.gain.setValueAtTime(0.0001, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.25, time + 0.004);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.songBus);
    body.connect(bodyGain);
    bodyGain.connect(this.songBus);

    noise.start(time, Math.random() * 0.5, 0.25);
    body.start(time);
    body.stop(time + 0.15);
};

// Hi-hat: a very short tick of high noise
ChristmasMusic.prototype.playHiHat = function (time, volume) {
    const noise = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();

    noise.buffer = this.noiseBuffer;
    filter.type = 'highpass';
    filter.frequency.value = 7000;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.songBus);

    noise.start(time, Math.random() * 0.5, 0.08);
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
    gain.gain.exponentialRampToValueAtTime(0.26, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(this.songBus);

    oscillator.start(time);
    oscillator.stop(endTime + 0.05);
};

// Sleigh bells: a short burst of high-pitched noise
ChristmasMusic.prototype.playSleighBell = function (time, volume, output) {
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
    gain.connect(output || this.songBus);

    // Start at a random point in the noise so every hit sounds a little different
    source.start(time, Math.random() * 0.5, 0.2);
};

/* ---------- Sound effects ---------- */

const FLYBY_BELL_SHAKES = 28;
const FLYBY_SHAKE_SECONDS = 0.12;
const FLYBY_CHIME_NOTES = ['G5', 'C6', 'E6', 'G6', 'C7', 'E7'];
const FLYBY_CHIME_STEP_SECONDS = 0.08;

/** Sleigh bells that swell and fade, plus a magic rising chime, for Santa's flyover. */
ChristmasMusic.prototype.playSantaFlyby = function () {
    if (!this.isRunning()) {
        return;
    }

    const startTime = this.context.currentTime + 0.05;

    for (let shake = 0; shake < FLYBY_BELL_SHAKES; shake++) {
        // Quiet -> loud -> quiet, like the sleigh passing overhead
        const swell = Math.sin(Math.PI * shake / FLYBY_BELL_SHAKES);
        this.playSleighBell(startTime + shake * FLYBY_SHAKE_SECONDS, 0.02 + 0.12 * swell, this.masterGain);
    }

    for (let index = 0; index < FLYBY_CHIME_NOTES.length; index++) {
        const noteTime = startTime + 0.4 + index * FLYBY_CHIME_STEP_SECONDS;
        this.playBell(noteToFrequency(FLYBY_CHIME_NOTES[index]), noteTime, 0.5, this.masterGain);
    }
};

/* ---------- Audio helpers ---------- */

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

/* ---------- Turning song text into timed events ---------- */

/**
 * Builds the full list of notes for a song, following its form
 * (verse, chorus, verse ...). Times are in beats from the song start.
 */
function buildSongEvents(song) {
    const events = [];
    let sectionStartBeat = 0;

    for (let index = 0; index < song.form.length; index++) {
        const section = song.sections[song.form[index]];
        const sectionBeats = addMelodyEvents(events, section.melody, sectionStartBeat, 'lead');

        // Optional second line played on bells under the lead (e.g. a repeating figure)
        if (section.counter) {
            addMelodyEvents(events, section.counter, sectionStartBeat, 'counter');
        }

        if (section.drums) {
            addDrumEvents(events, song.beatsPerBar, sectionStartBeat, sectionBeats);
        }

        addBassEvents(events, section, song.beatsPerBar, sectionStartBeat, sectionBeats);
        sectionStartBeat += sectionBeats;
    }

    if (song.sleighBells) {
        addSleighBellEvents(events, song.beatsPerBar, sectionStartBeat);
    }

    events.sort(function (first, second) {
        return first.beat - second.beat;
    });

    return { events: events, totalBeats: sectionStartBeat };
}

/** Adds the notes of one melody line as events. Returns the line's length in beats. */
function addMelodyEvents(events, melodyText, startBeat, kind) {
    const notes = parseMelody(melodyText);
    let beat = startBeat;

    for (let index = 0; index < notes.length; index++) {
        const note = notes[index];
        if (note.frequency !== null) {
            events.push({ beat: beat, kind: kind, frequency: note.frequency, beats: note.beats });
        }
        beat += note.beats;
    }

    return beat - startBeat;
}

/**
 * A driving half-time beat that repeats every two bars:
 * kick at the start (and a push before the middle), snare in the middle, hi-hats on every half beat.
 */
function addDrumEvents(events, beatsPerBar, sectionStartBeat, sectionBeats) {
    const cycleBeats = beatsPerBar * 2;
    const kickBeats = [0, beatsPerBar - 0.5, cycleBeats - 1];
    const snareBeats = [beatsPerBar];

    for (let offset = 0; offset < sectionBeats; offset += 0.5) {
        const beatInCycle = offset % cycleBeats;
        const beat = sectionStartBeat + offset;

        if (kickBeats.indexOf(beatInCycle) !== -1) {
            events.push({ beat: beat, kind: 'kick', beats: 0.5 });
        }
        if (snareBeats.indexOf(beatInCycle) !== -1) {
            events.push({ beat: beat, kind: 'snare', beats: 0.5 });
        }

        const isOnBeat = offset % 1 === 0;
        events.push({ beat: beat, kind: 'hat', volume: isOnBeat ? 0.07 : 0.035, beats: 0.5 });
    }
}

/** Turns "E5:1 D5:0.5 | R:1" into [{ frequency, beats }, ...]. */
function parseMelody(melodyText) {
    const notes = [];
    const items = melodyText.split(/\s+/);

    for (let index = 0; index < items.length; index++) {
        const item = items[index];
        if (item === '' || item === '|') {
            continue;
        }

        const parts = item.split(':');
        const noteName = parts[0];
        notes.push({
            frequency: noteName === 'R' ? null : noteToFrequency(noteName),
            beats: parseFloat(parts[1])
        });
    }
    return notes;
}

/** Bass line from the chords: root on the first beat, and the fifth halfway through a 4/4 bar. */
function addBassEvents(events, section, beatsPerBar, sectionStartBeat, sectionBeats) {
    const chords = section.chords.split(/[\s|]+/).filter(function (chord) {
        return chord !== '';
    });
    const sectionEndBeat = sectionStartBeat + sectionBeats;
    let barStartBeat = sectionStartBeat;

    for (let index = 0; index < chords.length; index++) {
        const isPickupBar = index === 0 && section.pickup > 0;
        const barBeats = isPickupBar ? section.pickup : beatsPerBar;
        const barEndBeat = Math.min(barStartBeat + barBeats, sectionEndBeat);
        const chord = chords[index];

        if (chord !== 'R' && barStartBeat < sectionEndBeat) {
            const rootMidi = chordRootMidi(chord);
            const playedBeats = barEndBeat - barStartBeat;

            if (playedBeats === 4) {
                const fifthMidi = rootMidi + 7 > 52 ? rootMidi - 5 : rootMidi + 7;
                events.push({ beat: barStartBeat, kind: 'bass', frequency: midiToFrequency(rootMidi), beats: 2 });
                events.push({ beat: barStartBeat + 2, kind: 'bass', frequency: midiToFrequency(fifthMidi), beats: 2 });
            } else {
                events.push({ beat: barStartBeat, kind: 'bass', frequency: midiToFrequency(rootMidi), beats: playedBeats });
            }
        }

        barStartBeat += barBeats;
    }
}

function addSleighBellEvents(events, beatsPerBar, totalBeats) {
    for (let beat = 0; beat < totalBeats; beat += 0.5) {
        const isOffBeat = beat % 1 !== 0;
        const isBarStart = beat % beatsPerBar === 0;
        let volume = 0.06;

        if (isOffBeat) {
            volume = 0.03;
        } else if (isBarStart) {
            volume = 0.09;
        }

        events.push({ beat: beat, kind: 'sleigh', volume: volume, beats: 0.5 });
    }
}

/* ---------- Note maths ---------- */

const NOTE_OFFSETS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const A4_FREQUENCY = 440;
const A4_MIDI_NUMBER = 69;
const BASS_LOWEST_MIDI = 40;   // E2: keeps every bass note between E2 and D#3

function midiToFrequency(midiNumber) {
    return A4_FREQUENCY * Math.pow(2, (midiNumber - A4_MIDI_NUMBER) / 12);
}

function accidentalOffset(symbol) {
    if (symbol === '#') {
        return 1;
    }
    if (symbol === 'b') {
        return -1;
    }
    return 0;
}

/** Turns a note name like "F#5" into its frequency in Hz. */
function noteToFrequency(noteName) {
    const letter = noteName.charAt(0);
    const accidental = accidentalOffset(noteName.charAt(1));
    const octaveText = accidental === 0 ? noteName.slice(1) : noteName.slice(2);
    const octave = parseInt(octaveText, 10);
    const midiNumber = (octave + 1) * 12 + NOTE_OFFSETS[letter] + accidental;

    return midiToFrequency(midiNumber);
}

/** Root of a chord like "C", "F#" or "Bb" as a low bass MIDI note. */
function chordRootMidi(chord) {
    const letter = chord.charAt(0);
    let midiNumber = 36 + NOTE_OFFSETS[letter] + accidentalOffset(chord.charAt(1));

    if (midiNumber < BASS_LOWEST_MIDI) {
        midiNumber += 12;
    }
    return midiNumber;
}
