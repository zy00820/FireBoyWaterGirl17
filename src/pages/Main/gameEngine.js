// 游戏引擎 - 森林冰火人17
// 渲染只用 fillRect + fillStyle：BlueOS 最小 canvas 能力里这两个最稳
// arc / beginPath / moveTo / stroke / fillText 一律不用（实机可能不存在，一抛异常整个循环就死）

export const TILE = 26
export const CANVAS_W = 466
export const CANVAS_H = 260
export const MAP_W = 20
export const MAP_H = 10

const GRAVITY = 0.6
const MAX_FALL = 11
const JUMP_POWER = -8
const MOVE_SPEED = 3.2

const SOLID_CHARS = '#=LI'

/**
 * 把 canvas 元素包成"绝不会抛异常"的绘制上下文。
 * 优先 getContext('2d')，失败则直接用元素本身（部分固件把方法挂在元素上）。
 */
export function createSafeContext(el) {
  let raw = null
  if (el) {
    if (typeof el.getContext === 'function') {
      try {
        raw = el.getContext('2d')
      } catch (e) {
        raw = null
      }
    }
    if (!raw || typeof raw.fillRect !== 'function') {
      raw = typeof el.fillRect === 'function' ? el : null
    }
  }

  const ctx = {
    fillStyle: '#000000',
    ready: !!raw,
    mode: raw ? (raw === el ? 'element' : 'context') : 'none'
  }

  ctx.fillRect = function (x, y, w, h) {
    if (!raw) return
    try {
      raw.fillStyle = ctx.fillStyle
      raw.fillRect(x, y, w, h)
    } catch (e) {}
  }

  ctx.clearRect = function (x, y, w, h) {
    if (!raw) return
    try {
      if (typeof raw.clearRect === 'function') {
        raw.clearRect(x, y, w, h)
      } else {
        raw.fillStyle = '#000000'
        raw.fillRect(x, y, w, h)
      }
    } catch (e) {}
  }

  return ctx
}

class Player {
  constructor(type, tileX, tileY) {
    this.type = type
    this.width = TILE - 6
    this.height = TILE - 4
    this.x = tileX * TILE + 3
    this.y = tileY * TILE + TILE - this.height
    this.vx = 0
    this.vy = 0
    this.onGround = false
    this.alive = true
    this.reachedGoal = false
    this.bodyColor = type === 'fire' ? '#e8402a' : '#2a7fe8'
    this.headColor = type === 'fire' ? '#ff7a3d' : '#6fc4ff'
    this.eyeColor = type === 'fire' ? '#ffe14d' : '#ffffff'
  }

  update(map) {
    if (!this.alive || this.reachedGoal) return

    this.vy += GRAVITY
    if (this.vy > MAX_FALL) this.vy = MAX_FALL

    this.x += this.vx
    this.collideAxis(map, 'x')

    this.y += this.vy
    this.onGround = false
    this.collideAxis(map, 'y')

    if (this.x < 0) this.x = 0
    if (this.x > MAP_W * TILE - this.width) this.x = MAP_W * TILE - this.width
    if (this.y > MAP_H * TILE + 80) this.alive = false
  }

