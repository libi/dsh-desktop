/**
 * Use Electron to render the DeepSeek logo SVG to PNG icons.
 * Uses a single BrowserWindow to avoid multiple window creation issues.
 */
const { app, BrowserWindow } = require('electron');
const { writeFileSync, mkdirSync, copyFileSync, readFileSync } = require('fs');
const path = require('path');

const ICONS_DIR = path.join(__dirname, '..', 'resources', 'icons');

// Read the SVG from the favicon
const FAVICON_SVG_PATH = path.join(
  __dirname, '..', 'node_modules', '@deepseek-ai', 'dsh-web-frontend', 'dist', 'favicon.svg'
);

function createHtml(size) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; }
  html, body { width: ${size}px; height: ${size}px; background: #1b1b1d; overflow: hidden; display: flex; align-items: center; justify-content: center; }
  .wrap { width: ${Math.round(size * 0.85)}px; height: ${Math.round(size * 0.85)}px; }
  svg { width: 100%; height: 100%; }
  svg path { fill: #ebeef2 !important; }
  @media (prefers-color-scheme: dark) { svg path { fill: #ebeef2 !important; } }
</style>
</head><body>
<div class="wrap">
${readFileSync(FAVICON_SVG_PATH, 'utf8')}
</div>
</body></html>`;
}

async function main() {
  mkdirSync(ICONS_DIR, { recursive: true });
  
  console.log('🎨 Rendering DeepSeek logo icons via Electron...\n');

  // Use a single large window for rendering
  const maxSize = 1024;
  const html = createHtml(maxSize);
  const dataUrl = `data:text/html;charset=utf-8;base64,${Buffer.from(html).toString('base64')}`;

  const win = new BrowserWindow({
    width: maxSize,
    height: maxSize,
    show: false,
    webPreferences: {
      offscreen: true,
      sandbox: false,
      webSecurity: false,
    },
  });

  await win.loadURL(dataUrl);
  await new Promise(r => setTimeout(r, 500));

  // Capture at full size
  const fullImage = await win.webContents.capturePage();

  // Generate all sizes from the single capture
  const sizes = [16, 22, 32, 64, 128, 256, 512, 1024];
  
  for (const size of sizes) {
    const png = fullImage.resize({ width: size, height: size }).toPNG();
    writeFileSync(path.join(ICONS_DIR, `icon-${size}.png`), png);
    console.log(`  ✅ icon-${size}.png (${size}x${size})`);
  }

  win.destroy();

  // Copy 512 as main icon.png
  copyFileSync(path.join(ICONS_DIR, 'icon-512.png'), path.join(ICONS_DIR, 'icon.png'));
  console.log(`  ✅ icon.png (main, 512x512)`);

  // Tray icons
  copyFileSync(path.join(ICONS_DIR, 'icon-22.png'), path.join(ICONS_DIR, 'tray-green.png'));
  copyFileSync(path.join(ICONS_DIR, 'icon-22.png'), path.join(ICONS_DIR, 'tray-red.png'));
  copyFileSync(path.join(ICONS_DIR, 'icon-22.png'), path.join(ICONS_DIR, 'tray-gray.png'));
  copyFileSync(path.join(ICONS_DIR, 'icon-16.png'), path.join(ICONS_DIR, 'tray-green-template.png'));
  copyFileSync(path.join(ICONS_DIR, 'icon-16.png'), path.join(ICONS_DIR, 'tray-red-template.png'));
  copyFileSync(path.join(ICONS_DIR, 'icon-16.png'), path.join(ICONS_DIR, 'tray-gray-template.png'));
  console.log(`  ✅ tray icons`);

  // macOS .icns
  console.log('\n  Generating macOS .icns...');
  const { execSync } = require('child_process');
  const iconsetDir = path.join(ICONS_DIR, 'icon.iconset');
  mkdirSync(iconsetDir, { recursive: true });
  
  const icnsMap = [
    [16, 'icon_16x16.png'], [32, 'icon_16x16@2x.png'],
    [32, 'icon_32x32.png'], [64, 'icon_32x32@2x.png'],
    [128, 'icon_128x128.png'], [256, 'icon_128x128@2x.png'],
    [256, 'icon_256x256.png'], [512, 'icon_256x256@2x.png'],
    [512, 'icon_512x512.png'], [1024, 'icon_512x512@2x.png'],
  ];
  
  for (const [size, name] of icnsMap) {
    copyFileSync(path.join(ICONS_DIR, `icon-${size}.png`), path.join(iconsetDir, name));
  }
  
  try {
    execSync(`iconutil -c icns "${iconsetDir}" -o "${ICONS_DIR}/icon.icns"`);
    console.log(`  ✅ icon.icns`);
  } catch (e) {
    console.log(`  ⚠️  icon.icns failed: ${e.message}`);
  }
  
  execSync(`rm -rf "${iconsetDir}"`);
  
  copyFileSync(path.join(ICONS_DIR, 'icon-256.png'), path.join(ICONS_DIR, 'icon.ico'));
  console.log(`  ✅ icon.ico`);

  console.log('\n✅ All icons generated with DeepSeek logo!\n');
  
  app.quit();
}

app.whenReady().then(main).catch(e => { console.error(e); app.quit(); });
