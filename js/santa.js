/* ==========================================================
   Santa's sleigh flyover.
   At random times Santa and his reindeer fly across the sky
   on a gentle climbing arc, leaving a sparkling magic-dust trail.
   Uses randomBetween() and fitCanvasToScreen() from snow.js.
   ========================================================== */

const SANTA_FIRST_FLIGHT_MIN_MS = 6000;
const SANTA_FIRST_FLIGHT_MAX_MS = 15000;
const SANTA_NEXT_FLIGHT_MIN_MS = 25000;
const SANTA_NEXT_FLIGHT_MAX_MS = 60000;
const SANTA_FLIGHT_MIN_SECONDS = 11;
const SANTA_FLIGHT_MAX_SECONDS = 16;
const SANTA_HIGHEST_SKY_POSITION = 0.10;   // share of the screen height from the top
const SANTA_LOWEST_SKY_POSITION = 0.30;
const SANTA_CLIMB_PIXELS = 60;              // how much higher Santa is at the end of the flight
const SANTA_TILT_DEGREES = 4;

const TRAIL_PARTICLES_PER_SECOND = 110;
const TRAIL_COLORS = ['255, 223, 120', '255, 255, 255', '255, 190, 90', '180, 225, 255'];

function SantaFlyover(santaElement, trailCanvas) {
    this.santa = santaElement;
    this.canvas = trailCanvas;
    this.context = trailCanvas.getContext('2d');
    this.particles = [];
    this.isFlying = false;
    this.goingRight = true;
    this.particlesToEmit = 0;
    this.lastFrameTime = 0;
    this.isTrailLoopRunning = false;
    this.nextFlightTimer = null;
    this.width = 0;
    this.height = 0;

    // Called when a flight starts (used to play the sleigh-bell sound)
    this.onFlightStart = null;

    this.santa.innerHTML = buildSantaSvg();
    this.resize();

    const flyover = this;
    window.addEventListener('resize', function () {
        flyover.resize();
    });
}

SantaFlyover.prototype.resize = function () {
    const size = fitCanvasToScreen(this.canvas, this.context);
    this.width = size.width;
    this.height = size.height;
};

/** Starts the random schedule of flights. */
SantaFlyover.prototype.start = function () {
    this.scheduleNextFlight(randomBetween(SANTA_FIRST_FLIGHT_MIN_MS, SANTA_FIRST_FLIGHT_MAX_MS));
};

SantaFlyover.prototype.scheduleNextFlight = function (delayMs) {
    const flyover = this;

    clearTimeout(this.nextFlightTimer);
    this.nextFlightTimer = setTimeout(function () {
        flyover.flyNow();
    }, delayMs);
};

/** Sends Santa across the sky right away (ignored if he is already flying). */
SantaFlyover.prototype.flyNow = function () {
    if (this.isFlying) {
        return;
    }

    // Browsers pause timers in hidden tabs; skip this flight and try later
    if (document.hidden) {
        this.scheduleNextFlight(SANTA_NEXT_FLIGHT_MIN_MS);
        return;
    }

    clearTimeout(this.nextFlightTimer);
    this.isFlying = true;
    this.goingRight = Math.random() < 0.5;

    const santaWidth = this.santa.offsetWidth;
    const startX = this.goingRight ? -santaWidth - 20 : this.width + 20;
    const endX = this.goingRight ? this.width + 20 : -santaWidth - 20;
    const middleX = (startX + endX) / 2;
    const skyY = this.height * randomBetween(SANTA_HIGHEST_SKY_POSITION, SANTA_LOWEST_SKY_POSITION);

    // The drawing faces right; flip it when flying left. Tilt the nose up while climbing.
    const tilt = this.goingRight ? -SANTA_TILT_DEGREES : SANTA_TILT_DEGREES;
    const flip = this.goingRight ? '' : ' scaleX(-1)';

    const keyframes = [
        { transform: 'translate(' + startX + 'px, ' + (skyY + SANTA_CLIMB_PIXELS / 2) + 'px) rotate(' + tilt + 'deg)' + flip },
        { transform: 'translate(' + middleX + 'px, ' + (skyY - 10) + 'px) rotate(0deg)' + flip },
        { transform: 'translate(' + endX + 'px, ' + (skyY - SANTA_CLIMB_PIXELS / 2) + 'px) rotate(' + tilt + 'deg)' + flip }
    ];
    const durationMs = randomBetween(SANTA_FLIGHT_MIN_SECONDS, SANTA_FLIGHT_MAX_SECONDS) * 1000;

    this.santa.classList.add('is-flying');
    const flight = this.santa.animate(keyframes, { duration: durationMs, easing: 'ease-in-out', fill: 'forwards' });

    const flyover = this;
    flight.onfinish = function () {
        flyover.santa.classList.remove('is-flying');
        flyover.isFlying = false;
        flyover.scheduleNextFlight(randomBetween(SANTA_NEXT_FLIGHT_MIN_MS, SANTA_NEXT_FLIGHT_MAX_MS));
    };

    this.startTrailLoop();

    if (this.onFlightStart) {
        this.onFlightStart();
    }
};

