import { render } from "./renderer.js";
import {
  Square,
  ScoreFloat,
  createCircle,
  divide,
  factorizationMessage,
  grothendieckCircles,
  pointForCombo,
  resetLaneMemory,
} from "./objects.js";

const COMPLEX_COOLDOWN = {
  1: 200,
  2: 200,
  3: 150,
  4: 150,
  5: 150,
  6: 150,
  7: 150,
  8: 160,
  9: 170,
  10: 180,
};

const SPEED_COOLDOWN = {
  1: 200.00,
  2: 160.00,
  3: 140.00,
  4: 120.00,
  5: 103.33,
  6: 86.67,
  7: 70.00,
  8: 53.33,
  9: 36.67,
  10: 20.00,
};

export class PrimeCrashGame {
  constructor(canvas, numbers, audio, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.numbers = numbers;
    this.audio = audio;
    this.callbacks = callbacks;
    this.rafId = 0;
    this.active = false;
    this.logicalWidth = 1280;
    this.logicalHeight = 720;
    this.lastTimestamp = 0;

    this.pointerDown = this.pointerDown.bind(this);
    this.pointerMove = this.pointerMove.bind(this);
    this.pointerUp = this.pointerUp.bind(this);
    this.keyDown = this.keyDown.bind(this);
    this.keyUp = this.keyUp.bind(this);
    this.loop = this.loop.bind(this);
    this.pressedKeys = new Set();

    canvas.addEventListener("pointerdown", this.pointerDown);
    canvas.addEventListener("pointermove", this.pointerMove);
    canvas.addEventListener("pointerup", this.pointerUp);
    window.addEventListener("keydown", this.keyDown);
    window.addEventListener("keyup", this.keyUp);
  }

  start(mode, level) {
    this.stopAnimation();
    resetLaneMemory();
    this.mode = mode;
    this.level = level;
    this.initialLevel = level;
    this.totalScore = 0;
    this.roundScore = 0;
    this.lives = 3;
    this.combo = 0;
    this.comboCount = 0;
    this.cooltime1 = 0;
    this.cooltime2 = 0;
    this.catchNumber = 0;
    this.catchWait = false;
    this.lane = 0;
    this.deleteHover = false;
    this.mouseShotReady = false;
    this.dragNumber = 0;
    this.circles = [];
    this.squares = [];
    this.scores = [];
    this.message = "";
    this.messageTimer = 0;
    this.freezeTimer = 0;
    this.clearAfterFreeze = false;
    this.undoPressed = false;
    this.grothendieck = null;
    this.countdown = 3;
    this.pendingGameOver = false;
    this.pressedKeys.clear();
    this.active = true;
    this.lastTimestamp = 0;
    this.resizeCanvas();
    this.audio.stopMusic();
    this.audio.playSfx("count");
    this.rafId = requestAnimationFrame(this.loop);
  }

  destroy() {
    this.stopAnimation();
    this.canvas.removeEventListener("pointerdown", this.pointerDown);
    this.canvas.removeEventListener("pointermove", this.pointerMove);
    this.canvas.removeEventListener("pointerup", this.pointerUp);
    window.removeEventListener("keydown", this.keyDown);
    window.removeEventListener("keyup", this.keyUp);
  }

  stopAnimation() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  loop(timestamp) {
    if (!this.active) {
      return;
    }
    if (!this.lastTimestamp) {
      this.lastTimestamp = timestamp;
    }
    const dt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;

    this.resizeCanvas();
    this.update(dt);
    this.draw();
    this.rafId = requestAnimationFrame(this.loop);
  }

  resizeCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const mobile = rect.width <= 950 && rect.width > rect.height;
    this.logicalWidth = mobile ? rect.width : 1280;
    this.logicalHeight = mobile ? rect.height : 720;

