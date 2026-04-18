/**
 * pxl — 导出模块
 * PNG 编码（零依赖）、SVG 导出、ANSI 文本导出
 */

'use strict';

const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

// ============ PNG 编码器 ============

// CRC32 查找表
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c;
}

function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

/**
 * 创建 PNG chunk
 */
function createChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crcData = Buffer.concat([typeBuffer, data]);
  const crcValue = Buffer.alloc(4);
  crcValue.writeUInt32BE(crc32(crcData), 0);
  return Buffer.concat([length, typeBuffer, data, crcValue]);
}

/**
 * 创建 IHDR chunk
 */
function createIHDR(width, height) {
  const data = Buffer.alloc(13);
  data.writeUInt32BE(width, 0);
  data.writeUInt32BE(height, 4);
  data[8] = 8;  // 位深度
  data[9] = 2;  // 颜色类型：RGB
  data[10] = 0; // 压缩方法
  data[11] = 0; // 过滤方法
  data[12] = 0; // 隔行扫描
  return createChunk('IHDR', data);
}

/**
 * 创建 IDAT chunk
 */
function createIDAT(rawData) {
  const compressed = zlib.deflateSync(rawData, { level: 9 });
  return createChunk('IDAT', compressed);
}

/**
 * 创建 IEND chunk
 */
function createIEND() {
  return createChunk('IEND', Buffer.alloc(0));
}

/**
 * 将画布导出为 PNG Buffer
 * @param {Canvas} canvas  画布对象
 * @param {Array} palette  调色板 [[r,g,b], ...]
 * @param {number} scale   缩放倍数（默认 1）
 * @returns {Buffer}
 */
function canvasToPNG(canvas, palette, scale = 1) {
  const w = canvas.width * scale;
  const h = canvas.height * scale;

  // 构建原始像素数据（每行前加 filter byte 0）
  const rawRowSize = 1 + w * 3;
  const rawData = Buffer.alloc(h * rawRowSize);

  for (let y = 0; y < canvas.height; y++) {
    for (let sy = 0; sy < scale; sy++) {
      const rowIdx = (y * scale + sy) * rawRowSize;
      rawData[rowIdx] = 0; // 无过滤
      for (let x = 0; x < canvas.width; x++) {
        const colorIdx = canvas.getPixel(x, y);
        const rgb = colorIdx !== null && colorIdx < palette.length
          ? palette[colorIdx]
          : [255, 255, 255]; // 透明用白色
        for (let sx = 0; sx < scale; sx++) {
          const pixIdx = rowIdx + 1 + (x * scale + sx) * 3;
          rawData[pixIdx] = rgb[0];
          rawData[pixIdx + 1] = rgb[1];
          rawData[pixIdx + 2] = rgb[2];
        }
      }
    }
  }

  // 组装 PNG
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    createIHDR(w, h),
    createIDAT(rawData),
    createIEND(),
  ]);
}

// ============ SVG 导出 ============

/**
 * 将画布导出为 SVG 字符串
 */
function canvasToSVG(canvas, palette, pixelSize = 16) {
  const w = canvas.width * pixelSize;
  const h = canvas.height * pixelSize;
  let rects = '';

  // 背景
  rects += `  <rect width="${w}" height="${h}" fill="#ffffff"/>\n`;

  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const colorIdx = canvas.getPixel(x, y);
      if (colorIdx !== null && colorIdx < palette.length) {
        const [r, g, b] = palette[colorIdx];
        const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
        rects += `  <rect x="${x * pixelSize}" y="${y * pixelSize}" width="${pixelSize}" height="${pixelSize}" fill="${hex}"/>\n`;
      }
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">
${rects}</svg>`;
}

// ============ ANSI 文本导出 ============

/**
 * 将画布导出为 ANSI 文本（用于终端显示）
 */
function canvasToANSI(canvas, palette) {
  const { rgbToBg, RESET } = require('./palette');
  const lines = [];

  for (let y = 0; y < canvas.height; y++) {
    let line = '';
    for (let x = 0; x < canvas.width; x++) {
      const colorIdx = canvas.getPixel(x, y);
      if (colorIdx !== null && colorIdx < palette.length) {
        const [r, g, b] = palette[colorIdx];
        line += `${rgbToBg(r, g, b)}  ${RESET}`;
      } else {
        line += '· ';
      }
    }
    lines.push(line);
  }

  return lines.join('\n');
}

// ============ 文件操作 ============

/**
 * 导出画布到文件
 */
function exportCanvas(canvas, palette, format, outputPath, scale = 1) {
  let content;
  let ext;

  switch (format) {
    case 'png':
      content = canvasToPNG(canvas, palette, scale);
      ext = '.png';
      break;
    case 'svg':
      content = canvasToSVG(canvas, palette, 16);
      ext = '.svg';
      break;
    case 'ansi':
      content = canvasToANSI(canvas, palette);
      ext = '.txt';
      break;
    case 'json':
      content = JSON.stringify(canvas.toJSON(), null, 2);
      ext = '.json';
      break;
    default:
      throw new Error(`Unsupported format: ${format}`);
  }

  // 自动添加扩展名
  if (!outputPath.endsWith(ext)) {
    outputPath += ext;
  }

  if (Buffer.isBuffer(content)) {
    fs.writeFileSync(outputPath, content);
  } else {
    fs.writeFileSync(outputPath, content, 'utf-8');
  }

  return outputPath;
}

module.exports = {
  canvasToPNG,
  canvasToSVG,
  canvasToANSI,
  exportCanvas,
};
