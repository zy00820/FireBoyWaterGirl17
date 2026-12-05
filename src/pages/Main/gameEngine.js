// 游戏引擎 - 森林冰火人17
const TILE_SIZE = 22  // 格子大小(px) - 手表屏幕适配
const GRAVITY = 0.5
const JUMP_POWER = -8
const MOVE_SPEED = 2.5
const MAP_WIDTH = 20
const MAP_HEIGHT = 10

class Player {
  constructor(type, startX, startY) {
    this.type = type  // 'fire' 或 'water'
    this.x = startX * TILE_SIZE
    this.y = startY * TILE_SIZE
    this.width = TILE_SIZE - 4
    this.height = TILE_SIZE - 2
    this.vx = 0
    this.vy = 0
    this.onGround = false
    this.alive = true
    this.reachedGoal = false
    this.color = type === 'fire' ? '#ff4444' : '#4488ff'
    this.eyeColor = type === 'fire' ? '#ffff00' : '#ffffff'
  }

  update(map) {
    if (!this.alive || this.reachedGoal) return

    // 重力
    this.vy += GRAVITY
    if (this.vy > 12) this.vy = 12

    // 水平移动
    this.x += this.vx
    this.collideX(map)

    // 垂直移动
    this.y += this.vy
    this.onGround = false
    this.collideY(map)

    // 边界检查
    if (this.y > MAP_HEIGHT * TILE_SIZE + 50) {
      this.alive = false
    }
  }

  collideX(map) {
    const tiles = this.getCollidingTiles()
    for (const tile of tiles) {
      if (this.isSolid(tile.char)) {
        if (this.vx > 0) {
          this.x = tile.x * TILE_SIZE - this.width
        } else if (this.vx < 0) {
          this.x = (tile.x + 1) * TILE_SIZE
        }
        this.vx = 0
      }
    }
  }

  collideY(map) {
    const tiles = this.getCollidingTiles()
    for (const tile of tiles) {
      if (this.isSolid(tile.char)) {
        if (this.vy > 0) {
          this.y = tile.y * TILE_SIZE - this.height
          this.vy = 0
          this.onGround = true
        } else if (this.vy < 0) {
          this.y = (tile.y + 1) * TILE_SIZE
          this.vy = 0
        }
      }
    }
  }

