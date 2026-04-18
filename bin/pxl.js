#!/usr/bin/env node
/**
 * pxl — 终端像素画编辑器
 * 交互式绘制像素画，支持导出 PNG / SVG / ANSI
 *
 * 用法:
 *   pxl                启动 32×32 画布
 *   pxl -W 16 -H 16   自定义画布大小
 *   pxl --demo         加载示例画
 *   pxl --palette pico8   选择调色板
 */

'use strict';

const fs = require('fs');
const path = require('path');
const Canvas = require('../src/canvas');
const Renderer = require('../src/renderer');
const { exportCanvas } = require('../src/export');
const { PALETTES } = require('../src/palette');

// ============ 参数解析 ============

function parseArgs(argv) {
  const args = {
    width: 32,
    height: 32,
    palette: 'default',
    file: null,
    demo: false,
    exportFormat: null,
    exportFile: null,
    scale: 8,
    help: false,
  };

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case '-W':
      case '--width':
        args.width = Math.max(4, Math.min(128, parseInt(argv[++i], 10) || 32));
        break;
      case '-H':
      case '--height':
        args.height = Math.max(4, Math.min(64, parseInt(argv[++i], 10) || 32));
        break;
      case '-p':
      case '--palette':
        args.palette = argv[++i];
        break;
      case '-f':
      case '--file':
        args.file = argv[++i];
        break;
      case '-s':
      case '--scale':
        args.scale = Math.max(1, parseInt(argv[++i], 10) || 8);
        break;
      case '--demo':
        args.demo = true;
        break;
      case '-x':
      case '--export':
        args.exportFormat = argv[++i];
        break;
      case '-o':
      case '--output':
        args.exportFile = argv[++i];
        break;
      case '-h':
      case '--help':
        args.help = true;
        break;
    }
  }

  return args;
}

function showHelp() {
  console.log(`
\x1b[1m\x1b[35m🎨 pxl\x1b[0m \x1b[2m— terminal pixel art editor\x1b[0m

\x1b[1mUsage:\x1b[0m
  pxl [options]

\x1b[1mOptions:\x1b[0m
  -W, --width <n>      Canvas width  (4-128, default 32)
  -H, --height <n>     Canvas height (4-64, default 32)
  -p, --palette <name> Palette: default, pico8, extended
  -f, --file <path>    Load a .json project file
  -s, --scale <n>      PNG export scale (default 8)
  --demo               Load demo artwork
  -x, --export <fmt>   Export format: png, svg, ansi, json
  -o, --output <path>  Output file path
  -h, --help           Show this help

\x1b[1mControls:\x1b[0m
  ↑↓←→ / hjkl     Move cursor
  Space / Enter    Draw pixel
  e / x            Erase
  f                Flood fill
  l                Line mode
  r                Rectangle mode
  Tab              Next color
  0-9              Pick color by index
  c                Clear canvas
  u                Undo
  Ctrl+Z           Undo
  Ctrl+R           Redo
  s                Save as PNG
  v                Save as SVG
  j                Save as JSON (project file)
  t                Save as ANSI text
  q / Ctrl+C / Esc Quit
`);
}

// ============ 示例画 ============

