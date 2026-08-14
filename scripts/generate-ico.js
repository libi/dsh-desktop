/**
 * 生成 Windows .ico 文件
 * 将 PNG 转换为正确的 ICO 格式（包含多个尺寸）
 */
const pngToIco = require('png-to-ico').default;
const fs = require('fs');
const path = require('path');

const ICONS_DIR = path.join(__dirname, '..', 'resources', 'icons');

async function generateIco() {
  console.log('🎨 生成 Windows .ico 文件...\n');

  // ICO 格式包含多个尺寸：16x16, 32x32, 48x48, 64x64, 128x128, 256x256
  const sizes = ['16', '32', '64', '128', '256'];
  const pngPaths = [];

  for (const size of sizes) {
    const pngPath = path.join(ICONS_DIR, `icon-${size}.png`);
    if (fs.existsSync(pngPath)) {
      pngPaths.push(pngPath);
      console.log(`  ✓ 找到 icon-${size}.png`);
    } else {
      console.log(`  ⚠️  缺少 icon-${size}.png`);
    }
  }

  if (pngPaths.length === 0) {
    console.error('❌ 没有找到任何 PNG 文件');
    process.exit(1);
  }

  console.log(`\n📦 正在生成 ICO 文件（包含 ${pngPaths.length} 个尺寸）...`);

  try {
    const ico = await pngToIco(pngPaths);
    const icoPath = path.join(ICONS_DIR, 'icon.ico');
    fs.writeFileSync(icoPath, ico);
    console.log(`✅ 成功生成 icon.ico (${ico.length} bytes)`);
    console.log(`   路径: ${icoPath}`);
  } catch (error) {
    console.error('❌ 生成 ICO 失败:', error.message);
    process.exit(1);
  }
}

generateIco();
