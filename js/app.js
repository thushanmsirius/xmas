/* ==========================================================
   Kiosk app: wires the scene, snow and music together.
   ========================================================== */

const STAR_COUNT = 90;
const CURSOR_HIDE_DELAY_MS = 3000;
const AUTOPLAY_CHECK_DELAY_MS = 600;
const MUTE_STORAGE_KEY = 'snowmanKioskMuted';
const PLAY_MODE_STORAGE_KEY = 'snowmanKioskPlayMode';
const PLAYLIST_AUTO_CLOSE_MS = 12000;
const NOW_PLAYING_SHOW_MS = 5000;

const PLAY_MODE_LABELS = {
    all: '🔁 Play all',      // repeat arrows
    one: '🔂 Repeat song'    // repeat-one arrows
};

const SOUND_ON_ICON = '🔊';   // speaker with sound waves
const SOUND_OFF_ICON = '🔇';  // muted speaker

const music = new ChristmasMusic();
let wakeLock = null;
let santaFlyover = null;

document.addEventListener('DOMContentLoaded', function () {
    createStars(document.getElementById('stars'));
    startSnow(document.getElementById('snowBack'), document.getElementById('snowFront'));
    setupSanta();

    setupPlaylist();
    setupSound();
    setupKioskBehaviour();
});

/* ---------- Scene ---------- */

function createStars(container) {
    for (let index = 0; index < STAR_COUNT; index++) {
        const star = document.createElement('span');
        const size = 1 + Math.random() * 2.2;

        star.className = 'star';
        star.style.left = (Math.random() * 100) + '%';
        star.style.top = (Math.random() * 100) + '%';
        star.style.width = size + 'px';
        star.style.height = size + 'px';
        star.style.animationDelay = (Math.random() * 3) + 's';
        star.style.animationDuration = (2 + Math.random() * 3) + 's';

        container.appendChild(star);
    }
}

function setupSanta() {
    santaFlyover = new SantaFlyover(document.getElementById('santa'), document.getElementById('santaTrail'));

    santaFlyover.onFlightStart = function () {
        music.playSantaFlyby();
    };
    santaFlyover.start();
}

/* ---------- Sound ---------- */

function setupSound() {
    const toggleButton = document.getElementById('soundToggle');
    const overlay = document.getElementById('startOverlay');

    const savedMuted = localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    music.setMuted(savedMuted);
    updateSoundIcon(savedMuted);

    toggleButton.addEventListener('click', function (event) {
        event.stopPropagation();
        toggleMute();
    });

    // Kiosk browsers started with an autoplay flag will play right away.
    // Normal browsers block audio until the first tap, so we ask for one.
    music.start();
    setTimeout(function () {
        if (!music.isRunning()) {
            overlay.hidden = false;
        }
    }, AUTOPLAY_CHECK_DELAY_MS);

    overlay.addEventListener('click', function () {
        overlay.hidden = true;
        music.start();
        enterFullscreen();
    });

    // Any touch also unlocks audio, in case the overlay was not shown yet
    document.addEventListener('pointerdown', function () {
        if (!music.isRunning()) {
            music.start();
        }
    });
}

function toggleMute() {
    const muted = !music.muted;

    music.setMuted(muted);
    localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
    updateSoundIcon(muted);

    if (!muted) {
        music.start();
    }
}

function updateSoundIcon(muted) {
    document.getElementById('soundIcon').textContent = muted ? SOUND_OFF_ICON : SOUND_ON_ICON;
}

/* ---------- Song list ---------- */

let playlistCloseTimer = null;
let nowPlayingTimer = null;

function setupPlaylist() {
    const playlist = document.getElementById('playlist');
    const toggleButton = document.getElementById('playlistToggle');
    const modeButton = document.getElementById('playModeToggle');

    buildSongList(document.getElementById('playlistSongs'));

    const savedPlayMode = localStorage.getItem(PLAY_MODE_STORAGE_KEY) || 'all';
    music.setPlayMode(savedPlayMode);
    updatePlayModeLabel();

    music.onSongChange = function (index) {
        highlightPlayingSong(index);
        showNowPlaying(music.getSongTitles()[index]);
    };

    toggleButton.addEventListener('click', function (event) {
        event.stopPropagation();
        if (playlist.hidden) {
            openPlaylist();
        } else {
            closePlaylist();
        }
    });

    modeButton.addEventListener('click', function (event) {
        event.stopPropagation();
        const nextMode = music.playMode === 'all' ? 'one' : 'all';
        music.setPlayMode(nextMode);
        localStorage.setItem(PLAY_MODE_STORAGE_KEY, nextMode);
        updatePlayModeLabel();
        restartPlaylistCloseTimer();
    });

    // Taps inside the list should not close it
    playlist.addEventListener('pointerdown', function (event) {
        event.stopPropagation();
        restartPlaylistCloseTimer();
    });

    // The buttons handle their own taps (otherwise the music button would close and reopen the list)
    document.querySelector('.controls').addEventListener('pointerdown', function (event) {
        event.stopPropagation();
    });

    // A tap anywhere else closes it
    document.addEventListener('pointerdown', function () {
        if (!playlist.hidden) {
            closePlaylist();
        }
    });
}

