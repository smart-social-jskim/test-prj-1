const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-piece');
const nextCtx = nextCanvas.getContext('2d');

const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const NEXT_BLOCK_SIZE = 25;

const COLORS = [
    null,
    '#00f0f0', // I - cyan
    '#0000f0', // J - blue
    '#f0a000', // L - orange
    '#f0f000', // O - yellow
    '#00f000', // S - green
    '#a000f0', // T - purple
    '#f00000', // Z - red
];

const SHAPES = [
    [], // placeholder
    [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
    [[2,0,0],[2,2,2],[0,0,0]],                   // J
    [[0,0,3],[3,3,3],[0,0,0]],                   // L
    [[4,4],[4,4]],                               // O
    [[0,5,5],[5,5,0],[0,0,0]],                   // S
    [[0,6,0],[6,6,6],[0,0,0]],                   // T
    [[7,7,0],[0,7,7],[0,0,0]],                   // Z
];

let board = createBoard();
let score = 0;
let level = 1;
let lines = 0;
let gameOver = false;
let paused = false;
let dropInterval = 1000;
let lastDrop = 0;
let animationId = null;

let currentPiece = null;
let nextPiece = null;

function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function randomPiece() {
    const id = Math.floor(Math.random() * 7) + 1;
    return {
        shape: SHAPES[id].map(row => [...row]),
        color: id,
        x: Math.floor(COLS / 2) - Math.ceil(SHAPES[id][0].length / 2),
        y: 0,
    };
}

function rotate(shape) {
    const N = shape.length;
    const rotated = Array.from({ length: N }, () => Array(N).fill(0));
    for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
            rotated[x][N - 1 - y] = shape[y][x];
        }
    }
    return rotated;
}

function isValid(piece, board) {
    for (let y = 0; y < piece.shape.length; y++) {
        for (let x = 0; x < piece.shape[y].length; x++) {
            if (piece.shape[y][x]) {
                const newX = piece.x + x;
                const newY = piece.y + y;
                if (newX < 0 || newX >= COLS || newY >= ROWS) return false;
                if (newY >= 0 && board[newY][newX]) return false;
            }
        }
    }
    return true;
}

function merge(piece, board) {
    for (let y = 0; y < piece.shape.length; y++) {
        for (let x = 0; x < piece.shape[y].length; x++) {
            if (piece.shape[y][x]) {
                board[piece.y + y][piece.x + x] = piece.color;
            }
        }
    }
}

function clearLines() {
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
        if (board[y].every(cell => cell !== 0)) {
            board.splice(y, 1);
            board.unshift(Array(COLS).fill(0));
            cleared++;
            y++; // recheck same row
        }
    }
    if (cleared > 0) {
        const points = [0, 100, 300, 500, 800];
        score += points[cleared] * level;
        lines += cleared;
        level = Math.floor(lines / 10) + 1;
        dropInterval = Math.max(100, 1000 - (level - 1) * 80);
        updateUI();
    }
}

function updateUI() {
    document.getElementById('score').textContent = score;
    document.getElementById('level').textContent = level;
    document.getElementById('lines').textContent = lines;
}

function drawBlock(ctx, x, y, colorIndex, size) {
    const color = COLORS[colorIndex];
    ctx.fillStyle = color;
    ctx.fillRect(x * size, y * size, size, size);

    // highlight
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(x * size, y * size, size, size * 0.15);
    ctx.fillRect(x * size, y * size, size * 0.15, size);

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(x * size, y * size + size * 0.85, size, size * 0.15);
    ctx.fillRect(x * size + size * 0.85, y * size, size * 0.15, size);

    // border
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.strokeRect(x * size, y * size, size, size);
}

