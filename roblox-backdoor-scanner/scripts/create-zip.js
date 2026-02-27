import AdmZip from 'adm-zip';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const zip = new AdmZip();
const outputDir = path.join(__dirname, '../public');
const outputFile = path.join(outputDir, 'project-download.zip');

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir);
}

const rootDir = path.join(__dirname, '..');

// Add files and folders to zip
const files = fs.readdirSync(rootDir);

files.forEach(file => {
  const filePath = path.join(rootDir, file);
  const stats = fs.statSync(filePath);

  if (file === 'node_modules' || file === '.git' || file === 'dist' || file === '.env' || file === 'public' || file === 'scripts') {
    return;
  }

  if (stats.isDirectory()) {
    zip.addLocalFolder(filePath, file);
  } else {
    zip.addLocalFile(filePath);
  }
});

zip.writeZip(outputFile);
console.log(`Created ${outputFile}`);