function buildSongList(listElement) {
    const titles = music.getSongTitles();

    for (let index = 0; index < titles.length; index++) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        const marker = document.createElement('span');
        const title = document.createElement('span');

        button.type = 'button';
        button.className = 'playlist-song';
        button.dataset.songIndex = String(index);

        marker.className = 'playlist-song-marker';
        marker.textContent = String(index + 1);

        title.textContent = titles[index];

        button.appendChild(marker);
        button.appendChild(title);
        button.addEventListener('click', onSongPicked);

        item.appendChild(button);
        listElement.appendChild(item);
    }
}

function onSongPicked(event) {
    event.stopPropagation();
    const index = parseInt(event.currentTarget.dataset.songIndex, 10);

    // Picking a song means the visitor wants to hear it
    if (music.muted) {
        toggleMute();
    }

    document.getElementById('startOverlay').hidden = true;
    music.playSong(index);
    music.start();
    closePlaylist();
}

function highlightPlayingSong(playingIndex) {
    const buttons = document.querySelectorAll('.playlist-song');

    buttons.forEach(function (button) {
        const index = parseInt(button.dataset.songIndex, 10);
        const isPlaying = index === playingIndex;
        const marker = button.querySelector('.playlist-song-marker');

        button.classList.toggle('is-playing', isPlaying);
        marker.textContent = isPlaying ? '♪' : String(index + 1);
    });
}

function updatePlayModeLabel() {
    document.getElementById('playModeToggle').textContent = PLAY_MODE_LABELS[music.playMode];
}

function openPlaylist() {
    document.getElementById('playlist').hidden = false;
    document.getElementById('playlistToggle').classList.add('is-active');
    restartPlaylistCloseTimer();
}

function closePlaylist() {
    document.getElementById('playlist').hidden = true;
    document.getElementById('playlistToggle').classList.remove('is-active');
    clearTimeout(playlistCloseTimer);
}

// Kiosk: never leave the list open if the visitor walks away
function restartPlaylistCloseTimer() {
    clearTimeout(playlistCloseTimer);
    playlistCloseTimer = setTimeout(closePlaylist, PLAYLIST_AUTO_CLOSE_MS);
}

function showNowPlaying(title) {
    const label = document.getElementById('nowPlaying');

    label.textContent = '♫  ' + title;
    label.classList.add('is-visible');

    clearTimeout(nowPlayingTimer);
    nowPlayingTimer = setTimeout(function () {
        label.classList.remove('is-visible');
    }, NOW_PLAYING_SHOW_MS);
}

/* ---------- Kiosk behaviour ---------- */

function setupKioskBehaviour() {
    // No right-click menu or long-press menu on the display
    document.addEventListener('contextmenu', function (event) {
        event.preventDefault();
    });

    // Keyboard shortcuts for whoever sets the kiosk up: M = mute, F = fullscreen, N = next song, S = send Santa now
    document.addEventListener('keydown', function (event) {
        const key = event.key.toLowerCase();

        if (key === 'm') {
            toggleMute();
        } else if (key === 'f') {
            toggleFullscreen();
        } else if (key === 'n') {
            music.playNextSong();
            music.start();
        } else if (key === 's') {
            santaFlyover.flyNow();
        }
    });

    // Double tap / double click toggles fullscreen
    document.getElementById('stage').addEventListener('dblclick', toggleFullscreen);

    setupCursorHiding();
    requestWakeLock();

    // The wake lock is released when the page is hidden, so take it again when visible
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') {
            requestWakeLock();
        }
    });
}

function setupCursorHiding() {
    let hideTimer = null;

    function showCursorForAWhile() {
        document.body.classList.remove('hide-cursor');
        clearTimeout(hideTimer);
        hideTimer = setTimeout(function () {
            document.body.classList.add('hide-cursor');
        }, CURSOR_HIDE_DELAY_MS);
    }

    document.addEventListener('mousemove', showCursorForAWhile);
    showCursorForAWhile();
}

/** Keeps the screen from going to sleep (supported in Chromium-based browsers). */
function requestWakeLock() {
    if (!('wakeLock' in navigator)) {
        return;
    }

    navigator.wakeLock.request('screen').then(function (lock) {
        wakeLock = lock;
    }).catch(function () {
        // Not allowed right now (e.g. page hidden); we try again on the next visibility change
        wakeLock = null;
    });
}

function enterFullscreen() {
    const element = document.documentElement;

    if (document.fullscreenElement || !element.requestFullscreen) {
        return;
    }
    element.requestFullscreen().catch(function () {
        // Fullscreen can be refused (e.g. already in browser kiosk mode); that is fine
    });
}

function toggleFullscreen() {
    if (document.fullscreenElement) {
        document.exitFullscreen();
        return;
    }
    enterFullscreen();
}
