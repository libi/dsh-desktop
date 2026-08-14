/**
 * DSH Version Resolver
 *
 * Resolves the DSH version to bundle based on build.config.json:
 * - "latest": Follow npm latest dist-tag
 * - "pin": Lock to a specific npm version
 * - "branch": Build from GitHub branch source
 * - "dist-tag": Use a specific npm dist-tag (e.g., next, beta)
 */

const { execSync } = require('child_process');
const { readFileSync, writeFileSync, existsSync } = require('fs');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, '..', 'build.config.json');
const OUTPUT_PATH = path.join(__dirname, '..', '.dsh-version.json');

function resolveVersion() {
  let config;

  if (existsSync(CONFIG_PATH)) {
    config = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'));
  } else {
    // Default config
    config = {
      versionStrategy: 'latest',
    };
  }

  const strategy = config.versionStrategy || 'latest';

  switch (strategy) {
    case 'latest': {
      const info = JSON.parse(
        execSync('npm view @deepseek-ai/dsh dist-tags --json', { encoding: 'utf8' })
      );
      console.log(`📦 Following npm latest: ${info.latest}`);
      console.log(`📦 npm next (preview):   ${info.next || 'N/A'}`);
      return {
        version: info.latest,
        source: 'npm',
        distTag: 'latest',
      };
    }

    case 'pin': {
      const version = config.dshVersion;
      if (!version) {
        throw new Error('dshVersion is required when strategy is "pin"');
      }
      console.log(`📌 Pinned to: ${version}`);
      return {
        version,
        source: 'npm',
      };
    }

    case 'dist-tag': {
      const tag = config.distTag || 'next';
      const info = JSON.parse(
        execSync('npm view @deepseek-ai/dsh dist-tags --json', { encoding: 'utf8' })
      );
      const version = info[tag];
      if (!version) {
        throw new Error(`dist-tag "${tag}" not found`);
      }
      console.log(`🏷️  Using dist-tag ${tag}: ${version}`);
      return {
        version,
        source: 'npm',
        distTag: tag,
      };
    }

    case 'branch': {
      const branch = config.branch || 'main';
      console.log(`🌿 Building from branch: ${branch}`);

      const sourceDir = path.join(__dirname, '..', '.dsh-source');

      // Clean up any previous source
      if (existsSync(sourceDir)) {
        execSync(`rm -rf "${sourceDir}"`, { stdio: 'inherit' });
      }

      // Clone the specific branch
      execSync(
        `git clone --depth 1 --branch ${branch} https://github.com/deepseek-ai/deepseek-harness.git "${sourceDir}"`,
        { stdio: 'inherit' }
      );

      // Read version from the cloned package.json
      const pkgPath = path.join(sourceDir, 'apps', 'cli', 'package.json');
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));

      // Get commit hash
      const commit = execSync(`cd "${sourceDir}" && git rev-parse --short HEAD`, {
        encoding: 'utf8',
      }).trim();

      return {
        version: pkg.version,
        source: 'git',
        branch,
        commit,
      };
    }

    default:
      throw new Error(`Unknown version strategy: ${strategy}`);
  }
}

try {
  const resolved = resolveVersion();

  // Write resolution for install script
  writeFileSync(OUTPUT_PATH, JSON.stringify(resolved, null, 2));

  console.log(`\n✅ Resolved DSH version: ${resolved.version}`);
  console.log(`   Source: ${resolved.source}`);
  if (resolved.commit) console.log(`   Commit: ${resolved.commit}`);
  if (resolved.branch) console.log(`   Branch: ${resolved.branch}`);

} catch (err) {
  console.error('❌ Failed to resolve DSH version:', err.message);
  process.exit(1);
}