function createDemoCanvas() {
  const canvas = new Canvas(16, 16);

  // 画一个小心形图案（像素风格）
  // 心形的像素数据 (16x16)
  const heart = [
    '................',
    '..xx....xx......',
    '.xxxx..xxxx.....',
    '.xxxxxxxxxx.....',
    '.xxxxxxxxxx.....',
    '..xxxxxxxx......',
    '...xxxxxx.......',
    '....xxxx........',
    '.....xx.........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ];

  // 颜色: 红色=9
  for (let y = 0; y < heart.length && y < 16; y++) {
    for (let x = 0; x < heart[y].length && x < 16; x++) {
      if (heart[y][x] === 'x') {
        canvas.setPixel(x, y, 9);
      }
    }
  }

  return canvas;
}

// ============ 交互式编辑器 ============

class Editor {
  constructor(canvas, palette, options) {
    this.canvas = canvas;
    this.palette = palette;
    this.renderer = new Renderer(canvas, palette);
    this.currentColor = 8; // 默认红色
    this.tool = 'pencil'; // pencil, eraser, fill, line, rect
    this.running = false;
    this.message = '';
    this.messageTimer = null;
    this.scale = options.scale || 8;

    // 画线/画矩形的起点
    this.lineStart = null;

    // 绘制中标记（鼠标按住拖拽）
    this.drawing = false;
  }

  /**
   * 显示临时消息
   */
  showMsg(msg, duration = 2000) {
    this.message = msg;
    if (this.messageTimer) clearTimeout(this.messageTimer);
    this.messageTimer = setTimeout(() => {
      this.message = '';
      if (this.running) this.refresh();
    }, duration);
  }

  /**
   * 刷新渲染
   */
  refresh() {
    this.renderer.render(this.tool, this.currentColor, this.message);
  }

  /**
   * 保存文件
   */
  saveFile(format, filename) {
    try {
      const outputPath = filename || `pixel-art-${Date.now()}`;
      const result = exportCanvas(this.canvas, this.palette, format, outputPath, this.scale);
      this.showMsg(`✅ Saved: ${result}`);
    } catch (err) {
      this.showMsg(`❌ Save failed: ${err.message}`);
    }
  }

  /**
   * 处理按键输入
   */
  handleKey(key) {
    const r = this.renderer;

    // Escape 键
    if (key === '\x1b' || key === 'q') {
      this.stop();
      return;
    }

    // Ctrl+C
    if (key === '\x03') {
      this.stop();
      return;
    }

    // Ctrl+Z (撤销)
    if (key === '\x1a') {
      if (this.canvas.undo()) {
        this.showMsg('↩ Undo');
      }
      this.refresh();
      return;
    }

    // Ctrl+R (重做)
    if (key === '\x12') {
      if (this.canvas.redo()) {
        this.showMsg('↪ Redo');
      }
      this.refresh();
      return;
    }

    // 方向键解析 (ESC [ A/B/C/D)
    if (key === '\x1b[A' || key === 'k') { // 上
      r.cursorY = Math.max(0, r.cursorY - 1);
      if (this.drawing && this.tool === 'pencil') {
        this.canvas.setPixel(r.cursorX, r.cursorY, this.currentColor);
      }
      this.refresh();
      return;
    }
    if (key === '\x1b[B' || key === 'j') { // 下
      r.cursorY = Math.min(this.canvas.height - 1, r.cursorY + 1);
      if (this.drawing && this.tool === 'pencil') {
        this.canvas.setPixel(r.cursorX, r.cursorY, this.currentColor);
      }
      this.refresh();
      return;
    }
    if (key === '\x1b[D' || key === 'h') { // 左
      r.cursorX = Math.max(0, r.cursorX - 1);
      if (this.drawing && this.tool === 'pencil') {
        this.canvas.setPixel(r.cursorX, r.cursorY, this.currentColor);
      }
      this.refresh();
      return;
    }
    if (key === '\x1b[C' || key === 'l' && !this.drawing) { // 右（非画线模式）
      r.cursorX = Math.min(this.canvas.width - 1, r.cursorX + 1);
      if (this.drawing && this.tool === 'pencil') {
        this.canvas.setPixel(r.cursorX, r.cursorY, this.currentColor);
      }
      this.refresh();
      return;
    }

    // 空格/回车 = 绘制
    if (key === ' ' || key === '\r' || key === '\n') {
      if (this.tool === 'pencil') {
        this.canvas.draw(r.cursorX, r.cursorY, this.currentColor);
      } else if (this.tool === 'eraser') {
        this.canvas.erase(r.cursorX, r.cursorY);
      } else if (this.tool === 'fill') {
        this.canvas.fill(r.cursorX, r.cursorY, this.currentColor);
        this.showMsg('🪣 Filled!');
      } else if (this.tool === 'line') {
        if (!this.lineStart) {
          this.lineStart = { x: r.cursorX, y: r.cursorY };
          this.showMsg('📏 Line start set. Move and press Space for end.');
        } else {
          this.canvas.line(this.lineStart.x, this.lineStart.y, r.cursorX, r.cursorY, this.currentColor);
          this.lineStart = null;
          this.showMsg('📏 Line drawn!');
        }
      } else if (this.tool === 'rect') {
        if (!this.lineStart) {
          this.lineStart = { x: r.cursorX, y: r.cursorY };
          this.showMsg('📐 Rect start set. Move and press Space for end.');
        } else {
          this.canvas.rect(this.lineStart.x, this.lineStart.y, r.cursorX, r.cursorY, this.currentColor);
          this.lineStart = null;
          this.showMsg('📐 Rect drawn!');
        }
      }
      this.refresh();
      return;
    }

    // Tab = 下一个颜色
    if (key === '\t') {
      this.currentColor = (this.currentColor + 1) % this.palette.length;
      this.showMsg(`🎨 Color ${this.currentColor}`);
      this.refresh();
      return;
    }

    // 数字键 0-9 = 选择颜色
    if (key >= '0' && key <= '9') {
      const idx = parseInt(key, 10);
      if (idx < this.palette.length) {
        this.currentColor = idx;
        this.showMsg(`🎨 Color ${idx}`);
      } else {
        this.showMsg(`⚠️ Color ${idx} not in palette`);
      }
      this.refresh();
      return;
    }

    // 工具切换
    switch (key) {
      case 'e': // 橡皮擦
      case 'x':
        this.tool = 'eraser';
        this.lineStart = null;
        this.showMsg('🧹 Eraser');
        this.refresh();
        return;
      case 'f': // 填充
        this.tool = 'fill';
        this.lineStart = null;
        this.showMsg('🪣 Fill tool');
        this.refresh();
        return;
      case 'p': // 铅笔（默认工具）
        this.tool = 'pencil';
        this.lineStart = null;
        this.showMsg('✏️ Pencil');
        this.refresh();
        return;
      case 'r': // 矩形
        this.tool = 'rect';
        this.lineStart = null;
        this.showMsg('📐 Rectangle tool');
        this.refresh();
        return;
      case 'L': // 画线（大写 L）
        this.tool = 'line';
        this.lineStart = null;
        this.showMsg('📏 Line tool');
        this.refresh();
        return;
      case 'c': // 清空
        this.canvas.clear();
        this.showMsg('🗑️ Canvas cleared');
        this.refresh();
        return;
      case 'u': // 撤销
        if (this.canvas.undo()) {
          this.showMsg('↩ Undo');
        } else {
          this.showMsg('⚠️ Nothing to undo');
        }
        this.refresh();
        return;
      case 'R': // 重做
        if (this.canvas.redo()) {
          this.showMsg('↪ Redo');
        } else {
          this.showMsg('⚠️ Nothing to redo');
        }
        this.refresh();
        return;
      case 's': // 保存 PNG
        this.saveFile('png');
        this.refresh();
        return;
      case 'v': // 保存 SVG
        this.saveFile('svg');
        this.refresh();
        return;
      case 't': // 保存 ANSI
        this.saveFile('ansi');
        this.refresh();
        return;
      case 'j': // 保存 JSON
        this.saveFile('json');
        this.refresh();
        return;
      case 'g': // 切换网格
        this.showMsg('Grid toggle (visual only)');
        this.refresh();
        return;
    }
  }

  /**
   * 启动编辑器
   */
  start() {
    this.running = true;

    // 设置终端为原始模式
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
    }
    process.stdin.resume();
    process.stdin.setEncoding('utf-8');

    // 按键缓冲（处理多字节序列）
    let buffer = '';
    let escapeTimer = null;

    process.stdin.on('data', (data) => {
      buffer += data;

      // 处理 ESC 序列
      if (buffer.includes('\x1b') && buffer.length < 3) {
        if (escapeTimer) clearTimeout(escapeTimer);
        escapeTimer = setTimeout(() => {
          // 超时，当作单个 ESC 键
          this.handleKey(buffer);
          buffer = '';
        }, 50);
        return;
      }

      if (escapeTimer) {
        clearTimeout(escapeTimer);
        escapeTimer = null;
      }

      this.handleKey(buffer);
      buffer = '';
    });

    process.stdin.on('end', () => {
      this.stop();
    });

    // 渲染初始画面
    this.renderer.hideCursor();
    this.showMsg('🎨 Welcome to pxl! Press h for help.', 3000);
    this.refresh();
  }

  /**
   * 停止编辑器
   */
  stop() {
    this.running = false;
    this.renderer.showCursor();
    this.renderer.clearScreen();

    // 渲染最终静态预览
    console.log(this.renderer.renderStatic());
    console.log(`\n\x1b[2mCanvas: ${this.canvas.width}x${this.canvas.height} | Pixels: ${this.canvas.getPixelCount()}\x1b[0m`);
    console.log('\x1b[32m👋 Thanks for using pxl!\x1b[0m\n');

    process.exit(0);
  }
}