  collideAxis(map, axis) {
    const tiles = this.collidingTiles(map)
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i]
      if (SOLID_CHARS.indexOf(t.ch) < 0) continue
      if (axis === 'x') {
        if (this.vx > 0) this.x = t.tx * TILE - this.width
        else if (this.vx < 0) this.x = (t.tx + 1) * TILE
        this.vx = 0
      } else {
        if (this.vy > 0) {
          this.y = t.ty * TILE - this.height
          this.vy = 0
          this.onGround = true
        } else if (this.vy < 0) {
          this.y = (t.ty + 1) * TILE
          this.vy = 0
        }
      }
    }
  }

  collidingTiles(map) {
    const out = []
    const left = Math.floor(this.x / TILE)
    const right = Math.floor((this.x + this.width - 0.01) / TILE)
    const top = Math.floor(this.y / TILE)
    const bottom = Math.floor((this.y + this.height - 0.01) / TILE)

    for (let ty = top; ty <= bottom; ty++) {
      if (ty < 0 || ty >= map.length) continue
      const row = map[ty]
      for (let tx = left; tx <= right; tx++) {
        if (tx < 0 || tx >= row.length) continue
        out.push({ tx: tx, ty: ty, ch: row[tx] })
      }
    }
    return out
  }

  jump() {
    if (this.onGround) {
      this.vy = JUMP_POWER
      this.onGround = false
    }
  }

  moveLeft() { this.vx = -MOVE_SPEED }
  moveRight() { this.vx = MOVE_SPEED }
  stop() { this.vx = 0 }

  draw(ctx, camX) {
    const px = Math.round(this.x - camX)
    const py = Math.round(this.y)
    const w = this.width
    const h = this.height

    // 身体
    ctx.fillStyle = this.bodyColor
    ctx.fillRect(px + 1, py + h * 0.45, w - 2, h * 0.55)

    // 头
    ctx.fillStyle = this.headColor
    ctx.fillRect(px, py + 2, w, h * 0.5)

    // 眼睛
    ctx.fillStyle = this.eyeColor
    ctx.fillRect(px + 4, py + 8, 4, 5)
    ctx.fillRect(px + w - 8, py + 8, 4, 5)

    // 瞳孔
    ctx.fillStyle = '#101018'
    ctx.fillRect(px + 5, py + 9, 2, 3)
    ctx.fillRect(px + w - 7, py + 9, 2, 3)

    // 头顶火苗 / 水滴
    ctx.fillStyle = this.headColor
    if (this.type === 'fire') {
      ctx.fillRect(px + w / 2 - 3, py - 5, 6, 7)
      ctx.fillRect(px + w / 2 - 1, py - 9, 2, 6)
    } else {
      ctx.fillRect(px + w / 2 - 2, py - 6, 4, 8)
    }

    if (this.reachedGoal) {
      ctx.fillStyle = '#ffe14d'
      ctx.fillRect(px, py - 2, w, 2)
      ctx.fillRect(px, py + h, w, 2)
    }
  }
}

export class Game {
  constructor() {
    this.fireBoy = null
    this.waterGirl = null
    this.fireGoal = null
    this.waterGoal = null
    this.map = []
    this.level = null
    this.cameraX = 0
    this.crystals = []
    this.totalCrystals = 0
    this.collectedCrystals = 0
    this.gameState = 'playing'
    this.message = ''
    this.tick = 0
  }

  loadLevel(levelData) {
    this.level = levelData
    this.map = levelData.map.map(function (row) {
      let r = row
      while (r.length < MAP_W) r += '.'
      return r.slice(0, MAP_W).split('')
    })

    this.crystals = []
    this.collectedCrystals = 0
    this.gameState = 'playing'
    this.message = ''
    this.cameraX = 0
    this.tick = 0

    let fireStart = null
    let waterStart = null
    let fireGoal = null
    let waterGoal = null

    for (let y = 0; y < this.map.length; y++) {
      for (let x = 0; x < this.map[y].length; x++) {
        const ch = this.map[y][x]
        if (ch === 'P') {
          fireStart = { x: x, y: y }
          this.map[y][x] = '.'
        } else if (ch === 'Q') {
          waterStart = { x: x, y: y }
          this.map[y][x] = '.'
        } else if (ch === 'X') {
          fireGoal = { x: x, y: y }
          this.map[y][x] = '.'
        } else if (ch === 'Y') {
          waterGoal = { x: x, y: y }
          this.map[y][x] = '.'
        } else if (ch === 'C') {
          this.crystals.push({ x: x, y: y, collected: false })
          this.map[y][x] = '.'
        }
      }
    }

    // 关卡数据里没写终点时，在出生那一行靠中间找两个空地（避开出生点）
    const spots = this.findFreeSpots(
      fireStart ? fireStart.y : MAP_H - 3,
      fireStart ? fireStart.x : 1,
      waterStart ? waterStart.x : MAP_W - 2
    )
    if (!fireGoal) fireGoal = spots[0]
    if (!waterGoal) waterGoal = spots[1]

    this.fireGoal = fireGoal
    this.waterGoal = waterGoal
    this.totalCrystals = this.crystals.length

    if (!fireStart) fireStart = { x: 1, y: MAP_H - 3 }
    if (!waterStart) waterStart = { x: MAP_W - 2, y: MAP_H - 3 }
    this.fireBoy = new Player('fire', fireStart.x, fireStart.y)
    this.waterGirl = new Player('water', waterStart.x, waterStart.y)
  }