/* ---------- Magic-dust trail ---------- */

SantaFlyover.prototype.startTrailLoop = function () {
    if (this.isTrailLoopRunning) {
        return;
    }

    const flyover = this;
    this.isTrailLoopRunning = true;
    this.lastFrameTime = performance.now();

    function animate(now) {
        const secondsPassed = Math.min((now - flyover.lastFrameTime) / 1000, 0.1);
        flyover.lastFrameTime = now;

        if (flyover.isFlying) {
            flyover.emitParticles(secondsPassed);
        }
        flyover.drawParticles(secondsPassed);

        // Keep going until Santa has gone and the last sparkle has faded
        if (flyover.isFlying || flyover.particles.length > 0) {
            requestAnimationFrame(animate);
            return;
        }

        flyover.context.clearRect(0, 0, flyover.width, flyover.height);
        flyover.isTrailLoopRunning = false;
    }

    requestAnimationFrame(animate);
};

/** Adds new sparkles just behind the sleigh. */
SantaFlyover.prototype.emitParticles = function (secondsPassed) {
    const box = this.santa.getBoundingClientRect();
    const backOfSleighX = this.goingRight ? box.left + box.width * 0.06 : box.right - box.width * 0.06;
    const runnerY = box.top + box.height * 0.82;
    const backwards = this.goingRight ? -1 : 1;

    this.particlesToEmit += TRAIL_PARTICLES_PER_SECOND * secondsPassed;

    while (this.particlesToEmit >= 1) {
        this.particlesToEmit -= 1;

        const lifeSeconds = randomBetween(1.0, 2.2);
        this.particles.push({
            x: backOfSleighX + randomBetween(-6, 6),
            y: runnerY + randomBetween(-box.height * 0.15, box.height * 0.1),
            speedX: backwards * randomBetween(10, 45),
            speedY: randomBetween(-15, 20),
            radius: randomBetween(1, 3.2),
            color: TRAIL_COLORS[Math.floor(Math.random() * TRAIL_COLORS.length)],
            isStar: Math.random() < 0.25,
            twinkleSpeed: randomBetween(8, 16),
            age: 0,
            lifeSeconds: lifeSeconds
        });
    }
};

SantaFlyover.prototype.drawParticles = function (secondsPassed) {
    const context = this.context;
    const gravity = 18;
    const aliveParticles = [];

    context.clearRect(0, 0, this.width, this.height);
    // "lighter" adds the colors together, which gives the glowing look
    context.globalCompositeOperation = 'lighter';

    for (let index = 0; index < this.particles.length; index++) {
        const particle = this.particles[index];

        particle.age += secondsPassed;
        if (particle.age >= particle.lifeSeconds) {
            continue;
        }

        particle.speedY += gravity * secondsPassed;
        particle.x += particle.speedX * secondsPassed;
        particle.y += particle.speedY * secondsPassed;

        const fade = 1 - particle.age / particle.lifeSeconds;
        const twinkle = 0.6 + 0.4 * Math.sin(particle.age * particle.twinkleSpeed);
        const alpha = fade * twinkle;

        drawSparkle(context, particle, alpha);
        aliveParticles.push(particle);
    }

    context.globalCompositeOperation = 'source-over';
    this.particles = aliveParticles;
};

function drawSparkle(context, particle, alpha) {
    // Soft glow
    context.fillStyle = 'rgba(' + particle.color + ', ' + (alpha * 0.18) + ')';
    context.beginPath();
    context.arc(particle.x, particle.y, particle.radius * 3.5, 0, Math.PI * 2);
    context.fill();

    // Bright centre
    context.fillStyle = 'rgba(' + particle.color + ', ' + alpha + ')';
    context.beginPath();
    context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    context.fill();

    if (!particle.isStar) {
        return;
    }

    // A few sparkles get a little four-point star shine
    const rayLength = particle.radius * 4.5;
    context.strokeStyle = 'rgba(' + particle.color + ', ' + (alpha * 0.8) + ')';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(particle.x - rayLength, particle.y);
    context.lineTo(particle.x + rayLength, particle.y);
    context.moveTo(particle.x, particle.y - rayLength);
    context.lineTo(particle.x, particle.y + rayLength);
    context.stroke();
}

/* ---------- Drawing of Santa, sleigh and reindeer (faces right) ---------- */

