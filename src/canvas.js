/**
 * pxl — 画布模块
 * 管理像素数据、绘图工具（铅笔、填充、橡皮擦）
 */

'use strict';

class Canvas {
  /**
   * @param {number} width  画布宽度（像素）
   * @param {number} height 画布高度（像素）
   */
  constructor(width = 32, height = 32) {
    this.width = width;
    this.height = height;
    // 每个像素存储颜色索引（null = 空/透明）
    this.pixels = Array.from({ length: height }, () => Array(width).fill(null));
    // 撤销栈
    this.undoStack = [];
    this.redoStack = [];
    this.maxUndo = 50;
  }

  /**
   * 保存当前状态到撤销栈
   */
  _saveUndo() {
    const snapshot = this.pixels.map(row => [...row]);
    this.undoStack.push(snapshot);
    if (this.undoStack.length > this.maxUndo) {
      this.undoStack.shift();
    }
    this.redoStack = []; // 新操作清空重做栈
  }

  /**
   * 撤销
   */
  undo() {
    if (this.undoStack.length === 0) return false;
    const current = this.pixels.map(row => [...row]);
    this.redoStack.push(current);
    this.pixels = this.undoStack.pop();
    return true;
  }

  /**
   * 重做
   */
  redo() {
    if (this.redoStack.length === 0) return false;
    const current = this.pixels.map(row => [...row]);
    this.undoStack.push(current);
    this.pixels = this.redoStack.pop();
    return true;
  }

  /**
   * 设置单个像素
   */
  setPixel(x, y, colorIndex) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    this.pixels[y][x] = colorIndex;
  }

  /**
   * 获取单个像素颜色
   */
  getPixel(x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return undefined;
    return this.pixels[y][x];
  }

  /**
   * 用铅笔绘制（带撤销）
   */
  draw(x, y, colorIndex) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    this._saveUndo();
    this.pixels[y][x] = colorIndex;
  }

  /**
   * 橡皮擦（带撤销）
   */
  erase(x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    if (this.pixels[y][x] === null) return;
    this._saveUndo();
    this.pixels[y][x] = null;
  }

  /**
   * 洪水填充（BFS 实现）
   */
  fill(startX, startY, newColorIndex) {
    if (startX < 0 || startX >= this.width || startY < 0 || startY >= this.height) return;
    const targetColor = this.pixels[startY][startX];
    if (targetColor === newColorIndex) return; // 颜色相同，不需要填充

    this._saveUndo();
    const queue = [[startX, startY]];
    const visited = new Set();
    visited.add(`${startX},${startY}`);

    while (queue.length > 0) {
      const [x, y] = queue.shift();
      this.pixels[y][x] = newColorIndex;

      // 四方向扩展
      const neighbors = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
      for (const [nx, ny] of neighbors) {
        if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) continue;
        const key = `${nx},${ny}`;
        if (visited.has(key)) continue;
        if (this.pixels[ny][nx] !== targetColor) continue;
        visited.add(key);
        queue.push([nx, ny]);
      }
    }
  }

  /**
   * 画线（Bresenham 算法）
   */
  line(x0, y0, x1, y1, colorIndex) {
    this._saveUndo();
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      this.setPixel(x0, y0, colorIndex);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }

  /**
   * 画矩形
   */
  rect(x0, y0, x1, y1, colorIndex, filled = false) {
    this._saveUndo();
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);

    if (filled) {
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          this.setPixel(x, y, colorIndex);
        }
      }
    } else {
      for (let x = minX; x <= maxX; x++) {
        this.setPixel(x, minY, colorIndex);
        this.setPixel(x, maxY, colorIndex);
      }
      for (let y = minY; y <= maxY; y++) {
        this.setPixel(minX, y, colorIndex);
        this.setPixel(maxX, y, colorIndex);
      }
    }
  }

  /**
   * 清空画布
   */
  clear() {
    this._saveUndo();
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        this.pixels[y][x] = null;
      }
    }
  }

  /**
   * 转为 JSON 可序列化对象
   */
  toJSON() {
    return {
      width: this.width,
      height: this.height,
      pixels: this.pixels,
    };
  }

  /**
   * 从 JSON 恢复
   */
  static fromJSON(data) {
    const canvas = new Canvas(data.width, data.height);
    canvas.pixels = data.pixels;
    return canvas;
  }

  /**
   * 统计已填充的像素数
   */
  getPixelCount() {
    let count = 0;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.pixels[y][x] !== null) count++;
      }
    }
    return count;
  }
}

module.exports = Canvas;
