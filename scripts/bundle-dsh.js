/**
 * DSH Bundle Script
 *
 * Installs all DSH dependencies into the project for packaging.
 * This ensures the Electron app has everything it needs to run
 * the DSH backend service without requiring users to install anything.
 */

const { execSync } = require('child_process');
const { readFileSync, writeFileSync, existsSync, rmSync, readdirSync, statSync } = require('fs');
const path = require('path');

const PROJECT_ROOT = path.join(__dirname, '..');
const VERSION_FILE = path.join(PROJECT_ROOT, '.dsh-version.json');
const NODE_MODULES = path.join(PROJECT_ROOT, 'node_modules');

/**
 * Install DSH packages from npm
 */
function installFromNpm(version) {
  console.log(`\n📦 Installing DSH packages from npm (v${version})...\n`);

  // Core DSH CLI
  execSync(`npm install @deepseek-ai/dsh@${version} --save`, {
    cwd: PROJECT_ROOT,
    stdio: 'inherit',
  });

  // Web app bundle (includes all dependencies)
  execSync(`npm install @deepseek-ai/dsh-web-app@${version} --save`, {
    cwd: PROJECT_ROOT,
    stdio: 'inherit',
  });

  console.log('✅ DSH packages installed from npm');
}

/**
 * Link DSH packages from source build
 */
function linkFromSource(sourceDir) {
  console.log(`\n🌿 Linking DSH packages from source build...\n`);

  const cliDir = path.join(sourceDir, 'apps', 'cli');
  const webAppDir = path.join(sourceDir, 'packages', 'bundle', 'web-app');

  if (!existsSync(cliDir)) {
    throw new Error(`DSH CLI not found at ${cliDir}. Did you run pnpm build?`);
  }

  // Build the source if needed
  console.log('Building DSH from source...');
  execSync('pnpm install && pnpm run build', {
    cwd: sourceDir,
    stdio: 'inherit',
  });

  // Link packages
  execSync('npm link', { cwd: cliDir, stdio: 'inherit' });
  execSync('npm link @deepseek-ai/dsh', { cwd: PROJECT_ROOT, stdio: 'inherit' });

  if (existsSync(webAppDir)) {
    execSync('npm link', { cwd: webAppDir, stdio: 'inherit' });
    execSync('npm link @deepseek-ai/dsh-web-app', { cwd: PROJECT_ROOT, stdio: 'inherit' });
  }

  console.log('✅ DSH packages linked from source');
}

/**
 * Clean unnecessary files from node_modules to reduce size
 */
function cleanupNodeModules() {
  console.log('\n🧹 Cleaning up unnecessary files...\n');

  const patterns = [
    '**/*.ts',
    '**/*.tsx',
    '**/*.map',
    '**/CHANGELOG*',
    '**/HISTORY*',
    '**/.eslintrc*',
    '**/.prettierrc*',
    '**/tsconfig*.json',
    '**/jest.config*',
    '**/vitest.config*',
  ];

  const dirsToRemove = [
    '__tests__',
    'test',
    'tests',
    'docs',
    'examples',
    '.github',
  ];

  let cleaned = 0;

  function walkDir(dir, depth = 0) {
    if (depth > 8) return; // Prevent infinite recursion

    try {
      const entries = readdirSync(dir);

      for (const entry of entries) {
        const fullPath = path.join(dir, entry);

        try {
          const stat = statSync(fullPath);

          if (stat.isDirectory()) {
            // Remove test/example directories
            if (dirsToRemove.includes(entry) && dir.includes('node_modules')) {
              rmSync(fullPath, { recursive: true, force: true });
              cleaned++;
              continue;
            }
            walkDir(fullPath, depth + 1);
          } else if (stat.isFile()) {
            // Remove unnecessary file types
            const shouldRemove = patterns.some(p => {
              const regex = new RegExp(p.replace(/\*/g, '.*'));
              return regex.test(entry) && dir.includes('node_modules');
            });

            if (shouldRemove && !fullPath.includes('/dist/')) {
              rmSync(fullPath, { force: true });
              cleaned++;
            }
          }
        } catch {
          // Skip files that can't be accessed
        }
      }
    } catch {
      // Skip directories that can't be read
    }
  }

  walkDir(NODE_MODULES);
  console.log(`✅ Cleaned up ${cleaned} unnecessary files/directories`);
}

/**
 * Verify the installation
 */
function verifyInstallation(version) {
  console.log('\n🔍 Verifying installation...\n');

  const dshBin = path.join(NODE_MODULES, '@deepseek-ai', 'dsh', 'lib', 'bin.js');

  if (!existsSync(dshBin)) {
    throw new Error(`DSH binary not found at ${dshBin}`);
  }

  // Check version
  const dshPkg = JSON.parse(
    readFileSync(path.join(NODE_MODULES, '@deepseek-ai', 'dsh', 'package.json'), 'utf8')
  );

  console.log(`✅ Verified DSH installation:`);
  console.log(`   Package: @deepseek-ai/dsh`);
  console.log(`   Version: ${dshPkg.version}`);
  console.log(`   Binary:  ${dshBin}`);

  // Update package.json with build metadata
  const pkgPath = path.join(PROJECT_ROOT, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));

  pkg.dshMeta = {
    dshVersion: dshPkg.version,
    dshSource: version.source,
    dshBranch: version.branch,
    dshCommit: version.commit,
    buildTime: new Date().toISOString(),
  };

  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));
  console.log(`   Updated package.json with build metadata`);
}

// ── Main ──

async function main() {
  console.log('📦 DSH Bundle Script');
  console.log('====================\n');

  // Read version resolution
  let version;
  if (existsSync(VERSION_FILE)) {
    version = JSON.parse(readFileSync(VERSION_FILE, 'utf8'));
    console.log(`Using resolved version: ${version.version} (${version.source})`);
  } else {
    // Run version resolution first
    console.log('No version file found, running resolution...');
    require('./resolve-dsh-version.js');
    version = JSON.parse(readFileSync(VERSION_FILE, 'utf8'));
  }

  // Install based on source
  if (version.source === 'npm') {
    installFromNpm(version.version);
  } else if (version.source === 'git') {
    const sourceDir = path.join(PROJECT_ROOT, '.dsh-source');
    linkFromSource(sourceDir);
  }

  // Clean up
  cleanupNodeModules();

  // Verify
  verifyInstallation(version);

  console.log('\n✅ Bundle complete! Ready for electron-builder.\n');
}

main().catch(err => {
  console.error('❌ Bundle failed:', err.message);
  process.exit(1);
});
