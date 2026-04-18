/**
 * pxl — 终端渲染模块
 * 在终端中渲染像素画布、调色板、状态栏
 */

'use strict';

const { rgbToBg, rgbToFg, RESET, rgbToHex } = require('./palette');

// 渲染用的常量
const CURSOR_CHAR = '█';
const EMPTY_CHAR = '·';
const PIXEL_CHAR = '██';

class Renderer {
  constructor(canvas, palette) {
    this.canvas = canvas;
    this.palette = palette;
    this.cursorX = 0;
    this.cursorY = 0;
    this.showGrid = true;
  }

  /**
   * 清屏
   */
  clearScreen() {
    process.stdout.write('\x1b[2J\x1b[H');
  }

  /**
   * 隐藏光标
   */
  hideCursor() {
    process.stdout.write('\x1b[?25l');
  }

  /**
   * 显示光标
   */
  showCursor() {
    process.stdout.write('\x1b[?25h');
  }

  /**
   * 移动光标到指定位置
   */
  moveCursor(row, col) {
    process.stdout.write(`\x1b[${row};${col}H`);
  }

  /**
   * 渲染完整界面
   */
  render(activeTool, currentColor, message = '') {
    this.clearScreen();

    const termWidth = process.stdout.columns || 80;
    const termHeight = process.stdout.rows || 24;

    // 计算画布在屏幕上的渲染区域
    const canvasDisplayWidth = Math.min(this.canvas.width * 2 + 2, termWidth - 20);
    const canvasDisplayHeight = Math.min(this.canvas.height + 4, termHeight - 10);

    // 标题
    this.moveCursor(1, 1);
    process.stdout.write(`\x1b[1m\x1b[35m🎨 pxl\x1b[0m \x1b[2m— terminal pixel art editor\x1b[0m`);

    // 画布渲染
    const startRow = 3;
    const startCol = 2;

    for (let y = 0; y < this.canvas.height && y < canvasDisplayHeight; y++) {
      this.moveCursor(startRow + y, startCol);
      for (let x = 0; x < this.canvas.width && (x * 2 + 2) < canvasDisplayWidth; x++) {
        const colorIdx = this.canvas.getPixel(x, y);
        const isCursor = (x === this.cursorX && y === this.cursorY);

        if (isCursor) {
          // 光标位置：反转显示
          if (colorIdx !== null && colorIdx < this.palette.length) {
            const [r, g, b] = this.palette[colorIdx];
            // 光标：白底彩字
            process.stdout.write(`\x1b[7m${rgbToFg(r, g, b)}██${RESET}`);
          } else {
            process.stdout.write(`\x1b[7m${CURSOR_CHAR}${CURSOR_CHAR}${RESET}`);
          }
        } else if (colorIdx !== null && colorIdx < this.palette.length) {
          const [r, g, b] = this.palette[colorIdx];
          process.stdout.write(`${rgbToBg(r, g, b)}  ${RESET}`);
        } else {
          // 空像素：暗色点
          process.stdout.write(`\x1b[90m${EMPTY_CHAR} ${RESET}`);
        }
      }
    }

    // 坐标信息（右侧）
    const infoCol = Math.min(this.canvas.width * 2 + 5, termWidth - 16);
    this.moveCursor(startRow, infoCol);
    process.stdout.write(`\x1b[1mPosition\x1b[0m`);
    this.moveCursor(startRow + 1, infoCol);
    process.stdout.write(`X: ${this.cursorX}  Y: ${this.cursorY}`);
    this.moveCursor(startRow + 2, infoCol);
    const pixelAtCursor = this.canvas.getPixel(this.cursorX, this.cursorY);
    process.stdout.write(`Color: ${pixelAtCursor !== null ? pixelAtCursor : 'empty'}`);

    // 调色板预览（右侧）
    const palStartRow = startRow + 5;
    this.moveCursor(palStartRow, infoCol);
    process.stdout.write(`\x1b[1mPalette\x1b[0m`);

    const colsPerRow = Math.min(8, Math.floor((termWidth - infoCol) / 4));
    for (let i = 0; i < this.palette.length; i++) {
      const row = Math.floor(i / colsPerRow);
      const col = i % colsPerRow;
      this.moveCursor(palStartRow + 1 + row, infoCol + col * 3);
      const [r, g, b] = this.palette[i];
      if (i === currentColor) {
        process.stdout.write(`\x1b[7m${rgbToBg(r, g, b)}  ${RESET}`);
      } else {
        process.stdout.write(`${rgbToBg(r, g, b)}  ${RESET}`);
      }
    }

    // 工具信息
    const toolRow = palStartRow + Math.ceil(this.palette.length / colsPerRow) + 2;
    this.moveCursor(toolRow, infoCol);
    process.stdout.write(`\x1b[1mTool:\x1b[0m ${activeTool}`);
    this.moveCursor(toolRow + 1, infoCol);
    const [cr, cg, cb] = this.palette[currentColor] || [255, 255, 255];
    process.stdout.write(`\x1b[1mColor:\x1b[0m ${rgbToHex(cr, cg, cb)}`);
    this.moveCursor(toolRow + 2, infoCol);
    process.stdout.write(`\x1b[1mSize:\x1b[0m ${this.canvas.width}x${this.canvas.height}`);
    this.moveCursor(toolRow + 3, infoCol);
    process.stdout.write(`\x1b[1mPixels:\x1b[0m ${this.canvas.getPixelCount()}`);

    // 状态栏（底部）
    const statusRow = Math.min(startRow + this.canvas.height + 2, termHeight - 2);
    this.moveCursor(statusRow, 1);

    if (message) {
      process.stdout.write(`\x1b[33m→ ${message}\x1b[0m`);
    } else {
      process.stdout.write(`\x1b[2m↑↓←→/hjkl Move │ Space Draw │ e Erase │ f Fill │ c Clear │ u Undo │ s Save │ q Quit\x1b[0m`);
    }

    // 快捷键提示（最底行）
    this.moveCursor(statusRow + 1, 1);
    process.stdout.write(`\x1b[2mTab Next color │ 0-9 Pick color │ l Line │ r Rect │ x Export PNG │ v Export SVG\x1b[0m`);
  }

  /**
   * 渲染静态预览（非交互模式）
   */
  renderStatic() {
    const lines = [];

    // 顶部边框
    lines.push('┌' + '─'.repeat(this.canvas.width * 2) + '┐');

    for (let y = 0; y < this.canvas.height; y++) {
      let line = '│';
      for (let x = 0; x < this.canvas.width; x++) {
        const colorIdx = this.canvas.getPixel(x, y);
        if (colorIdx !== null && colorIdx < this.palette.length) {
          const [r, g, b] = this.palette[colorIdx];
          line += `${rgbToBg(r, g, b)}  ${RESET}`;
        } else {
          line += '  ';
        }
      }
      line += '│';
      lines.push(line);
    }

    // 底部边框
    lines.push('└' + '─'.repeat(this.canvas.width * 2) + '┘');

    return lines.join('\n');
  }
}

module.exports = Renderer;
