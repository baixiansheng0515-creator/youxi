const canvas = document.getElementById('gameCanvas');
const statusText = document.getElementById('statusText');
const scoreText = document.getElementById('score');

const ctx = canvas.getContext('2d');

const TILE_SIZE = 16;

// 关卡地图（28 x 15），符号说明：
// # 墙壁、. 小豆、o 大能量豆、空格 走廊无豆、G 幽灵出生区域
const LEVEL_LAYOUT = [
    '############################',
    '#............##............#',
    '#.####.#####.##.#####.####.#',
    '#o####.#####.##.#####.####o#',
    '#.####.#####.##.#####.####.#',
    '#..........................#',
    '#.####.##.########.##.####.#',
    '#.####.##....##....##.####.#',
    '#......##### ## #####......#',
    '######.##### ## #####.######',
    '######.##          ##.######',
    '######.##          ##.######',
    '######.##   GG     ##.######',
    '######.##          ##.######',
    '############################'
];

const ROWS = LEVEL_LAYOUT.length;
const COLS = LEVEL_LAYOUT[0].length;

canvas.width = COLS * TILE_SIZE;
canvas.height = ROWS * TILE_SIZE;

const TILE = {
    WALL: 1,
    PELLET: 2,
    POWER: 3,
    EMPTY: 4
};

let level = [];
let pelletsRemaining = 0;
let score = 0;

const pacman = {
    x: 0,
    y: 0,
    dirX: 1,
    dirY: 0,
    nextDirX: 1,
    nextDirY: 0,
    speed: 1.6,
    radius: TILE_SIZE * 0.6
};

const ghosts = [
    { x: 0, y: 0, dirX: 0, dirY: 0, speed: 1.4, color: '#ff9c00' },
    { x: 0, y: 0, dirX: 0, dirY: 0, speed: 1.4, color: '#00ffff' }
];

let gameState = 'ready'; // ready | running | win | over

function charToTile(ch) {
    if (ch === '#') return TILE.WALL;
    if (ch === '.') return TILE.PELLET;
    if (ch === 'o') return TILE.POWER;
    return TILE.EMPTY;
}

function resetLevel() {
    level = [];
    pelletsRemaining = 0;

    for (let r = 0; r < ROWS; r++) {
        const row = [];
        for (let c = 0; c < COLS; c++) {
            const ch = LEVEL_LAYOUT[r][c];
            const tile = charToTile(ch);
            row.push(tile);
            if (tile === TILE.PELLET || tile === TILE.POWER) {
                pelletsRemaining++;
            }
        }
        level.push(row);
    }
}

function tileAt(row, col) {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) {
        return TILE.WALL;
    }
    return level[row][col];
}

function isWall(row, col) {
    return tileAt(row, col) === TILE.WALL;
}

function setPacmanStart() {
    // 接近画面下方中央的位置
    const startRow = 11;
    const startCol = 13;
    pacman.x = (startCol + 0.5) * TILE_SIZE;
    pacman.y = (startRow + 0.5) * TILE_SIZE;
    pacman.dirX = 1;
    pacman.dirY = 0;
    pacman.nextDirX = 1;
    pacman.nextDirY = 0;
}

function setGhostsStart() {
    // 中央上方“GG” 区域
    const ghostPositions = [
        { row: 12, col: 13 },
        { row: 12, col: 14 }
    ];

    ghosts.forEach((g, i) => {
        const pos = ghostPositions[i];
        g.x = (pos.col + 0.5) * TILE_SIZE;
        g.y = (pos.row + 0.5) * TILE_SIZE;
        g.dirX = i === 0 ? -1 : 1;
        g.dirY = 0;
    });
}

function resetGame() {
    resetLevel();
    score = 0;
    updateScore();
    setPacmanStart();
    setGhostsStart();
    gameState = 'running';
    setStatus('游戏开始，注意躲避幽灵！');
}

function updateScore() {
    scoreText.textContent = score.toString();
}

function setStatus(text) {
    statusText.textContent = text;
}

