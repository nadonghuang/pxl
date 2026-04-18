<p align="center">
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js"/>
  <img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" alt="License"/>
  <img src="https://img.shields.io/badge/Zero_Deps-✅-success?style=for-the-badge" alt="Zero Deps"/>
  <img src="https://img.shields.io/badge/Pixel_Art-🎨-ff69b4?style=for-the-badge" alt="Pixel Art"/>
</p>

<h1 align="center">🎨 pxl</h1>

<p align="center">
  <strong>Terminal pixel art editor — draw, fill, and export pixel art right in your terminal.</strong>
</p>

<p align="center">
  <a href="#-features">Features</a> •
  <a href="#-install">Install</a> •
  <a href="#-usage">Usage</a> •
  <a href="#-export">Export</a> •
  <a href="#-license">License</a>
</p>

---

## ✨ Features

- 🎨 **Interactive drawing** — Move cursor with arrow keys, draw with Space, use 16–32 color palettes
- 🪣 **Flood fill** — BFS-based bucket fill tool for fast area coloring
- 📏 **Line & Rectangle** — Bresenham line algorithm and rectangle tool for geometric shapes
- ↩️ **Undo / Redo** — 50-level undo stack with Ctrl+Z / Ctrl+R support
- 🖼️ **PNG export** — Pure JavaScript PNG encoder (CRC32 + zlib), zero dependencies
- 📐 **SVG export** — Clean vector output with `shape-rendering: crispEdges`
- 📄 **ANSI export** — Truecolor ANSI text for terminal display
- 🎮 **PICO-8 palette** — Built-in PICO-8, CGA, and extended color palettes
- ⚡ **Zero dependencies** — Uses only Node.js built-in modules (`fs`, `zlib`, `path`)

## 📦 Install

```bash
# Clone and link globally
git clone https://github.com/nadonghuang/pxl.git
cd pxl
npm link

# Or run directly
npx ./pxl
```

## 🚀 Usage

### Interactive Mode

```bash
# Start with default 32×32 canvas
pxl

# Custom canvas size
pxl -W 16 -H 16

# Load demo artwork
pxl --demo

# Use PICO-8 palette
pxl -p pico8
```

### Controls

| Key | Action |
|-----|--------|
| `↑↓←→` / `hjkl` | Move cursor |
| `Space` / `Enter` | Draw pixel / Use tool |
| `e` | Switch to eraser |
| `f` | Switch to flood fill |
| `r` | Switch to rectangle tool |
| `L` | Switch to line tool |
| `Tab` | Cycle to next color |
| `0`–`9` | Pick color by index |
| `u` | Undo |
| `s` | Save as PNG |
| `v` | Save as SVG |
| `j` | Save as JSON project |
| `t` | Save as ANSI text |
| `c` | Clear canvas |
| `q` / `Esc` | Quit |

## 🖼️ Export

### Command-Line Export

```bash
# Export demo to PNG (with 16x scale = 256×256 pixels)
pxl --demo --export png --output my-art --scale 16

# Export a saved project to SVG
pxl -f my-art.json --export svg --output my-art

# Export to ANSI text
pxl --demo --export ansi --output my-art

# Export project data
pxl --demo --export json --output my-art
```

### In-Editor Export

Press `s` to save as PNG, `v` for SVG, `t` for ANSI text, or `j` for JSON — right from the editor!

### Example Output

The demo heart rendered as pixel art:

```
  ██    ██
 ██████████
 ██████████
  ████████
   ██████
    ████
     ██
```

## 🎮 Palettes

| Palette | Colors | Style |
|---------|--------|-------|
| `default` | 16 | Classic CGA-inspired |
| `pico8` | 16 | PICO-8 fantasy console |
| `extended` | 32 | PICO-8 + extra colors |

## 🛠️ Tech Stack

| Component | Technology |
|-----------|-----------|
| Runtime | Node.js ≥ 12 |
| PNG Encoder | Custom (CRC32 + zlib) |
| Terminal UI | ANSI escape codes |
| Flood Fill | BFS algorithm |
| Line Drawing | Bresenham's algorithm |
| Dependencies | **None** (zero-dep) |

## 📁 Project Structure

```
pxl/
├── bin/
│   └── pxl.js          # CLI entry point + interactive editor
├── src/
│   ├── canvas.js       # Pixel canvas with undo/redo & tools
│   ├── export.js       # PNG/SVG/ANSI/JSON export
│   ├── palette.js      # Color palettes & ANSI helpers
│   └── renderer.js     # Terminal renderer
├── examples/
│   └── demo-heart.*    # Demo artwork exports
├── package.json
├── LICENSE
└── README.md
```

## 🤝 Contributing

1. Fork the repo
2. Create a feature branch: `git checkout -b my-feature`
3. Commit changes: `git commit -am 'Add feature'`
4. Push: `git push origin my-feature`
5. Open a Pull Request

Ideas welcome: more palettes, animation support, import from image, mouse support...

## 📄 License

MIT — see [LICENSE](LICENSE) for details.

---

<p align="center">
  Made with ⚡ by <a href="https://github.com/nadonghuang">nadonghuang</a>
  <br/>
  <sub>If you like pixel art in your terminal, please give it a ⭐!</sub>
</p>
