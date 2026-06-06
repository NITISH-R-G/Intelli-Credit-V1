import fs from 'fs';
import path from 'path';

// Helper to recursively read all files
function walkSync(dir: string, filelist: string[] = []) {
  if (!fs.existsSync(dir)) return filelist;
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const dirFile = path.join(dir, file);
    const dirent = fs.statSync(dirFile);
    if (dirent.isDirectory()) {
      if (file !== 'node_modules' && file !== '.git' && file !== 'dist') {
        filelist = walkSync(dirFile, filelist);
      }
    } else {
      filelist.push(dirFile);
    }
  }
  return filelist;
}

interface PackageJson {
  name?: string;
  version?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  scripts?: Record<string, string>;
}

async function analyzeArchitecture() {
  console.log('Starting architecture analysis...');

  let packageJson: PackageJson = {};
  if (fs.existsSync('package.json')) {
    packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  }

  const allFiles = walkSync('.');
  const srcFiles = allFiles.filter(f => f.startsWith('src/') || f.endsWith('.ts') || f.endsWith('.tsx'));

  // Detect frameworks/libraries from package.json
  const deps = { ...(packageJson.dependencies || {}), ...(packageJson.devDependencies || {}) };
  const detectedFrameworks = [];
  if (deps['react']) detectedFrameworks.push('React');
  if (deps['express']) detectedFrameworks.push('Express');
  if (deps['vite']) detectedFrameworks.push('Vite');
  if (deps['tailwindcss']) detectedFrameworks.push('Tailwind CSS');
  if (deps['@google/genai']) detectedFrameworks.push('Google Gen AI SDK');

  // Architecture summary
  const architecture = {
    project: packageJson.name || 'Unknown Project',
    version: packageJson.version || '0.0.0',
    frameworks: detectedFrameworks,
    dependencies: Object.keys(packageJson.dependencies || {}),
    devDependencies: Object.keys(packageJson.devDependencies || {}),
    scripts: packageJson.scripts || {},
    filesCount: allFiles.length,
    sourceFilesCount: srcFiles.length,
    directoryStructure: getDirectoryStructure('.'),
  };

  fs.writeFileSync('architecture.json', JSON.stringify(architecture, null, 2));
  console.log('Architecture analysis complete. Saved to architecture.json');
}

function getDirectoryStructure(dir: string, depth = 0, maxDepth = 2): any {
  if (depth > maxDepth) return "...";
  if (!fs.existsSync(dir)) return null;

  const result: any = {};
  const files = fs.readdirSync(dir);
  for (const file of files) {
    if (file === 'node_modules' || file === '.git' || file === 'dist') continue;

    const dirFile = path.join(dir, file);
    const stat = fs.statSync(dirFile);
    if (stat.isDirectory()) {
      result[file] = getDirectoryStructure(dirFile, depth + 1, maxDepth);
    } else {
      result[file] = "file";
    }
  }
  return result;
}

analyzeArchitecture().catch(console.error);