  getCollidingTiles() {
    const tiles = []
    const left = Math.floor(this.x / TILE_SIZE)
    const right = Math.floor((this.x + this.width) / TILE_SIZE)
    const top = Math.floor(this.y / TILE_SIZE)
    const bottom = Math.floor((this.y + this.height) / TILE_SIZE)

    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        if (y >= 0 && y < MAP_HEIGHT && x >= 0 && x < MAP_WIDTH) {
          tiles.push({ x, y, char: map[y][x] })
        }
      }
    }
    return tiles
  }

  isSolid(char) {
    return char === '#' || char === '=' || char === 'L' || char === 'I'
  }

  jump() {
    if (this.onGround) {
      this.vy = JUMP_POWER
      this.onGround = false
    }
  }

  moveLeft() {
    this.vx = -MOVE_SPEED
  }

  moveRight() {
    this.vx = MOVE_SPEED
  }

  stop() {
    this.vx = 0
  }

  draw(ctx, offsetX, offsetY) {
    if (!this.alive) return

    const px = this.x - offsetX
    const py = this.y - offsetY

    // 身体 (用 fillRect 替代 roundRect 以兼容 BlueOS)
    ctx.fillStyle = this.color
    ctx.fillRect(px + 2, py + 4, this.width - 4, this.height - 4)

    // 头部
    ctx.fillStyle = this.color
    ctx.beginPath()
    ctx.arc(px + this.width / 2, py + 4, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(px + this.width / 2 - 6, py + 4, 12, 6)

    // 眼睛
    ctx.fillStyle = this.eyeColor
    ctx.beginPath()
    ctx.arc(px + this.width / 2 - 2, py + 3, 2, 0, Math.PI * 2)
    ctx.arc(px + this.width / 2 + 3, py + 3, 2, 0, Math.PI * 2)
    ctx.fill()

    // 瞳孔
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.arc(px + this.width / 2 - 2, py + 3, 1, 0, Math.PI * 2)
    ctx.arc(px + this.width / 2 + 3, py + 3, 1, 0, Math.PI * 2)
    ctx.fill()

    if (this.reachedGoal) {
      // 胜利光环
      ctx.strokeStyle = '#ffff00'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(px + this.width / 2, py + this.height / 2, this.width, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
}

class Game {
  constructor() {
    this.fireBoy = null
    this.waterGirl = null
    this.map = []
    this.level = null
    this.cameraX = 0
    this.cameraY = 0
    this.crystals = []
    this.totalCrystals = 0
    this.collectedCrystals = 0
    this.gameState = 'playing'  // playing, win, lose
    this.message = ''
    this.animationFrame = 0
  }

  loadLevel(levelData) {
    this.level = levelData
    this.map = levelData.map.map(row => row.split(''))
    this.crystals = []
    this.collectedCrystals = 0
    this.gameState = 'playing'
    this.message = ''
    this.cameraX = 0
    this.cameraY = 0

    let fireStart = null
    let waterStart = null
    let fireGoal = null
    let waterGoal = null

    for (let y = 0; y < this.map.length; y++) {
      for (let x = 0; x < this.map[y].length; x++) {
        const char = this.map[y][x]
        if (char === 'P') {
          fireStart = { x, y }
          this.map[y][x] = '.'
        } else if (char === 'Q') {
          waterStart = { x, y }
          this.map[y][x] = '.'
        } else if (char === 'X') {
          fireGoal = { x, y }
        } else if (char === 'Y') {
          waterGoal = { x, y }
        } else if (char === 'C') {
          this.crystals.push({ x, y, collected: false })
        }
      }
    }

    this.totalCrystals = this.crystals.length

    if (fireStart) {
      this.fireBoy = new Player('fire', fireStart.x, fireStart.y)
    }
    if (waterStart) {
      this.waterGirl = new Player('water', waterStart.x, waterStart.y)
    }

    this.fireGoal = fireGoal
    this.waterGoal = waterGoal
  }

  update() {
    if (this.gameState !== 'playing') return

    this.animationFrame++

    this.fireBoy && this.fireBoy.update(this.map)
    this.waterGirl && this.waterGirl.update(this.map)

    // 检查危险区域
    this.checkHazards()

    // 收集水晶
    this.checkCrystals()

    // 检查胜利条件
    this.checkGoals()

    // 失败检查
    if ((this.fireBoy && !this.fireBoy.alive) || (this.waterGirl && !this.waterGirl.alive)) {
      this.gameState = 'lose'
      this.message = '挑战失败!'
    }
  }

  checkHazards() {
    const checkPlayer = (player) => {
      if (!player || !player.alive) return

      const tiles = player.getCollidingTiles()
      for (const tile of tiles) {
        const char = tile.char
        // 火男孩不能碰水和绿色粘液
        if (player.type === 'fire') {
          if (char === 'W' || char === 'G' || char === 'S') {
            player.alive = false
          }
          // 火男孩可以站在岩浆上
        }
        // 水女孩不能碰火/岩浆和绿色粘液
        if (player.type === 'water') {
          if (char === 'F' || char === 'G' || char === 'S') {
            player.alive = false
          }
        }
      }
    }

    checkPlayer(this.fireBoy)
    checkPlayer(this.waterGirl)
  }

  checkCrystals() {
    const players = [this.fireBoy, this.waterGirl].filter(p => p && p.alive)

    for (const crystal of this.crystals) {
      if (crystal.collected) continue

      for (const player of players) {
        const cx = crystal.x * TILE_SIZE + TILE_SIZE / 2
        const cy = crystal.y * TILE_SIZE + TILE_SIZE / 2
        const px = player.x + player.width / 2
        const py = player.y + player.height / 2

        const dist = Math.sqrt((cx - px) ** 2 + (cy - py) ** 2)
        if (dist < TILE_SIZE) {
          crystal.collected = true
          this.collectedCrystals++
          break
        }
      }
    }
  }

  checkGoals() {
    const checkGoal = (player, goal) => {
      if (!player || !player.alive || player.reachedGoal || !goal) return false

      const px = player.x + player.width / 2
      const py = player.y + player.height / 2
      const gx = goal.x * TILE_SIZE + TILE_SIZE / 2
      const gy = goal.y * TILE_SIZE + TILE_SIZE / 2

      const dist = Math.sqrt((gx - px) ** 2 + (gy - py) ** 2)
      if (dist < TILE_SIZE * 1.2) {
        player.reachedGoal = true
        return true
      }
      return false
    }

    const fireReached = checkGoal(this.fireBoy, this.fireGoal)
    const waterReached = checkGoal(this.waterGirl, this.waterGoal)

    if (this.fireBoy && this.waterGirl && this.fireBoy.reachedGoal && this.waterGirl.reachedGoal) {
      this.gameState = 'win'
      this.message = '通关成功!'
    }
  }

  draw(ctx, canvasWidth, canvasHeight) {
    // 清屏
    ctx.fillStyle = '#1a1a2e'
    ctx.fillRect(0, 0, canvasWidth, canvasHeight)

    // 计算相机位置 - 居中显示或跟随
    const mapPixelWidth = MAP_WIDTH * TILE_SIZE
    const mapPixelHeight = MAP_HEIGHT * TILE_SIZE
    const maxCameraX = Math.max(0, mapPixelWidth - canvasWidth)
    const maxCameraY = Math.max(0, mapPixelHeight - canvasHeight)

    this.cameraX = Math.min(this.cameraX, maxCameraX)
    this.cameraY = Math.min(this.cameraY, maxCameraY)
    this.cameraX = Math.max(0, this.cameraX)
    this.cameraY = Math.max(0, this.cameraY)

    // 绘制地图
    for (let y = 0; y < this.map.length; y++) {
      for (let x = 0; x < this.map[y].length; x++) {
        const char = this.map[y][x]
        const px = x * TILE_SIZE - this.cameraX
        const py = y * TILE_SIZE - this.cameraY

        // 只绘制可见区域
        if (px < -TILE_SIZE || px > canvasWidth || py < -TILE_SIZE || py > canvasHeight) continue

        this.drawTile(ctx, char, px, py)
      }
    }

    // 绘制终点
    if (this.fireGoal) {
      this.drawGoal(ctx, this.fireGoal.x * TILE_SIZE - this.cameraX, this.fireGoal.y * TILE_SIZE - this.cameraY, 'fire')
    }
    if (this.waterGoal) {
      this.drawGoal(ctx, this.waterGoal.x * TILE_SIZE - this.cameraX, this.waterGoal.y * TILE_SIZE - this.cameraY, 'water')
    }

    // 绘制水晶
    for (const crystal of this.crystals) {
      if (!crystal.collected) {
        this.drawCrystal(ctx, crystal.x * TILE_SIZE - this.cameraX, crystal.y * TILE_SIZE - this.cameraY)
      }
    }

    // 绘制玩家
    this.fireBoy && this.fireBoy.draw(ctx, this.cameraX, this.cameraY)
    this.waterGirl && this.waterGirl.draw(ctx, this.cameraX, this.cameraY)

    // 绘制UI
    this.drawUI(ctx, canvasWidth, canvasHeight)

    // 绘制游戏结束信息
    if (this.gameState !== 'playing') {
      this.drawGameState(ctx, canvasWidth, canvasHeight)
    }
  }

  drawTile(ctx, char, px, py) {
    const t = TILE_SIZE

    switch (char) {
      case '#':
        // 石墙
        ctx.fillStyle = '#555566'
        ctx.fillRect(px, py, t, t)
        ctx.fillStyle = '#777788'
        ctx.fillRect(px + 1, py + 1, t - 2, 2)
        ctx.fillStyle = '#333344'
        ctx.fillRect(px, py + t - 2, t, 2)
        break
      case '=':
        // 普通平台
        ctx.fillStyle = '#6b4423'
        ctx.fillRect(px, py, t, t)
        ctx.fillStyle = '#8b6333'
        ctx.fillRect(px + 1, py + 1, t - 2, 3)
        ctx.fillStyle = '#4a2f18'
        ctx.fillRect(px, py + t - 2, t, 2)
        break
      case 'F':
        // 岩浆
        ctx.fillStyle = '#ff4500'
        ctx.fillRect(px, py, t, t)
        ctx.fillStyle = '#ff6600'
        const wave1 = Math.sin(this.animationFrame * 0.1 + px * 0.1) * 2
        ctx.fillRect(px, py + wave1, t, 4)
        ctx.fillStyle = '#ffaa00'
        ctx.fillRect(px + 2, py + 2 + wave1, 3, 2)
        break
      case 'W':
        // 水
        ctx.fillStyle = '#1e90ff'
        ctx.fillRect(px, py, t, t)
        ctx.fillStyle = '#4169e1'
        const wave2 = Math.sin(this.animationFrame * 0.08 + px * 0.15) * 2
        ctx.fillRect(px, py + wave2, t, 3)
        ctx.fillStyle = '#87ceeb'
        ctx.fillRect(px + 2, py + 1 + wave2, 4, 2)
        break
      case 'G':
        // 绿色粘液
        ctx.fillStyle = '#228b22'
        ctx.fillRect(px, py, t, t)
        ctx.fillStyle = '#32cd32'
        ctx.beginPath()
        ctx.arc(px + t / 2, py + t / 2, 4, 0, Math.PI * 2)
        ctx.fill()
        break
      case 'L':
        // 火石块(火男孩可站)
        ctx.fillStyle = '#ff6347'
        ctx.fillRect(px, py, t, t)
        ctx.fillStyle = '#ffaa66'
        ctx.fillRect(px + 1, py + 1, t - 2, 3)
        break
      case 'I':
        // 冰石块(水女孩可站)
        ctx.fillStyle = '#87ceeb'
        ctx.fillRect(px, py, t, t)
        ctx.fillStyle = '#b0e0e6'
        ctx.fillRect(px + 1, py + 1, t - 2, 3)
        break
      case 'S':
        // 尖刺
        ctx.fillStyle = '#333'
        ctx.fillRect(px, py + t - 4, t, 4)
        ctx.fillStyle = '#aaa'
        for (let i = 0; i < 3; i++) {
          ctx.beginPath()
          ctx.moveTo(px + i * (t / 3), py + t)
          ctx.lineTo(px + i * (t / 3) + t / 6, py + 4)
          ctx.lineTo(px + (i + 1) * (t / 3), py + t)
          ctx.fill()
        }
        break
      default:
        // 背景
        break
    }
  }

  drawCrystal(ctx, px, py) {
    const t = TILE_SIZE
    const cx = px + t / 2
    const cy = py + t / 2 + Math.sin(this.animationFrame * 0.1) * 2

    ctx.fillStyle = '#ff00ff'
    ctx.beginPath()
    ctx.moveTo(cx, cy - 8)
    ctx.lineTo(cx + 6, cy)
    ctx.lineTo(cx, cy + 8)
    ctx.lineTo(cx - 6, cy)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#ff88ff'
    ctx.beginPath()
    ctx.moveTo(cx, cy - 6)
    ctx.lineTo(cx + 3, cy - 2)
    ctx.lineTo(cx, cy + 2)
    ctx.lineTo(cx - 3, cy - 2)
    ctx.closePath()
    ctx.fill()

    // 光晕
    ctx.strokeStyle = 'rgba(255,0,255,0.3)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(cx, cy, 10 + Math.sin(this.animationFrame * 0.15) * 2, 0, Math.PI * 2)
    ctx.stroke()
  }

  drawGoal(ctx, px, py, type) {
    const t = TILE_SIZE
    const color = type === 'fire' ? '#ff4444' : '#4488ff'
    const cx = px + t / 2
    const cy = py + t / 2

    // 光环动画
    const pulse = Math.sin(this.animationFrame * 0.1) * 2
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy, 10 + pulse, 0, Math.PI * 2)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(255,255,255,0.5)'
    ctx.beginPath()
    ctx.arc(cx, cy, 12 + pulse * 1.5, 0, Math.PI * 2)
    ctx.stroke()

    // 旗帜
    ctx.fillStyle = color
    ctx.fillRect(cx - 1, cy - 8, 2, 16)
    ctx.beginPath()
    ctx.moveTo(cx + 1, cy - 8)
    ctx.lineTo(cx + 8, cy - 4)
    ctx.lineTo(cx + 1, cy)
    ctx.closePath()
    ctx.fill()
  }

  drawUI(ctx, canvasWidth, canvasHeight) {
    // 关卡信息
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 12px sans-serif'
    ctx.fillText(`第${this.level.id}关 ${this.level.name}`, 8, 16)

    // 水晶计数
    ctx.fillStyle = '#ff00ff'
    ctx.font = '10px sans-serif'
    ctx.fillText(`水晶: ${this.collectedCrystals}/${this.totalCrystals}`, 8, 30)

    // 玩家状态
    if (this.fireBoy) {
      ctx.fillStyle = this.fireBoy.alive ? '#ff6666' : '#666666'
      ctx.fillText(`🔥${this.fireBoy.reachedGoal ? '✓' : ''}`, canvasWidth - 60, 16)
    }
    if (this.waterGirl) {
      ctx.fillStyle = this.waterGirl.alive ? '#6699ff' : '#666666'
      ctx.fillText(`💧${this.waterGirl.reachedGoal ? '✓' : ''}`, canvasWidth - 30, 16)
    }
  }

  drawGameState(ctx, canvasWidth, canvasHeight) {
    // 半透明遮罩
    ctx.fillStyle = 'rgba(0,0,0,0.7)'
    ctx.fillRect(0, 0, canvasWidth, canvasHeight)

    // 文字
    ctx.fillStyle = this.gameState === 'win' ? '#ffff00' : '#ff4444'
    ctx.font = 'bold 24px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(this.message, canvasWidth / 2, canvasHeight / 2 - 10)

    ctx.fillStyle = '#ffffff'
    ctx.font = '12px sans-serif'
    ctx.fillText('点击屏幕继续', canvasWidth / 2, canvasHeight / 2 + 15)
    ctx.textAlign = 'start'
  }

  moveMap(delta) {
    // 表冠控制地图滑动
    this.cameraX -= delta * 15
    this.cameraX = Math.max(0, this.cameraX)
  }
}

export { Game, Player, TILE_SIZE, GRAVITY, JUMP_POWER, MOVE_SPEED, MAP_WIDTH, MAP_HEIGHT }
