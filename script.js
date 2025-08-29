const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let started = false;
let animationFrameId = null;

const scoreElement = document.getElementById('score');
const comboElement = document.getElementById('combo');
const speedElement = document.getElementById('speed');
const questionCountElement = document.getElementById('questionCount');
const finalScoreElement = document.getElementById('finalScore');
const rewardMessageElement = document.getElementById('rewardMessage');
const couponSection = document.getElementById('couponSection');
const couponCodeDisplay = document.getElementById('couponCodeDisplay');
const copyButton = document.getElementById('copyButton');
const productLink = document.getElementById('productLink');

const startScreen = document.getElementById('start-screen');
const endScreen = document.getElementById('end-screen');
const startButton = document.getElementById('startButton');
const restartButton = document.getElementById('restartButton');

const leftButton = document.getElementById('leftButton');
const rightButton = document.getElementById('rightButton');
const downButton = document.getElementById('downButton');

let audioCtx = null;
function ensureAudio() {
    if (!audioCtx) {
        try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
        catch(e) { audioCtx = null; }
    }
}
function beep(type = 'ok') {
    if (!audioCtx) return;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    const now = audioCtx.currentTime;

    let freq = 240;
    if (type === 'ok') {
        freq = 720;
    } else if (type === 'combo') {
        freq = 1200;
    }

    o.type = 'square';
    o.frequency.setValueAtTime(freq, now);
    g.gain.value = 0.0001;
    g.gain.exponentialRampToValueAtTime(0.2, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    o.connect(g).connect(audioCtx.destination);
    o.start(now);
    o.stop(now + 0.16);
}
const WORDS_COLLECTION = [
    {ko:"사람 (sa ram)", en:"person", conf:["human","people"]},
    {ko:"강아지 (gang a ji)", en:"dog", conf:["puppy","hound"]},
    {ko:"고양이 (go yang i)", en:"cat", conf:["kitten","feline"]},
    {ko:"말 (mal)", en:"horse", conf:["pony","stallion"]},
    {ko:"소 (so)", en:"cow", conf:["bull","ox"]},
    {ko:"돼지 (dwae ji)", en:"pig", conf:["boar","hog"]},
    {ko:"닭 (dak)", en:"chicken", conf:["hen","rooster"]},
    {ko:"오리 (o ri)", en:"duck", conf:["goose","swan"]},
    {ko:"양 (yang)", en:"sheep", conf:["lamb","goat"]},
    {ko:"사자 (sa ja)", en:"lion", conf:["tiger","panther"]},
    {ko:"호랑이 (ho rang i)", en:"tiger", conf:["lion","leopard"]},
    {ko:"코끼리 (ko kki ri)", en:"elephant", conf:["rhino","hippo"]},
    {ko:"기린 (gi rin)", en:"giraffe", conf:["zebra","camel"]},
    {ko:"원숭이 (won sung i)", en:"monkey", conf:["ape","chimp"]},
    {ko:"펭귄 (peng gwin)", en:"penguin", conf:["seal","bird"]},
    {ko:"돌고래 (dol go rae)", en:"dolphin", conf:["whale","shark"]},
    {ko:"고래 (go rae)", en:"whale", conf:["dolphin","shark"]},
    {ko:"상어 (sang eo)", en:"shark", conf:["whale","ray"]},
    {ko:"늑대 (neuk dae)", en:"wolf", conf:["fox","dog"]},
    {ko:"여우 (yeo u)", en:"fox", conf:["wolf","cat"]},
    {ko:"곰 (gom)", en:"bear", conf:["panda","lion"]},
    {ko:"새 (sae)", en:"bird", conf:["duck","chicken"]},
    {ko:"물고기 (mul go gi)", en:"fish", conf:["whale","shark"]},
    {ko:"거북이 (geo buk i)", en:"turtle", conf:["snail","tortoise"]},
    {ko:"토끼 (to kki)", en:"rabbit", conf:["bunny","hare"]},
    {ko:"쥐 (jwi)", en:"mouse", conf:["rat","hamster"]},
    {ko:"뱀 (baem)", en:"snake", conf:["lizard","worm"]},
    {ko:"악어 (ag eo)", en:"crocodile", conf:["alligator","lizard"]},
    {ko:"개구리 (gae gu ri)", en:"frog", conf:["toad","lizard"]},
    {ko:"벌 (beol)", en:"bee", conf:["wasp","fly"]},
    {ko:"나비 (na bi)", en:"butterfly", conf:["moth","dragonfly"]}
];
const TOTAL_QUESTIONS = 20;
const couponThresholds = {
    tenPercent: 1200,
    fifteenPercent: 1500
};
let questions = [];
let questionIndex = 0;

const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=rand(0,i); [a[i],a[j]]=[a[j],a[i]] } return a; }
function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