function positionToTile(x, y) {
    return {
        row: Math.floor(y / TILE_SIZE),
        col: Math.floor(x / TILE_SIZE)
    };
}

function canMove(entity, dirX, dirY) {
    const nextX = entity.x + dirX * entity.speed * 2;
    const nextY = entity.y + dirY * entity.speed * 2;
    const { row, col } = positionToTile(nextX, nextY);
    return !isWall(row, col);
}

function updatePacman() {
    if (gameState !== 'running') return;

    // 先尝试转向
    if (
        (pacman.nextDirX !== pacman.dirX || pacman.nextDirY !== pacman.dirY) &&
        canMove(pacman, pacman.nextDirX, pacman.nextDirY)
    ) {
        pacman.dirX = pacman.nextDirX;
        pacman.dirY = pacman.nextDirY;
    }

    // 再按当前方向移动
    if (canMove(pacman, pacman.dirX, pacman.dirY)) {
        pacman.x += pacman.dirX * pacman.speed;
        pacman.y += pacman.dirY * pacman.speed;
    }

    // 穿越左右通道
    if (pacman.x < -TILE_SIZE / 2) {
        pacman.x = canvas.width + TILE_SIZE / 2;
    } else if (pacman.x > canvas.width + TILE_SIZE / 2) {
        pacman.x = -TILE_SIZE / 2;
    }

    // 吃豆子
    const { row, col } = positionToTile(pacman.x, pacman.y);
    const tile = tileAt(row, col);
    if (tile === TILE.PELLET || tile === TILE.POWER) {
        level[row][col] = TILE.EMPTY;
        pelletsRemaining--;
        score += tile === TILE.POWER ? 50 : 10;
        updateScore();

        if (pelletsRemaining === 0) {
            gameState = 'win';
            setStatus('恭喜你，吃完所有豆子！按 R 重新开始。');
        }
    }
}

function distanceSquared(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
}

function chooseGhostDirection(ghost) {
    const dirs = [
        { x: 1, y: 0 },
        { x: -1, y: 0 },
        { x: 0, y: 1 },
        { x: 0, y: -1 }
    ];

    const { row, col } = positionToTile(ghost.x, ghost.y);

    const options = dirs.filter((d) => {
        if (d.x === -ghost.dirX && d.y === -ghost.dirY) return false;
        return !isWall(row + d.y, col + d.x);
    });

    if (options.length === 0) {
        ghost.dirX = -ghost.dirX;
        ghost.dirY = -ghost.dirY;
        return;
    }

    // 简单追踪：选择距离吃豆人更近的方向
    options.sort((a, b) => {
        const tmpA = { x: ghost.x + a.x * TILE_SIZE, y: ghost.y + a.y * TILE_SIZE };
        const tmpB = { x: ghost.x + b.x * TILE_SIZE, y: ghost.y + b.y * TILE_SIZE };
        return distanceSquared(tmpA, pacman) - distanceSquared(tmpB, pacman);
    });

    const choice = Math.random() < 0.7 ? options[0] : options[Math.floor(Math.random() * options.length)];
    ghost.dirX = choice.x;
    ghost.dirY = choice.y;
}

function updateGhosts() {
    if (gameState !== 'running') return;

    ghosts.forEach((g) => {
        if (!canMove(g, g.dirX, g.dirY) || Math.random() < 0.02) {
            chooseGhostDirection(g);
        }

        if (canMove(g, g.dirX, g.dirY)) {
            g.x += g.dirX * g.speed;
            g.y += g.dirY * g.speed;
        }

        // 左右穿越
        if (g.x < -TILE_SIZE / 2) {
            g.x = canvas.width + TILE_SIZE / 2;
        } else if (g.x > canvas.width + TILE_SIZE / 2) {
            g.x = -TILE_SIZE / 2;
        }

        // 与吃豆人碰撞检测
        const dist2 = distanceSquared(g, pacman);
        const collideRadius = (TILE_SIZE * 0.8) ** 2;
        if (dist2 < collideRadius && gameState === 'running') {
            gameState = 'over';
            setStatus('被幽灵抓到了！按 R 重新开始。');
        }
    });
}

