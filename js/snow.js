/* ==========================================================
   Snowfall on a canvas.
   One SnowLayer per canvas, so we can have soft snow behind
   the snowman and bigger flakes in front of him.
   ========================================================== */

const MAX_PIXEL_RATIO = 2;          // higher ratios cost a lot of fill-rate on kiosk hardware
const PIXELS_PER_FLAKE = 9000;      // screen area per flake (smaller = denser snow)

function SnowLayer(canvas, options) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.minRadius = options.minRadius;
    this.maxRadius = options.maxRadius;
    this.minSpeed = options.minSpeed;
    this.maxSpeed = options.maxSpeed;
    this.density = options.density;
    this.opacity = options.opacity;
    this.flakes = [];
    this.width = 0;
    this.height = 0;

    this.resize();
}

SnowLayer.prototype.resize = function () {
    const size = fitCanvasToScreen(this.canvas, this.context);

    this.width = size.width;
    this.height = size.height;

    const wantedCount = Math.round((this.width * this.height / PIXELS_PER_FLAKE) * this.density);
    this.adjustFlakeCount(wantedCount);
};

SnowLayer.prototype.adjustFlakeCount = function (wantedCount) {
    while (this.flakes.length < wantedCount) {
        this.flakes.push(this.createFlake(true));
    }

    if (this.flakes.length > wantedCount) {
        this.flakes.length = wantedCount;
    }
};

SnowLayer.prototype.createFlake = function (anywhereOnScreen) {
    const radius = randomBetween(this.minRadius, this.maxRadius);
    // Bigger flakes fall faster, which gives a simple depth effect
    const sizeFactor = (radius - this.minRadius) / Math.max(this.maxRadius - this.minRadius, 0.01);

    return {
        x: Math.random() * this.width,
        y: anywhereOnScreen ? Math.random() * this.height : -radius * 2,
        radius: radius,
        speed: this.minSpeed + (this.maxSpeed - this.minSpeed) * sizeFactor,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: randomBetween(0.6, 1.6),
        swayAmount: randomBetween(0.3, 1.2),
        alpha: randomBetween(0.55, 1) * this.opacity
    };
};

/**
 * Moves and draws every flake.
 * secondsPassed keeps the speed the same on 30Hz and 60Hz screens.
 * wind is a shared horizontal push in pixels per second.
 */
SnowLayer.prototype.update = function (secondsPassed, wind) {
    const context = this.context;
    context.clearRect(0, 0, this.width, this.height);
    context.fillStyle = '#ffffff';

    for (let index = 0; index < this.flakes.length; index++) {
        const flake = this.flakes[index];

        flake.swayPhase += flake.swaySpeed * secondsPassed;
        flake.y += flake.speed * secondsPassed;
        flake.x += (wind * (flake.radius / this.maxRadius) + Math.sin(flake.swayPhase) * flake.swayAmount * 20) * secondsPassed;

        // Recycle flakes that leave the screen
        if (flake.y - flake.radius > this.height) {
            this.flakes[index] = this.createFlake(false);
            continue;
        }

        if (flake.x > this.width + flake.radius) {
            flake.x = -flake.radius;
        } else if (flake.x < -flake.radius) {
            flake.x = this.width + flake.radius;
        }

        context.globalAlpha = flake.alpha;
        context.beginPath();
        context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        context.fill();
    }

    context.globalAlpha = 1;
};

function randomBetween(min, max) {
    return min + Math.random() * (max - min);
}

/**
 * Sizes a full-screen canvas for sharp drawing on high-DPI screens.
 * Drawing code can then use normal CSS pixels. Shared by the snow and Santa's trail.
 */
function fitCanvasToScreen(canvas, context) {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    return { width: width, height: height };
}

/**
 * Starts the snow on the given canvases and keeps it running.
 * Returns nothing; everything is driven by requestAnimationFrame.
 */
function startSnow(backCanvas, frontCanvas) {
    const layers = [
        new SnowLayer(backCanvas,  { minRadius: 0.8, maxRadius: 2.4, minSpeed: 25, maxSpeed: 60,  density: 1.0, opacity: 0.7 }),
        new SnowLayer(frontCanvas, { minRadius: 2.2, maxRadius: 5.0, minSpeed: 60, maxSpeed: 120, density: 0.25, opacity: 0.95 })
    ];

    let lastTime = performance.now();
    let elapsed = 0;

    function animate(now) {
        // Clamp the step so flakes do not jump after the tab was hidden
        const secondsPassed = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;
        elapsed += secondsPassed;

        // Slow gusts of wind that change direction over time
        const wind = Math.sin(elapsed * 0.15) * 35 + Math.sin(elapsed * 0.53) * 12;

        for (let index = 0; index < layers.length; index++) {
            layers[index].update(secondsPassed, wind);
        }

        requestAnimationFrame(animate);
    }

    let resizeTimer = null;
    window.addEventListener('resize', function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
            layers.forEach(function (layer) { layer.resize(); });
        }, 150);
    });

    requestAnimationFrame(animate);
}