const pieceSize = { w: 120, h: 70 };
const state = {
    piece: null,
    slots: [],
    score: 0,
    combo: 0,
    speed: 1.0,
    over: false,
    mascot: { x: 0, y: 0, mood: 'idle', timer: 0, msg: '' },
    correctAnswerDisplay: null,
    correctAnswerTimer: 0
};
function layoutSlots(){
    const canvasWidth = canvas.width;
    const slotH = pieceSize.h + 20;
    const slotY = canvas.height - slotH - 20;

    const slotGap = 10;
    const totalGap = slotGap * 2;
    const slotW = (canvasWidth - 40 - totalGap) / 3;

    const newSlots = [];
    for(let i = 0; i < 3; i++){
        newSlots.push({
            x: 20 + i * (slotW + slotGap),
            y: slotY,
            w: slotW,
            h: slotH,
            label: ''
        });
    }
    return newSlots;
}

function spawn(){
    if (questionIndex >= TOTAL_QUESTIONS) {
        state.over = true;
        return;
    }
    const canvasWidth = canvas.width;
    const item = questions[questionIndex];

    const distract = shuffle([...item.conf]).slice(0, 2);
    const labels = shuffle([item.en, ...distract]);

    state.slots = layoutSlots();
    state.slots.forEach((slot, i) => {
        slot.label = labels[i];
    });
    state.piece = {
        x: canvasWidth / 2 - pieceSize.w / 2,
        y: 30,
        vx: 0,
        vy: 0.9 * state.speed,
        label: item.ko,
        answer: item.en
    };
}
function overlappedSlot(px){
    for(const s of state.slots){
        if (px > s.x && px < s.x + s.w) return s;
    }
    return null;
}

let keys = {};
let holdDown = false;
window.addEventListener('keydown', e => {
    keys[e.key] = true;
    if (e.key === 'ArrowDown') { holdDown = true; e.preventDefault(); }
}, { passive: false });
window.addEventListener('keyup', e => {
    keys[e.key] = false;
    if (e.key === 'ArrowDown') { holdDown = false; }
});
leftButton.addEventListener('click', () => { keys['ArrowLeft'] = true; setTimeout(() => keys['ArrowLeft'] = false, 100); });
rightButton.addEventListener('click', () => { keys['ArrowRight'] = true; setTimeout(() => keys['ArrowRight'] = false, 100); });
downButton.addEventListener('mousedown', (e) => { e.preventDefault(); holdDown = true; });
downButton.addEventListener('mouseup', () => { holdDown = false; });
downButton.addEventListener('mouseleave', () => { holdDown = false; });

canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (!started || state.over) return;
    const touchX = e.touches[0].clientX;
    const rect = canvas.getBoundingClientRect();
    const canvasX = (touchX - rect.left) / rect.width * canvas.width;
    if (canvasX < canvas.width / 2) {
        keys['ArrowLeft'] = true;
    } else {
        keys['ArrowRight'] = true;
    }
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchend', () => {
    if (!started || state.over) return;
    keys['ArrowLeft'] = false;
    keys['ArrowRight'] = false;
});
startButton.addEventListener('click', () => {
    console.log("Start button clicked, starting game.");
    startGame();
});
restartButton.addEventListener('click', () => startGame());

window.addEventListener('resize', () => {
    if(started && !state.over) {
        state.slots = layoutSlots();
    }
});