    const targetWidth = Math.round(this.logicalWidth * dpr);
    const targetHeight = Math.round(this.logicalHeight * dpr);
    if (this.canvas.width !== targetWidth || this.canvas.height !== targetHeight) {
      this.canvas.width = targetWidth;
      this.canvas.height = targetHeight;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  getLayout() {
    const w = this.logicalWidth;
    const h = this.logicalHeight;
    const mobile = w <= 950 && w > h;

    if (mobile) {
      const rightWidth = Math.min(Math.max(w * 0.27, 174), 230);
      const rightMargin = Math.max(8, Math.min(14, w * 0.012));
      const mainWidth = w - rightWidth - rightMargin;
      const compactHeight = h <= 280;
      const statusHeight = compactHeight
        ? Math.max(22, Math.min(28, h * 0.1))
        : Math.max(28, Math.min(36, h * 0.095));
      const controlsHeight = compactHeight
        ? Math.max(24, Math.min(30, h * 0.105))
        : Math.max(30, Math.min(38, h * 0.1));
      const gameArea = {
        x: 0,
        y: statusHeight,
        width: mainWidth,
        height: h - statusHeight - controlsHeight,
      };
      const laneHeight = gameArea.height / 4;
      const laneScale = laneHeight / 144;
      const gap = Math.max(11, Math.min(16, w * 0.016));
      const buttonWidth = (rightWidth - gap * 3) / 2;
      const rowHeight = (h - gap * 5) / 4;
      const panelX = mainWidth;
      const deleteButton = {
        x: Math.max(12, mainWidth * (compactHeight ? 0.16 : 0.18)),
        y: h - controlsHeight + (compactHeight ? 5 : 7),
        width: compactHeight ? 82 : 96,
        height: Math.max(compactHeight ? 18 : 22, controlsHeight - (compactHeight ? 10 : 14)),
      };
      const selectorButtons = [
        { number: 2, label: "2", x: panelX + gap, y: gap, width: buttonWidth, height: rowHeight },
        { number: 3, label: "3", x: panelX + gap * 2 + buttonWidth, y: gap, width: buttonWidth, height: rowHeight },
        { number: 5, label: "5", x: panelX + gap, y: gap * 2 + rowHeight, width: buttonWidth, height: rowHeight },
        { number: 7, label: "7", x: panelX + gap * 2 + buttonWidth, y: gap * 2 + rowHeight, width: buttonWidth, height: rowHeight },
        { number: 11, label: "11", x: panelX + gap, y: gap * 3 + rowHeight * 2, width: buttonWidth, height: rowHeight },
        { number: 13, label: "13", x: panelX + gap * 2 + buttonWidth, y: gap * 3 + rowHeight * 2, width: buttonWidth, height: rowHeight },
        { number: 1, label: "is prime", x: panelX + gap, y: gap * 4 + rowHeight * 3, width: rightWidth - gap * 2, height: rowHeight },
      ];

      return {
        mobile,
        width: w,
        height: h,
        gameArea,
        laneHeight,
        speedScale: gameArea.width / 972,
        circleRadius: Math.max(20, Math.min(60 * laneScale, laneHeight * 0.37)),
        squareHalf: Math.max(18, Math.min(52 * laneScale, laneHeight * 0.34)),
        selectorButtons,
        deleteButton,
        deleteHitArea: {
          x: deleteButton.x,
          y: gameArea.y + gameArea.height,
          width: deleteButton.width,
          height: h - (gameArea.y + gameArea.height),
        },
        undoButton: {
          x: mainWidth - (compactHeight ? 27 : 30),
          y: compactHeight ? 4 : 5,
          width: compactHeight ? 21 : 24,
          height: compactHeight ? 21 : 24,
        },
        controlsArea: { x: 0, y: h - controlsHeight, width: mainWidth, height: controlsHeight },
        statusArea: { x: 0, y: 0, width: mainWidth, height: statusHeight },
      };
    }

    return {
      mobile,
      width: 1280,
      height: 720,
      gameArea: { x: 0, y: 72, width: 972, height: 576 },
      laneHeight: 144,
      speedScale: 1,
      circleRadius: 60,
      squareHalf: 52,
      selectorButtons: [
        ...[2,3,5,7,11,13].map((number, index) => ({
          number, label: String(number),
          x: 993 + (index % 2) * 141, y: 80 + Math.floor(index / 2) * 159,
          width: 125, height: 137,
        })),
        { number: 1, label: "is prime", x: 993, y: 557, width: 266, height: 137 },
      ],
      deleteButton: { x: 817, y: 12, width: 146, height: 48 },
      undoButton: { x: 1216, y: 15, width: 43, height: 43 },
      controlsArea: null,
      statusArea: null,
    };
  }

  update(dt) {
    const layout = this.getLayout();

    if (this.grothendieck) {
      this.updateGrothendieck(dt, layout);
      return;
    }

    if (this.countdown > 0) {
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.audio.playMusic("bgm2");
      }
      return;
    }

    if (this.freezeTimer > 0) {
      this.freezeTimer -= dt;
      if (this.freezeTimer <= 0) {
        if (this.clearAfterFreeze) {
          this.clearAfterMiss();
        }
        if (this.pendingGameOver) {
          this.finishGame();
        }
      }
      return;
    }

    for (const square of this.squares) {
      square.move(dt, layout);
    }
    this.squares = this.squares.filter((square) => square.place > -30 * layout.speedScale);

    this.applyCircleSpeedLocks(layout);
    for (const circle of this.circles) {
      circle.move(dt, layout);
    }

    this.resolveCollisions(layout);
    this.circles = this.circles.filter((circle) => !circle.clear);

    for (const score of this.scores) {
      score.move(dt);
    }
    this.scores = this.scores.filter((score) => score.display);

    this.spawnCircles(dt);

    const frameUnits = dt * 30;
    this.cooltime1 += this.mode === 3 ? frameUnits * (2 / 3) : frameUnits;
    this.cooltime2 += this.mode === 3 ? frameUnits * (2 / 3) : frameUnits;
    this.comboCount += frameUnits;
    if (this.comboCount > 60) {
      this.combo = 0;
    }
    // level up when player get every 4000 points
    if (this.roundScore >= 4000 && this.level < 10) {
      this.level += 1;
      this.roundScore = 0;
    }
    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
    }
  }

  updateGrothendieck(dt, layout) {
    const state = this.grothendieck;
    state.timer += dt;

    if (state.phase === "blast" && state.timer >= 5.5) {
      state.phase = "factor";
      state.timer = 0;
      state.index = 0;
    }

    if (state.phase === "factor") {
      const interval = state.index < 3 ? 1 : 0;
      while (state.index < state.originals.length && state.timer >= interval) {
        if (interval > 0) {
          state.timer -= interval;
        }
        const original = state.originals[state.index];
        this.removeItem(this.circles, original);
        this.circles.push(...grothendieckCircles(original));
        state.index += 1;
        if (state.index < 3) {
          break;
        }
      }
      if (state.index >= state.originals.length) {
        state.phase = "waitAfterFactor";
        state.timer = 0;
      }
    }

    if (state.phase === "waitAfterFactor" && state.timer >= Math.max(0, 4 - Math.min(4, state.originals.length))) {
      state.phase = "scoreFactors";
      state.timer = 0;
      const factorCircles = this.circles.filter((candidate) => candidate !== state.trigger);
      for (const factorCircle of factorCircles) {
        this.removeItem(this.circles, factorCircle);
        this.addScore(factorCircle, layout);
      }
    }

    if (state.phase === "scoreFactors" && state.timer >= 2.5) {
      this.circles = [];
      this.squares = [];
      this.catchNumber = 0;
      this.catchWait = false;
      this.lives += 1;
      this.addScore(state.trigger, layout);
      this.message = "You're Right!\nLife +1";
      this.messageTimer = 1.5;
      this.audio.playSfx("correct");
      state.phase = "right";
      state.timer = 0;
    }

    if (state.phase === "right" && state.timer >= 1.5) {
      this.comboCount = 0;
      this.grothendieck = null;
      this.audio.playMusic("bgm2");
    }

    this.draw();
  }

  applyCircleSpeedLocks(layout) {
    for (const circle of this.circles) {
      circle.speed = circle.baseSpeed;
    }

    for (const lane of [1, 2, 3, 4]) {
      const laneCircles = this.circles
        .filter((circle) => circle.lane === lane && !circle.clear && !circle.burst)
        .sort((a, b) => a.place - b.place);

      for (let index = laneCircles.length - 2; index >= 0; index -= 1) {
        const leftCircle = laneCircles[index];
        const rightCircle = laneCircles[index + 1];
        const leftRightEdge = leftCircle.place + layout.circleRadius;
        const rightLeftEdge = rightCircle.place - layout.circleRadius;
        if (leftRightEdge >= rightLeftEdge && leftCircle.speed > rightCircle.speed) {
          leftCircle.speed = rightCircle.speed;
        }
      }
    }
  }

  resolveCollisions(layout) {
    for (const circle of [...this.circles]) {
      for (const square of [...this.squares]) {
        const distance = square.place - circle.place;
        const hitDistance = layout.circleRadius + layout.squareHalf - 4 * layout.speedScale;
        if (circle.lane === square.lane && distance >= 0 && distance < hitDistance) {
          const outcome = divide(circle, square);
          if (outcome) {
            this.message = outcome;
            this.messageTimer = 2.4;
          }

          if (!circle.burst && !circle.grothendieck) {
            this.removeItem(this.squares, square);
            this.addScore(circle, layout);
            this.audio.playSfx("shot");
          }

          if (circle.burst || circle.clear || circle.grothendieck) {
            break;
          }
        }
      }

      if (circle.grothendieck) {
        this.handleGrothendieck(circle, layout);
        break;
      }

      if (circle.burst) {
        this.handleMiss(circle);
        break;
      }
    }
  }

  handleGrothendieck(circle, layout) {
    this.audio.stopMusic();
    this.audio.playSfx("bigExplosion");
    this.grothendieck = {
      trigger: circle,
      originals: this.circles.filter((candidate) => candidate !== circle),
      phase: "blast",
      timer: 0,
      index: 0,
    };
    this.comboCount = -30;
    this.message = "";
    this.messageTimer = 0;
  }

  handleMiss(circle) {
    const explanation = circle ? factorizationMessage(circle.number) : "";
    this.message = explanation ? `Miss!\n${explanation}` : "Miss!";
    this.messageTimer = 2;
    this.lives -= 1;
    this.audio.playSfx("explosion");
    this.freezeTimer = 2;
    this.clearAfterFreeze = true;
    this.pendingGameOver = this.lives <= 0;
  }

  clearAfterMiss() {
    this.circles = [];
    this.squares = [];
    this.scores = [];
    this.combo = 0;
    this.catchNumber = 0;
    this.catchWait = false;
    this.mouseShotReady = false;
    this.lane = 0;
    this.message = "";
    this.messageTimer = 0;
    this.clearAfterFreeze = false;
  }

  addScore(circle, layout) {
    this.combo += 1;
    this.comboCount = 0;
    const point = pointForCombo(this.combo);
    this.totalScore += point;
    this.roundScore += point;
    const x = layout.gameArea.x + circle.place;
    const y = this.laneCenter(layout, circle.lane) - layout.circleRadius * 0.75;
    this.scores.push(new ScoreFloat(point, x, y));
  }

  spawnCircles(dt) {
    if (this.circles.length < 2) {
      this.circles.push(this.randomCircle());
      this.cooltime1 = 0;
      this.cooltime2 = 0;
    }

    const frameMultiplier = dt * 30;
    if (this.mode === 1 || this.mode === 3) {
      const threshold = COMPLEX_COOLDOWN[this.level];
      const chance = Math.max(0, (this.cooltime1 - threshold) / 600) * frameMultiplier;
      if (Math.random() < chance) {
        this.circles.push(createCircle(1, this.level, this.numbers));
        this.cooltime1 = 0;
      }
    }

    if (this.mode === 2 || this.mode === 3) {
      const threshold = SPEED_COOLDOWN[this.level];
      const chance = Math.max(0, (this.cooltime2 - threshold) / 200) * frameMultiplier;
      if (Math.random() < chance) {
        this.circles.push(createCircle(2, this.level, this.numbers));
        this.cooltime2 = 0;
      }
    }
  }

  randomCircle() {
    if (this.mode === 3) {
      return createCircle(Math.random() < 0.5 ? 1 : 2, this.level, this.numbers);
    }
    return createCircle(this.mode, this.level, this.numbers);
  }

  fireSquare() {
    if (!this.lane || !this.catchNumber) {
      return;
    }
    const layout = this.getLayout();
    this.squares.push(new Square(this.catchNumber, this.lane, layout.gameArea.width));
    this.audio.playSfx(this.combo < 10 ? "beam" : "beamgun");
  }

  clearSquares() {
    this.squares = [];
    this.audio.playSfx("delete");
  }

  finishGame() {
    if (!this.active) {
      return;
    }
    this.active = false;
    this.stopAnimation();
    this.audio.stopMusic();
    this.callbacks.onEnd({
      score: this.totalScore,
      level: this.level,
      mode: this.mode,
      initialLevel: this.initialLevel,
    });
  }

  pointerDown(event) {
    if (!this.active) {
      return;
    }
    const point = this.canvasPoint(event);
    const layout = this.getLayout();
    this.mouseShotReady = false;
    this.dragNumber = 0;

    for (const button of layout.selectorButtons) {
      if (contains(button, point)) {
        this.catchNumber = button.number;
        this.catchWait = false;
        this.dragNumber = button.number;
        return;
      }
    }

    if (contains(layout.deleteHitArea ?? layout.deleteButton, point)) {
      this.clearSquares();
      return;
    }

    if (contains(layout.undoButton, point)) {
      this.undoPressed = true;
      return;
    }

    if (this.pointInGameArea(point, layout)) {
      this.mouseShotReady = true;
      this.lane = this.laneAt(point, layout);
    }
  }

  pointerMove(event) {
    if (!this.active) {
      return;
    }
    const point = this.canvasPoint(event);
    const layout = this.getLayout();
    if (this.dragNumber && this.pointInGameArea(point, layout)) {
      this.catchNumber = this.dragNumber;
      this.lane = this.laneAt(point, layout);
    } else if (!this.mouseShotReady) {
      this.lane = this.pointInGameArea(point, layout) ? this.laneAt(point, layout) : 0;
    }
    this.deleteHover = contains(layout.deleteHitArea ?? layout.deleteButton, point);
  }

  pointerUp(event) {
    if (!this.active) {
      return;
    }
    const point = this.canvasPoint(event);
    const layout = this.getLayout();
    if (this.undoPressed) {
      this.undoPressed = false;
      if (contains(layout.undoButton, point)) {
        this.audio.playSfx("cancel");
        this.finishGame();
        return;
      }
    }
    if (this.dragNumber) {
      if (this.pointInGameArea(point, layout)) {
        this.catchNumber = this.dragNumber;
        this.lane = this.laneAt(point, layout);
        this.fireSquare();
      }
      this.dragNumber = 0;
      this.mouseShotReady = false;
      return;
    }
    if (this.mouseShotReady && this.pointInGameArea(point, layout)) {
      this.lane = this.laneAt(point, layout);
      this.fireSquare();
    }
    this.mouseShotReady = false;
  }

  keyDown(event) {
    if (!this.active) {
      return;
    }
    if (this.pressedKeys.has(event.code)) {
      event.preventDefault();
      return;
    }
    this.pressedKeys.add(event.code);

    const handledKeys = [
      "ArrowUp",
      "ArrowDown",
      "Enter",
      "NumpadEnter",
      "Backspace",
      "Delete",
      "NumpadDecimal",
    ];
    if (handledKeys.includes(event.code)) {
      event.preventDefault();
    }

    if (event.code === "Digit2" || event.code === "Numpad2") {
      this.catchNumber = 2;
      this.catchWait = false;
    } else if (event.code === "Digit3" || event.code === "Numpad3") {
      this.catchNumber = this.catchWait ? 13 : 3;
      this.catchWait = false;
    } else if (event.code === "Digit5" || event.code === "Numpad5") {
      this.catchNumber = 5;
      this.catchWait = false;
    } else if (event.code === "Digit7" || event.code === "Numpad7") {
      this.catchNumber = 7;
      this.catchWait = false;
    } else if (event.code === "Digit1" || event.code === "Numpad1") {
      if (this.catchWait) {
        this.catchNumber = 11;
        this.catchWait = false;
      } else {
        this.catchNumber = 0;
        this.catchWait = true;
      }
    } else if (event.code === "Digit0" || event.code === "Numpad0") {
      this.catchNumber = 1;
      this.catchWait = false;
    } else if (event.code === "ArrowUp") {
      this.lane = { 0: 1, 1: 4, 2: 1, 3: 2, 4: 3 }[this.lane];
    } else if (event.code === "ArrowDown") {
      this.lane = { 0: 4, 1: 2, 2: 3, 3: 4, 4: 1 }[this.lane];
    } else if (event.code === "Enter" || event.code === "NumpadEnter") {
      this.fireSquare();
    } else if (event.code === "Backspace" || event.code === "Delete" || event.code === "NumpadDecimal") {
      this.clearSquares();
    } else if (event.code === "Escape") {
      this.audio.playSfx("cancel");
      this.finishGame();
    }
  }

  keyUp(event) {
    this.pressedKeys.delete(event.code);
  }

  canvasPoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.logicalWidth,
      y: ((event.clientY - rect.top) / rect.height) * this.logicalHeight,
    };
  }

  pointInGameArea(point, layout) {
    return contains(layout.gameArea, point);
  }

  laneAt(point, layout) {
    const lane = Math.floor((point.y - layout.gameArea.y) / layout.laneHeight) + 1;
    return Math.max(1, Math.min(4, lane));
  }

  laneCenter(layout, lane) {
    return layout.gameArea.y + layout.laneHeight * (lane - 0.5);
  }

  removeItem(items, item) {
    const index = items.indexOf(item);
    if (index !== -1) {
      items.splice(index, 1);
    }
  }

  draw() {
    render(this);
  }
}

function contains(rect, point) {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

