const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreElem = document.getElementById("score");
const levelElem = document.getElementById("level");
const highScoreElem = document.getElementById("high-score");

const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayDesc = document.getElementById("overlayDesc");
const mainBtn = document.getElementById("mainBtn");

const gridSize = 20;
const tileCount = canvas.width / gridSize;

let snake = [];
let food = { x: 5, y: 5 };
let bonusFood = null;
let bonusTimer = 0;
let particles = [];

let dx = 1, dy = 0;
let nextDx = 1, nextDy = 0;

let score = 0;
let level = 1;
let speed = 110;
let highScore = localStorage.getItem("cyberSnakeHighScore") || 0;

let gameInterval = null;
let isPlaying = false;
let isPaused = false;

highScoreElem.textContent = highScore;

// --- WEB AUDIO API (Синтези Овоз) ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(freq, type = 'sine', duration = 0.1) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

// --- ИДОРАКУНИИ БОЗӢ ---
document.addEventListener("keydown", handleKeydown);

function handleKeydown(e) {
    const key = e.key.toLowerCase();

    if ((key === " " || key === "p") && isPlaying) {
        togglePause();
        return;
    }

    if (!isPlaying || isPaused) return;

    if ((key === "arrowleft" || key === "a") && dx === 0) { nextDx = -1; nextDy = 0; }
    if ((key === "arrowup" || key === "w") && dy === 0) { nextDx = 0; nextDy = -1; }
    if ((key === "arrowright" || key === "d") && dx === 0) { nextDx = 1; nextDy = 0; }
    if ((key === "arrowdown" || key === "s") && dy === 0) { nextDx = 0; nextDy = 1; }
}

function togglePlay() {
    if (!isPlaying) {
        resetGame();
        isPlaying = true;
        overlay.classList.remove("active");
        runGameLoop();
    }
}

function togglePause() {
    isPaused = !isPaused;
    if (isPaused) {
        overlayTitle.textContent = "ТАВАҚҚУФ ⏸️";
        overlayDesc.textContent = "Барои идома додани бозӣ Space-ро зер кунед";
        mainBtn.style.display = "none";
        overlay.classList.add("active");
    } else {
        overlay.classList.remove("active");
        mainBtn.style.display = "block";
    }
}

function resetGame() {
    snake = [
        { x: 10, y: 10 },
        { x: 9, y: 10 },
        { x: 8, y: 10 }
    ];
    dx = 1; dy = 0;
    nextDx = 1; nextDy = 0;
    score = 0;
    level = 1;
    speed = 110;
    particles = [];
    bonusFood = null;
    
    scoreElem.textContent = score;
    levelElem.textContent = level;
    
    generateFood();
}

function runGameLoop() {
    if (gameInterval) clearTimeout(gameInterval);

    function loop() {
        if (isPlaying && !isPaused) {
            update();
            draw();
        }
        if (isPlaying) {
            gameInterval = setTimeout(loop, speed);
        }
    }
    loop();
}

// --- МАНТИҚИ АСОСӢ ---
function update() {
    dx = nextDx;
    dy = nextDy;

    const head = { x: snake[0].x + dx, y: snake[0].y + dy };

    // Санҷиши бархӯрд бо девор
    if (head.x < 0 || head.x >= tileCount || head.y < 0 || head.y >= tileCount || checkSelfCollision(head)) {
        gameOver();
        return;
    }

    snake.unshift(head);

    // Хӯрдани ғизои оддӣ
    if (head.x === food.x && head.y === food.y) {
        score += 10;
        playSound(600, 'triangle', 0.1);
        createParticles(food.x * gridSize + 10, food.y * gridSize + 10, "#ff007f");
        checkLevelUp();
        generateFood();
        
        // Шонси пайдо шудани ғизои бонуси тиллоӣ (20%)
        if (!bonusFood && Math.random() < 0.25) {
            generateBonusFood();
        }
    } else {
        snake.pop();
    }

    // Хӯрдани ғизои бонусӣ
    if (bonusFood && head.x === bonusFood.x && head.y === bonusFood.y) {
        score += 30;
        playSound(900, 'sine', 0.2);
        createParticles(bonusFood.x * gridSize + 10, bonusFood.y * gridSize + 10, "#ffd700");
        bonusFood = null;
        checkLevelUp();
    }

    // Идоракунии таимери бонуси тиллоӣ
    if (bonusFood) {
        bonusTimer--;
        if (bonusTimer <= 0) bonusFood = null;
    }

    // Апдети заррачаҳо
    particles.forEach((p, index) => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.04;
        if (p.alpha <= 0) particles.splice(index, 1);
    });

    scoreElem.textContent = score;
}