function startGame() {
    if (started) return;
    started = true;

    state.score = 0;
    state.combo = 0;
    state.speed = 1.0;
    state.over = false;
    questionIndex = 0;
    const shuffledCollection = shuffle([...WORDS_COLLECTION]);
    questions = shuffledCollection.slice(0, TOTAL_QUESTIONS);

    scoreElement.textContent = state.score;
    comboElement.textContent = state.combo;
    speedElement.textContent = state.speed.toFixed(1) + 'x';
    questionCountElement.textContent = `${questionIndex}/${TOTAL_QUESTIONS}`;
    startScreen.style.display = 'none';
    endScreen.style.display = 'none';

    ensureAudio();
    state.slots = layoutSlots();
    spawn();
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    loop();
}

function generateCouponCode(prefix) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 5; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return prefix + code;
}

function endGame() {
    started = false;
    finalScoreElement.textContent = state.score;
    couponSection.style.display = 'none';

    let rewardMessage = "Try to get a higher score to earn a coupon!";
    let couponCode = '';

    if (state.score >= couponThresholds.fifteenPercent) {
        rewardMessage = "🎉 Congratulations! You earned a 15% discount coupon!";
        couponCode = generateCouponCode("GAME-15-");
        couponCodeDisplay.textContent = couponCode;
        couponSection.style.display = 'block';
    } else if (state.score >= couponThresholds.tenPercent) {
        rewardMessage = "🌟 Great job! You earned a 10% discount coupon!";
        couponCode = generateCouponCode("GAME-10-");
        couponCodeDisplay.textContent = couponCode;
        couponSection.style.display = 'block';
    }
    rewardMessageElement.textContent = rewardMessage;
    endScreen.style.display = 'flex';
}

copyButton.addEventListener('click', () => {
    const codeToCopy = couponCodeDisplay.textContent;
    if (codeToCopy && codeToCopy !== '????') {
        const tempInput = document.createElement('textarea');
        tempInput.value = codeToCopy;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);

        const originalText = copyButton.innerHTML;
        copyButton.innerHTML = 'Copied! ✅';
        setTimeout(() => {
            copyButton.innerHTML = originalText;
        }, 2000);
    }
});
let moveTick = 0;
let holdLeft = false, holdRight = false;
function handleInput(){
    if (!started || state.over) return;
    const p = state.piece;
    if (!p) return;
    const canvasWidth = canvas.width;
    const left = keys['ArrowLeft'];
    const right = keys['ArrowRight'];
    moveTick = (moveTick + 1) % 3;
    if (moveTick === 0){
        if (left) p.x -= 10;
        if (right) p.x += 10;
    }
    if (holdDown) p.y += 6;
    p.x = clamp(p.x, 20, canvasWidth - 20 - pieceSize.w);
}

let flashColor = null, flashTimer = 0;
function flash(color){ flashColor = color; flashTimer = 10; }

function update(){
    if (state.over) {
        endGame();
        return;
    }

    handleInput();
    const p = state.piece;
    if (!p) return;

    if (state.correctAnswerTimer > 0) {
        state.correctAnswerTimer--;
    } else {
        state.correctAnswerDisplay = null;
    }

    const canvasHeight = canvas.height;
    p.y += p.vy;

    const slotY = canvas.height - layoutSlots()[0].h - 20;
    if (p.y + pieceSize.h >= slotY){
        const slot = overlappedSlot(p.x + pieceSize.w / 2);
        questionIndex++;

        if (slot && slot.label === p.answer){
            state.combo++;
            state.score += 100 + (state.combo * 10);
            state.speed = Math.min(2.5, state.speed + 0.05);
            state.mascot.mood = 'ok';
            state.mascot.timer = 22;
            flash('#39d98a');
            if (state.combo % 5 === 0) {
                state.mascot.msg = "Awesome!";
                beep('combo');
            } else {
                state.mascot.msg = "Correct!";
                beep('ok');
            }
        } else {
            state.combo = 0;
            state.score = Math.max(0, state.score - 50);
            state.speed = Math.max(1.0, state.speed - 0.06);

            state.correctAnswerDisplay = `Correct Answer: ${p.answer}`;
            state.correctAnswerTimer = 90;
            state.mascot.mood = 'bad';
            state.mascot.timer = 22;
            state.mascot.msg = "Oops!";
            flash('#ff0000');
            beep('bad');
        }
        scoreElement.textContent = state.score;
        comboElement.textContent = state.combo;
        speedElement.textContent = state.speed.toFixed(1) + 'x';
        questionCountElement.textContent = `${questionIndex}/${TOTAL_QUESTIONS}`;

        state.piece = null;
        setTimeout(() => {
            spawn();
        }, 500);
    }
}