// ============ 非交互式导出模式 ============

function exportMode(args) {
  const palette = PALETTES[args.palette] || PALETTES.default;
  let canvas;

  if (args.file) {
    const data = JSON.parse(fs.readFileSync(args.file, 'utf-8'));
    canvas = Canvas.fromJSON(data);
  } else if (args.demo) {
    canvas = createDemoCanvas();
  } else {
    console.error('Error: --export requires --file or --demo');
    process.exit(1);
  }

  const outputPath = args.exportFile || `pixel-art-${Date.now()}`;
  const result = exportCanvas(canvas, palette, args.exportFormat, outputPath, args.scale);
  console.log(`✅ Exported: ${result}`);
}

// ============ 主入口 ============

function main() {
  const args = parseArgs(process.argv);

  if (args.help) {
    showHelp();
    return;
  }

  // 非交互式导出
  if (args.exportFormat) {
    exportMode(args);
    return;
  }

  const palette = PALETTES[args.palette] || PALETTES.default;

  // 加载画布
  let canvas;
  if (args.file) {
    const data = JSON.parse(fs.readFileSync(args.file, 'utf-8'));
    canvas = Canvas.fromJSON(data);
  } else if (args.demo) {
    canvas = createDemoCanvas();
  } else {
    canvas = new Canvas(args.width, args.height);
  }

  // 启动交互式编辑器
  const editor = new Editor(canvas, palette, args);
  editor.start();
}

// 导出供外部使用
module.exports = { Editor, Canvas, parseArgs, createDemoCanvas };

// 直接运行时启动
if (require.main === module) {
  main();
}