function drawBackground() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawWalls() {
    ctx.strokeStyle = '#004bff';
    ctx.lineWidth = 2;

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (level[r][c] === TILE.WALL) {
                const x = c * TILE_SIZE;
                const y = r * TILE_SIZE;
                ctx.strokeRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            }
        }
    }
}

function drawPellets() {
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const tile = level[r][c];
            if (tile === TILE.PELLET || tile === TILE.POWER) {
                const x = c * TILE_SIZE + TILE_SIZE / 2;
                const y = r * TILE_SIZE + TILE_SIZE / 2;
                ctx.beginPath();
                ctx.fillStyle = '#ffffff';
                const radius = tile === TILE.POWER ? 4 : 2;
                ctx.arc(x, y, radius, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }
}

function drawPacman() {
    const mouthAnim = Math.abs(Math.sin(Date.now() / 120)) * 0.35 + 0.15;
    let angleOffset = 0;
    if (pacman.dirX === 1) angleOffset = 0;
    else if (pacman.dirX === -1) angleOffset = Math.PI;
    else if (pacman.dirY === -1) angleOffset = -Math.PI / 2;
    else if (pacman.dirY === 1) angleOffset = Math.PI / 2;

    ctx.beginPath();
    ctx.fillStyle = '#ffd800';
    ctx.moveTo(pacman.x, pacman.y);
    ctx.arc(
        pacman.x,
        pacman.y,
        pacman.radius,
        angleOffset + mouthAnim,
        angleOffset + Math.PI * 2 - mouthAnim
    );
    ctx.closePath();
    ctx.fill();
}

function drawGhost(ghost) {
    const w = TILE_SIZE;
    const h = TILE_SIZE;
    const x = ghost.x - w / 2;
    const y = ghost.y - h / 2;

    ctx.fillStyle = ghost.color;
    ctx.beginPath();
    ctx.arc(ghost.x, y + h * 0.6, w * 0.5, Math.PI, 0, false);
    ctx.rect(x, y + h * 0.6, w, h * 0.4);
    ctx.fill();

    // 眼睛
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ghost.x - 4, y + h * 0.55, 3, 0, Math.PI * 2);
    ctx.arc(ghost.x + 4, y + h * 0.55, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0000aa';
    ctx.beginPath();
    ctx.arc(ghost.x - 4, y + h * 0.55, 1.5, 0, Math.PI * 2);
    ctx.arc(ghost.x + 4, y + h * 0.55, 1.5, 0, Math.PI * 2);
    ctx.fill();
}

function drawGhosts() {
    ghosts.forEach(drawGhost);
}

function draw() {
    drawBackground();
    drawWalls();
    drawPellets();
    drawPacman();
    drawGhosts();
}

function gameLoop() {
    updatePacman();
    updateGhosts();
    draw();
    requestAnimationFrame(gameLoop);
}

function handleKeydown(e) {
    const key = e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(key)) {
        e.preventDefault();
    }

    if ((gameState === 'over' || gameState === 'win') && (key === 'r' || key === 'R')) {
        resetGame();
        return;
    }

    if (gameState === 'ready') {
        resetGame();
    }

    switch (key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
            pacman.nextDirX = 0;
            pacman.nextDirY = -1;
            break;
        case 'ArrowDown':
        case 's':
        case 'S':
            pacman.nextDirX = 0;
            pacman.nextDirY = 1;
            break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
            pacman.nextDirX = -1;
            pacman.nextDirY = 0;
            break;
        case 'ArrowRight':
        case 'd':
        case 'D':
            pacman.nextDirX = 1;
            pacman.nextDirY = 0;
            break;
        default:
            break;
    }
}

document.addEventListener('keydown', handleKeydown);

setStatus('按任意方向键开始游戏');
resetLevel();
setPacmanStart();
setGhostsStart();
draw();
requestAnimationFrame(gameLoop);