function buildSantaSvg() {
    return '' +
        '<div class="santa-bob">' +
        '<svg class="santa-svg" viewBox="0 -24 470 150" overflow="visible">' +
            // Runner and struts
            '<path d="M6 106 Q4 118 20 118 L132 118 Q150 118 154 100" stroke="#ffd54a" stroke-width="4" fill="none" stroke-linecap="round"/>' +
            '<path d="M40 102 L40 118 M114 102 L114 118" stroke="#ffd54a" stroke-width="3"/>' +

            // Sack of presents
            '<path d="M16 74 Q10 40 34 36 Q58 34 56 74 Z" fill="#7a4a24"/>' +
            '<rect x="24" y="24" width="14" height="14" fill="#2f8a4f" transform="rotate(-12 31 31)"/>' +
            '<path d="M31 24 L31 38 M24 31 L38 31" stroke="#ffd54a" stroke-width="2" transform="rotate(-12 31 31)"/>' +
            '<rect x="40" y="28" width="12" height="12" fill="#3c7bd9" transform="rotate(10 46 34)"/>' +
            '<path d="M46 28 L46 40" stroke="#ff8fa0" stroke-width="2" transform="rotate(10 46 34)"/>' +

            // Santa
            '<ellipse cx="92" cy="66" rx="22" ry="20" fill="#d62f3a"/>' +
            '<rect x="71" y="69" width="42" height="6" fill="#1f1f26"/>' +
            '<rect x="88" y="68" width="8" height="8" fill="none" stroke="#ffd54a" stroke-width="2"/>' +
            '<g class="santa-arm">' +
                '<path d="M102 58 L120 42" stroke="#d62f3a" stroke-width="8" stroke-linecap="round"/>' +
                '<circle cx="121" cy="40" r="5.5" fill="#2b2b33"/>' +
            '</g>' +
            '<circle cx="98" cy="38" r="11" fill="#f6cfae"/>' +
            '<path d="M86 40 Q86 64 99 62 Q112 60 110 40 Q98 48 86 40 Z" fill="#ffffff"/>' +
            '<circle cx="103" cy="36" r="1.4" fill="#2b2b33"/>' +
            '<circle cx="108" cy="40" r="2.2" fill="#e9998a"/>' +
            '<path d="M87 32 L111 30 L78 12 Z" fill="#d62f3a"/>' +
            '<rect x="85" y="28" width="28" height="7" rx="3.5" fill="#ffffff"/>' +
            '<circle cx="77" cy="12" r="5" fill="#ffffff"/>' +

            // Sleigh body (in front of Santa's legs)
            '<path d="M12 104 Q2 62 28 66 L70 76 L142 76 Q160 76 152 94 Q146 104 130 104 Z" fill="#c4202d" stroke="#ffd54a" stroke-width="2.5"/>' +
            '<path d="M30 92 Q50 82 72 94 T112 92" stroke="#ffd54a" stroke-width="2" fill="none"/>' +

            // Harness line and reins
            '<path d="M150 96 Q162 80 180 72 L392 72" stroke="#c4202d" stroke-width="2.5" fill="none"/>' +
            '<path d="M120 44 Q260 100 402 52" stroke="#ffd54a" stroke-width="1.5" fill="none"/>' +

            // Three reindeer, each with a slightly different gallop timing
            buildReindeerSvg(170, 42, 0) +
            buildReindeerSvg(254, 42, -0.15) +
            buildReindeerSvg(338, 42, -0.3) +
        '</svg>' +
        '</div>';
}

function buildReindeerSvg(x, y, animationDelaySeconds) {
    const delay = 'style="animation-delay:' + animationDelaySeconds + 's"';

    return '' +
        '<g transform="translate(' + x + ' ' + y + ')">' +
        '<g class="reindeer" ' + delay + '>' +
            '<ellipse cx="5" cy="24" rx="5" ry="4" fill="#f4f8ff"/>' +
            '<g class="reindeer-legs-back" ' + delay + '>' +
                '<path d="M14 34 L8 52 M21 36 L17 54" stroke="#6b4423" stroke-width="4" stroke-linecap="round"/>' +
            '</g>' +
            '<g class="reindeer-legs-front" ' + delay + '>' +
                '<path d="M44 34 L52 50 M39 36 L45 54" stroke="#6b4423" stroke-width="4" stroke-linecap="round"/>' +
            '</g>' +
            '<ellipse cx="28" cy="28" rx="24" ry="11" fill="#8b5a2b"/>' +
            '<ellipse cx="28" cy="33" rx="15" ry="5" fill="#c8a27a"/>' +
            '<path d="M44 26 L54 6 L62 10 L52 32 Z" fill="#8b5a2b"/>' +
            '<path d="M58 2 L52 -12 M55 -5 L48 -9 M62 1 L66 -13 M64 -6 L71 -8" stroke="#e2c08d" stroke-width="2.5" stroke-linecap="round"/>' +
            '<ellipse cx="55" cy="3" rx="4.5" ry="2" fill="#6b4423" transform="rotate(-30 55 3)"/>' +
            '<ellipse cx="62" cy="8" rx="10" ry="6.5" fill="#8b5a2b"/>' +
            '<ellipse cx="70" cy="10" rx="4" ry="3.5" fill="#6b4423"/>' +
            '<circle cx="73" cy="9" r="2" fill="#2b2b33"/>' +
            '<circle cx="63" cy="6" r="1.3" fill="#1f1f26"/>' +
            '<rect x="40" y="18" width="5" height="21" fill="#c4202d"/>' +
            '<circle cx="42.5" cy="40" r="2.8" fill="#ffd54a"/>' +
        '</g>' +
        '</g>';
}