function drawMascot(){
    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;
    const mascotSize = 40;
    state.mascot.x = canvasWidth - mascotSize;
    state.mascot.y = mascotSize;
    const { x, y } = state.mascot;
    ctx.fillStyle = '#ffdb58';
    ctx.fillRect(x - mascotSize/2, y - mascotSize/2, mascotSize, mascotSize);
    ctx.fillStyle = '#000';
    if (state.mascot.mood === 'ok'){
        ctx.fillRect(x - 10, y - 5, 5, 3);
        ctx.fillRect(x + 5, y - 5, 5, 3);
        ctx.fillRect(x - 5, y + 10, 10, 3);
    } else if (state.mascot.mood === 'bad'){
        ctx.fillRect(x - 10, y - 5, 5, 3);
        ctx.fillRect(x + 5, y - 5, 5, 3);
        ctx.fillRect(x - 5, y + 10, 10, 3);
        ctx.beginPath();
        ctx.moveTo(x - 5, y + 10);
        ctx.lineTo(x + 5, y + 10 + 5);
        ctx.stroke();
        ctx.moveTo(x + 5, y + 10);
        ctx.lineTo(x - 5, y + 10 + 5);
        ctx.stroke();
    } else {
        ctx.fillRect(x - 10, y - 5, 5, 3);
        ctx.fillRect(x + 5, y - 5, 5, 3);
        ctx.fillRect(x - 5, y + 5, 10, 5);
    }
    if (state.mascot.timer > 0){
        drawSpeechBubble(state.mascot.msg, x - 40, y - 30);
        state.mascot.timer--;
        if (state.mascot.timer === 0) state.mascot.mood = 'idle';
    }
}

function drawSpeechBubble(text, x, y){
    ctx.fillStyle = '#fff';
    const textWidth = ctx.measureText(text).width;
    ctx.fillRect(x, y - 30, textWidth + 20, 30);
    ctx.fillStyle = '#000';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + textWidth / 2 + 10, y - 15);
}

function drawCorrectAnswerDisplay(){
    if (state.correctAnswerDisplay) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(state.correctAnswerDisplay, canvas.width / 2, canvas.height / 2);
    }
}

function drawBG(){
    ctx.fillStyle = '#333';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}
function drawSlots(){
    state.slots.forEach(slot => {
        ctx.fillStyle = '#777';
        ctx.fillRect(slot.x, slot.y, slot.w, slot.h);

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(slot.label, slot.x + slot.w / 2, slot.y + slot.h / 2 + 5);
    });
}
function drawPiece(){
    const p = state.piece;
    if (!p) return;
    ctx.fillStyle = '#00aaff';
    ctx.fillRect(p.x, p.y, pieceSize.w, pieceSize.h);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const splitIndex = p.label.indexOf(' ');
    if (splitIndex !== -1) {
        const koreanWord = p.label.substring(0, splitIndex);
        const phonetic = p.label.substring(splitIndex);

        ctx.font = 'bold 36px sans-serif';
        ctx.fillText(koreanWord, p.x + pieceSize.w / 2, p.y + 25);
        ctx.font = '22px sans-serif';
        ctx.fillText(phonetic, p.x + pieceSize.w / 2, p.y + 50);
    } else {
        ctx.font = 'bold 36px sans-serif';
        ctx.fillText(p.label, p.x + pieceSize.w / 2, p.y + 35);
    }
}
function drawFlash(){
    if (flashTimer > 0){
        ctx.fillStyle = flashColor + '55';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        flashTimer--;
    }
}

function draw(){
    drawBG();
    if (!state.over) {
        drawSlots();
        drawPiece();
        drawMascot();
        drawCorrectAnswerDisplay();
    } else {
        ctx.fillStyle = '#555';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    drawFlash();
}

function loop(){
    try {
        update();
        draw();
    } catch(e) {
        console.error("An error occurred during the game loop:", e);
        started = false;
        return;
    }
    if (started) animationFrameId = requestAnimationFrame(loop);
}

function init() {
    draw();
}
init();