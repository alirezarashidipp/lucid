// Author the static masthead artwork from the original LUCID harbour photograph.
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const assets = fileURLToPath(new URL('../public/assets/', import.meta.url));
const three = dirname(createRequire(import.meta.url).resolve('three'));
const origin = 'http://artwork.localhost';
const files = new Map([
  ['/three.module.js', join(three, 'three.module.js')],
  ['/three.core.js', join(three, 'three.core.js')],
  ['/harbour.jpg', join(assets, 'harbour.jpg')],
]);
const channel = existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'chrome' : undefined;
const browser = await chromium.launch({ channel, args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  await page.route(origin + '/**', (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Harbour artwork</title>' });
    const path = files.get(pathname);
    return path ? route.fulfill({ path }) : route.abort();
  });
  await page.goto(origin);
  const webp = await page.evaluate(async () => {
    const THREE = await import('/three.module.js');
    const photo = await new THREE.TextureLoader().loadAsync('/harbour.jpg');
    photo.colorSpace = THREE.SRGBColorSpace;
    const { naturalWidth: width, naturalHeight: height } = photo.image;
    const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
    renderer.setSize(width, height, false);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        photo: { value: photo }, pixel: { value: new THREE.Vector2(1 / width, 1 / height) },
        navy: { value: new THREE.Color('#102f4b') }, cyan: { value: new THREE.Color('#74bfe1') },
      },
      vertexShader: `
        varying vec2 sampleUV;
        void main() { sampleUV = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
      `,
      // Reveal the photographed ship through a diagonal cross-section of its own outlines.
      fragmentShader: `
        varying vec2 sampleUV;
        uniform sampler2D photo;
        uniform vec2 pixel;
        uniform vec3 navy, cyan;
        float lightAt(vec2 uv) {
          return sqrt(dot(texture2D(photo, uv).rgb, vec3(0.2126, 0.7152, 0.0722)));
        }
        void main() {
          float dx = lightAt(sampleUV + vec2(pixel.x, 0.0)) - lightAt(sampleUV - vec2(pixel.x, 0.0));
          float dy = lightAt(sampleUV + vec2(0.0, pixel.y)) - lightAt(sampleUV - vec2(0.0, pixel.y));
          float outline = smoothstep(0.025, 0.46, length(vec2(dx, dy)));
          vec3 drawing = mix(navy, cyan, 0.022 * lightAt(sampleUV) + 0.75 * outline);
          vec3 colour = mix(navy, texture2D(photo, sampleUV).rgb, 0.93);
          float cut = sampleUV.x + 0.36 * (sampleUV.y - 0.5) - 0.48;
          vec3 result = mix(drawing, colour, smoothstep(-pixel.x, pixel.x, cut));
          result = mix(result, cyan, 0.65 * (1.0 - smoothstep(0.0, 1.8 * pixel.x, abs(cut))));
          gl_FragColor = vec4(result, 1.0);
          #include <colorspace_fragment>
        }
      `,
    });
    const scene = new THREE.Scene();
    const plane = new THREE.PlaneGeometry(2, 2);
    scene.add(new THREE.Mesh(plane, material));
    renderer.render(scene, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    const data = renderer.domElement.toDataURL('image/webp', 0.93);
    plane.dispose();
    material.dispose();
    photo.dispose();
    renderer.dispose();
    return data;
  });
  const target = join(assets, 'harbour-study.webp');
  await writeFile(target, Buffer.from(webp.split(',')[1], 'base64'));
  console.log(target);
} finally {
  await browser.close();
}