  findFreeSpots(groundY, fireX, waterX) {
    const result = []
    const rows = [groundY, groundY - 1, groundY + 1]
    const center = Math.floor(MAP_W / 2)

    for (let r = 0; r < rows.length && result.length < 2; r++) {
      const y = rows[r]
      const row = this.map[y]
      if (!row) continue

      for (let off = 0; off < MAP_W && result.length < 2; off++) {
        const candidates = off === 0 ? [center] : [center - off, center + off]
        for (let c = 0; c < candidates.length && result.length < 2; c++) {
          const x = candidates[c]
          if (x < 1 || x > MAP_W - 2) continue
          if (row[x] !== '.') continue
          if (Math.abs(x - fireX) <= 2 || Math.abs(x - waterX) <= 2) continue
          result.push({ x: x, y: y })
          break
        }
      }
    }

    while (result.length < 2) result.push({ x: center, y: groundY })
    return result
  }

  update() {
    if (this.gameState !== 'playing') return
    this.tick++

    if (this.fireBoy) this.fireBoy.update(this.map)
    if (this.waterGirl) this.waterGirl.update(this.map)

    this.checkHazards()
    this.checkCrystals()
    this.checkGoals()

    if ((this.fireBoy && !this.fireBoy.alive) || (this.waterGirl && !this.waterGirl.alive)) {
      this.gameState = 'lose'
      this.message = '挑战失败，点屏幕重来'
    }
  }

  checkHazards() {
    const self = this
    ;[this.fireBoy, this.waterGirl].forEach(function (p) {
      if (!p || !p.alive) return
      const tiles = p.collidingTiles(self.map)
      for (let i = 0; i < tiles.length; i++) {
        const ch = tiles[i].ch
        if (ch === 'G' || ch === 'S') {
          p.alive = false
          return
        }
        if (p.type === 'fire' && ch === 'W') {
          p.alive = false
          return
        }
        if (p.type === 'water' && ch === 'F') {
          p.alive = false
          return
        }
      }
    })
  }

