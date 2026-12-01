// Converts new JPEG and PNG pictures in public/blog-media/ to WebP and removes the originals.
import { readdirSync, rmSync, statSync } from 'node:fs';
import sharp from 'sharp';

const folder = 'public/blog-media';
for (const name of readdirSync(folder).filter((file) => /\.(jpe?g|png)$/.test(file))) {
  const source = `${folder}/${name}`;
  const target = source.replace(/\.\w+$/, '.webp');
  await sharp(source).webp({ quality: 72 }).toFile(target);
  console.log(name, Math.round(statSync(source).size / 1024), 'KB ->', Math.round(statSync(target).size / 1024), 'KB');
  rmSync(source);
}
