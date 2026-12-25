import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const source = resolve(fileURLToPath(new URL("..", import.meta.url)));
const destination = resolve(process.argv[2]);
const outputPath = relative(source, destination);
if (outputPath !== ".." && !outputPath.startsWith(".." + sep) && !isAbsolute(outputPath)) {
  throw new Error("Use a build directory outside the source folder.");
}

const manifestBlock = /(<script type="application\/json" id="portfolioImages">)[\s\S]*?(<\/script>)/g;
const template = readFileSync(join(source, "index.html"), "utf8");
if (Array.from(template.matchAll(manifestBlock)).length !== 1) {
  throw new Error("Expected one portfolio image manifest in index.html.");
}

const images = [];
function copyImages(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      copyImages(path);
    } else if (directory !== source && entry.isFile() && /\.(jpg|jpeg|png|webp|avif|gif)$/i.test(entry.name)) {
      const imagePath = relative(source, path);
      const target = join(destination, imagePath);
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(path, target);
      images.push(imagePath.split(sep).join("/"));
    }
  }
}

mkdirSync(destination);
copyFileSync(join(source, "vignesh-portrait.jpg"), join(destination, "vignesh-portrait.jpg"));
copyImages(source);
// Escape opening tags so filenames cannot terminate the JSON script element.
const manifest = JSON.stringify(images.sort()).replaceAll("<", "\\u003c");
const html = template.replace(manifestBlock, (_, open, close) => open + manifest + close);
writeFileSync(join(destination, "index.html"), html);
console.log(`Built portfolio with ${images.length} images.`);