function drawBoard() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // draw grid
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            ctx.strokeRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
        }
    }

    // draw placed blocks
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            if (board[y][x]) {
                drawBlock(ctx, x, y, board[y][x], BLOCK_SIZE);
            }
        }
    }

    // draw ghost piece
    if (currentPiece) {
        const ghost = { ...currentPiece, shape: currentPiece.shape, y: currentPiece.y };
        while (isValid({ ...ghost, y: ghost.y + 1 }, board)) {
            ghost.y++;
        }
        for (let y = 0; y < ghost.shape.length; y++) {
            for (let x = 0; x < ghost.shape[y].length; x++) {
                if (ghost.shape[y][x]) {
                    ctx.fillStyle = 'rgba(255,255,255,0.1)';
                    ctx.fillRect(
                        (ghost.x + x) * BLOCK_SIZE,
                        (ghost.y + y) * BLOCK_SIZE,
                        BLOCK_SIZE,
                        BLOCK_SIZE
                    );
                    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
                    ctx.strokeRect(
                        (ghost.x + x) * BLOCK_SIZE,
                        (ghost.y + y) * BLOCK_SIZE,
                        BLOCK_SIZE,
                        BLOCK_SIZE
                    );
                }
            }
        }
    }

    // draw current piece
    if (currentPiece) {
        for (let y = 0; y < currentPiece.shape.length; y++) {
            for (let x = 0; x < currentPiece.shape[y].length; x++) {
                if (currentPiece.shape[y][x]) {
                    drawBlock(ctx, currentPiece.x + x, currentPiece.y + y, currentPiece.color, BLOCK_SIZE);
                }
            }
        }
    }
}

function drawNextPiece() {
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    if (!nextPiece) return;

    const shape = nextPiece.shape;
    const offsetX = Math.floor((nextCanvas.width / NEXT_BLOCK_SIZE - shape[0].length) / 2);
    const offsetY = Math.floor((nextCanvas.height / NEXT_BLOCK_SIZE - shape.length) / 2);

    for (let y = 0; y < shape.length; y++) {
        for (let x = 0; x < shape[y].length; x++) {
            if (shape[y][x]) {
                drawBlock(nextCtx, offsetX + x, offsetY + y, nextPiece.color, NEXT_BLOCK_SIZE);
            }
        }
    }
}

function drop() {
    const moved = { ...currentPiece, y: currentPiece.y + 1 };
    if (isValid(moved, board)) {
        currentPiece.y++;
    } else {
        merge(currentPiece, board);
        clearLines();
        spawnPiece();
    }
}

function hardDrop() {
    while (isValid({ ...currentPiece, y: currentPiece.y + 1 }, board)) {
        currentPiece.y++;
        score += 2;
    }
    merge(currentPiece, board);
    clearLines();
    updateUI();
    spawnPiece();
}

function spawnPiece() {
    currentPiece = nextPiece || randomPiece();
    nextPiece = randomPiece();
    drawNextPiece();

    if (!isValid(currentPiece, board)) {
        gameOver = true;
        document.getElementById('game-over').classList.remove('hidden');
    }
}

function moveLeft() {
    const moved = { ...currentPiece, x: currentPiece.x - 1 };
    if (isValid(moved, board)) currentPiece.x--;
}

function moveRight() {
    const moved = { ...currentPiece, x: currentPiece.x + 1 };
    if (isValid(moved, board)) currentPiece.x++;
}

function rotatePiece() {
    const rotated = rotate(currentPiece.shape);
    const kicked = { ...currentPiece, shape: rotated };

    // wall kick attempts
    const kicks = [0, -1, 1, -2, 2];
    for (const kick of kicks) {
        const test = { ...kicked, x: kicked.x + kick };
        if (isValid(test, board)) {
            currentPiece.shape = rotated;
            currentPiece.x += kick;
            return;
        }
    }
}

function gameLoop(timestamp) {
    if (gameOver) return;
    if (paused) {
        animationId = requestAnimationFrame(gameLoop);
        return;
    }

    if (timestamp - lastDrop > dropInterval) {
        drop();
        lastDrop = timestamp;
    }

    drawBoard();
    animationId = requestAnimationFrame(gameLoop);
}

function startGame() {
    board = createBoard();
    score = 0;
    level = 1;
    lines = 0;
    gameOver = false;
    paused = false;
    dropInterval = 1000;
    lastDrop = 0;
    updateUI();
    document.getElementById('game-over').classList.add('hidden');

    currentPiece = null;
    nextPiece = null;
    spawnPiece();

    if (animationId) cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(gameLoop);
}

document.addEventListener('keydown', (e) => {
    if (gameOver) return;

    switch (e.key) {
        case 'ArrowLeft':
            e.preventDefault();
            moveLeft();
            break;
        case 'ArrowRight':
            e.preventDefault();
            moveRight();
            break;
        case 'ArrowDown':
            e.preventDefault();
            drop();
            score += 1;
            updateUI();
            break;
        case 'ArrowUp':
            e.preventDefault();
            rotatePiece();
            break;
        case ' ':
            e.preventDefault();
            hardDrop();
            break;
        case 'p':
        case 'P':
            paused = !paused;
            break;
    }
});

document.getElementById('restart-btn').addEventListener('click', startGame);

startGame();