function checkSelfCollision(head) {
    return snake.some((segment, index) => index !== 0 && segment.x === head.x && segment.y === head.y);
}

function checkLevelUp() {
    const newLevel = Math.floor(score / 50) + 1;
    if (newLevel > level) {
        level = newLevel;
        speed = Math.max(50, 110 - (level - 1) * 8);
        levelElem.textContent = level;
        playSound(800, 'square', 0.25);
    }

    if (score > highScore) {
        highScore = score;
        highScoreElem.textContent = highScore;
        localStorage.setItem("cyberSnakeHighScore", highScore);
    }
}

// --- ЧЕК ВА ГЕНЕРАТСИЯИ ҒИЗО ---
function generateFood() {
    food = {
        x: Math.floor(Math.random() * tileCount),
        y: Math.floor(Math.random() * tileCount)
    };
    if (snake.some(s => s.x === food.x && s.y === food.y)) generateFood();
}

function generateBonusFood() {
    bonusFood = {
        x: Math.floor(Math.random() * tileCount),
        y: Math.floor(Math.random() * tileCount)
    };
    bonusTimer = 40; // Вақти мавҷудият
}

// --- ЭФФЕКТИ ЗАРРАЧАҲО (PARTICLES) ---
function createParticles(x, y, color) {
    for (let i = 0; i < 12; i++) {
        particles.push({
            x: x, y: y,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.5) * 6,
            alpha: 1,
            color: color
        });
    }
}

// --- РАССОМӢ (DRAWING) ---
function draw() {
    // Тозакунии Canvas
    ctx.fillStyle = "#020617";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Расм кардани шабака (Grid Background)
    ctx.strokeStyle = "rgba(0, 243, 255, 0.05)";
    for (let i = 0; i < canvas.width; i += gridSize) {
        ctx.beginPath();
        ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height);
        ctx.moveTo(0, i); ctx.lineTo(canvas.width, i);
        ctx.stroke();
    }

    // Расм кардани Ғизои Оддӣ (Гулобӣ)
    ctx.fillStyle = "#ff007f";
    ctx.shadowBlur = 15;
    ctx.shadowColor = "#ff007f";
    ctx.beginPath();
    ctx.arc(food.x * gridSize + gridSize/2, food.y * gridSize + gridSize/2, gridSize/2 - 2, 0, Math.PI * 2);
    ctx.fill();

    // Расм кардани Ғизои Бонусӣ (Тиллоӣ)
    if (bonusFood) {
        ctx.fillStyle = "#ffd700";
        ctx.shadowColor = "#ffd700";
        ctx.beginPath();
        ctx.arc(bonusFood.x * gridSize + gridSize/2, bonusFood.y * gridSize + gridSize/2, gridSize/2 - 1, 0, Math.PI * 2);
        ctx.fill();
    }

    // Расм кардани Марборӣ
    snake.forEach((segment, i) => {
        ctx.fillStyle = i === 0 ? "#00f3ff" : "#00a8ff";
        ctx.shadowBlur = i === 0 ? 15 : 5;
        ctx.shadowColor = "#00f3ff";

        ctx.beginPath();
        ctx.roundRect(segment.x * gridSize, segment.y * gridSize, gridSize - 2, gridSize - 2, 6);
        ctx.fill();
    });

    // Расм кардани заррачаҳо
    particles.forEach(p => {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = p.color;
        ctx.fillRect(p.x, p.y, 4, 4);
        ctx.restore();
    });

    ctx.shadowBlur = 0; // Тоза кардани эффекти дурахш барои рамзҳои дигар
}

function gameOver() {
    playSound(150, 'sawtooth', 0.4);
    isPlaying = false;
    overlayTitle.textContent = "БОЗӢ ТАМОМ!";
    overlayDesc.textContent = `Холи охирин: ${score} | Сатҳ: ${level}`;
    mainBtn.textContent = "🔄 Бозсозӣ";
    mainBtn.style.display = "block";
    overlay.classList.add("active");
}