  checkCrystals() {
    const players = []
    if (this.fireBoy && this.fireBoy.alive) players.push(this.fireBoy)
    if (this.waterGirl && this.waterGirl.alive) players.push(this.waterGirl)

    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i]
      if (c.collected) continue
      const cx = c.x * TILE + TILE / 2
      const cy = c.y * TILE + TILE / 2
      for (let j = 0; j < players.length; j++) {
        const p = players[j]
        const dx = cx - (p.x + p.width / 2)
        const dy = cy - (p.y + p.height / 2)
        if (dx * dx + dy * dy < TILE * TILE) {
          c.collected = true
          this.collectedCrystals++
          break
        }
      }
    }
  }

  checkGoals() {
    const at = function (p, g) {
      if (!p || !p.alive || p.reachedGoal || !g) return false
      const dx = g.x * TILE + TILE / 2 - (p.x + p.width / 2)
      const dy = g.y * TILE + TILE / 2 - (p.y + p.height / 2)
      if (dx * dx + dy * dy < TILE * TILE * 1.4) {
        p.reachedGoal = true
        return true
      }
      return false
    }
    at(this.fireBoy, this.fireGoal)
    at(this.waterGirl, this.waterGoal)

    if (this.fireBoy && this.waterGirl && this.fireBoy.reachedGoal && this.waterGirl.reachedGoal) {
      if (this.collectedCrystals >= this.totalCrystals) {
        this.gameState = 'win'
        this.message = '通关！点屏幕继续'
      } else {
        this.message = '还差 ' + (this.totalCrystals - this.collectedCrystals) + ' 颗水晶'
      }
    }
  }

  draw(ctx) {
    const camX = Math.round(this.cameraX)

    // 背景（整屏一次填充）
    ctx.fillStyle = '#0f1020'
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)

    // 地图
    for (let y = 0; y < this.map.length; y++) {
      const row = this.map[y]
      const py = y * TILE
      if (py > CANVAS_H) continue
      for (let x = 0; x < row.length; x++) {
        const ch = row[x]
        if (ch === '.') continue
        const px = x * TILE - camX
        if (px < -TILE || px > CANVAS_W) continue
        this.drawTile(ctx, ch, px, py)
      }
    }

    if (this.fireGoal) this.drawGoal(ctx, this.fireGoal, camX, '#ff5a3d')
    if (this.waterGoal) this.drawGoal(ctx, this.waterGoal, camX, '#4aa8ff')

    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i]
      if (!c.collected) this.drawCrystal(ctx, c, camX)
    }

    if (this.fireBoy) this.fireBoy.draw(ctx, camX)
    if (this.waterGirl) this.waterGirl.draw(ctx, camX)
  }

  drawTile(ctx, ch, px, py) {
    const t = TILE
    if (ch === '#') {
      ctx.fillStyle = '#46465c'
      ctx.fillRect(px, py, t, t)
      ctx.fillStyle = '#5f5f7a'
      ctx.fillRect(px + 1, py + 1, t - 2, 3)
    } else if (ch === '=') {
      ctx.fillStyle = '#7a5326'
      ctx.fillRect(px, py, t, t)
      ctx.fillStyle = '#a8783c'
      ctx.fillRect(px + 1, py + 1, t - 2, 4)
    } else if (ch === 'F') {
      ctx.fillStyle = '#e0451a'
      ctx.fillRect(px, py, t, t)
      ctx.fillStyle = '#ff8c1a'
      const wob = (this.tick % 12 < 6) ? 0 : 2
      ctx.fillRect(px, py + wob, t, 5)
    } else if (ch === 'W') {
      ctx.fillStyle = '#1a63c8'
      ctx.fillRect(px, py, t, t)
      ctx.fillStyle = '#3fa0ff'
      const wob = (this.tick % 14 < 7) ? 0 : 2
      ctx.fillRect(px, py + wob, t, 4)
    } else if (ch === 'G') {
      ctx.fillStyle = '#1f7a1f'
      ctx.fillRect(px, py, t, t)
      ctx.fillStyle = '#46c246'
      ctx.fillRect(px + 3, py + 3, t - 6, 4)
    } else if (ch === 'L') {
      ctx.fillStyle = '#c94a22'
      ctx.fillRect(px, py, t, t)
      ctx.fillStyle = '#ffa060'
      ctx.fillRect(px + 2, py + 2, t - 4, 5)
    } else if (ch === 'I') {
      ctx.fillStyle = '#5fa8d8'
      ctx.fillRect(px, py, t, t)
      ctx.fillStyle = '#cdeeff'
      ctx.fillRect(px + 2, py + 2, t - 4, 5)
    } else if (ch === 'S') {
      ctx.fillStyle = '#2a2a3a'
      ctx.fillRect(px, py + t - 5, t, 5)
      ctx.fillStyle = '#c0c0d0'
      ctx.fillRect(px + 4, py + t - 9, 4, 9)
      ctx.fillRect(px + t / 2 - 2, py + t - 12, 4, 12)
      ctx.fillRect(px + t - 8, py + t - 9, 4, 9)
    }
  }

  drawGoal(ctx, goal, camX, color) {
    const px = goal.x * TILE - camX
    const py = goal.y * TILE
    const pulse = (this.tick % 20 < 10) ? 0 : 2

    ctx.fillStyle = color
    ctx.fillRect(px + 2, py + 3, TILE - 4, TILE - 4)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(px + 4, py + 5 + pulse, TILE - 8, 3)
    ctx.fillStyle = color
    ctx.fillRect(px + TILE / 2 - 1, py - 6, 2, 10)
  }

  drawCrystal(ctx, c, camX) {
    const cx = c.x * TILE - camX + TILE / 2
    const cy = c.y * TILE + TILE / 2 + ((this.tick % 30 < 15) ? -1 : 1)

    // 用横条堆出菱形，只用 fillRect
    ctx.fillStyle = '#e64ce6'
    ctx.fillRect(cx - 2, cy - 9, 4, 18)
    ctx.fillRect(cx - 5, cy - 5, 10, 10)
    ctx.fillRect(cx - 8, cy - 2, 16, 4)
    ctx.fillStyle = '#ffb3ff'
    ctx.fillRect(cx - 2, cy - 4, 3, 8)
  }

  moveMap(delta) {
    const maxCam = Math.max(0, MAP_W * TILE - CANVAS_W)
    this.cameraX += delta * 6
    if (this.cameraX < 0) this.cameraX = 0
    if (this.cameraX > maxCam) this.cameraX = maxCam
  }

  hudText() {
    if (!this.level) return ''
    if (this.gameState === 'win') return this.level.name + ' · ' + this.message
    if (this.gameState === 'lose') return this.level.name + ' · ' + this.message
    let s = '第' + this.level.id + '关 ' + this.level.name + '  水晶 ' + this.collectedCrystals + '/' + this.totalCrystals
    if (this.message) s += '  ' + this.message
    return s
  }
}
