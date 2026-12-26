import Phaser from 'phaser';

export const shadeKey = 'yard-cast-shade';
const noiseKey = 'yard-light-noise';
const filterName = 'YardEvening';

// Adapted from docs/old_project/evening/evening.gdshader.
// The light pattern uses world coordinates, while film grain uses screen pixels.
const fragment = `
#pragma phaserTemplate(shaderName)
precision highp float;
uniform sampler2D uMainSampler;
uniform sampler2D uNoise;
uniform sampler2D uShade;
uniform vec2 uOrigin;
uniform vec2 uWorldX;
uniform vec2 uWorldY;
uniform vec2 uView;
uniform vec2 uMapSize;
uniform float uTime;
varying vec2 outTexCoord;

float luminance(vec3 color) {
    return dot(color, vec3(0.26, 0.63, 0.11));
}
vec3 noiseAt(vec2 uv) {
    return texture2D(uNoise, fract(uv)).rgb;
}

void main() {
    vec2 uv = outTexCoord;
    // Phaser's filtered framebuffer is flipped vertically. Convert to
    // top-left world coordinates before sampling the spatial lighting.
    vec2 screen = vec2(uv.x, 1.0 - uv.y);
    vec2 px = screen * uView;
    vec2 p = uOrigin + screen.x * uWorldX + screen.y * uWorldY;
    vec3 src = texture2D(uMainSampler, uv).rgb;
    float y = luminance(src);
    vec2 motion = vec2(sin(uTime * 0.83 + p.y * 0.031), cos(uTime * 0.52 + p.x * 0.018));
    vec2 wind = noiseAt((p + motion * 1.8) / 256.0).rg;
    vec2 axis = vec2(p.x * 0.55, p.y - 0.475 * p.x);
    vec2 streak = noiseAt(axis / vec2(1100.0, 580.0)).rg;
    float soft = noiseAt((p + vec2(197.0, 57.0)) / vec2(760.0, 590.0)).r;
    float fleck = (wind.g - 0.5) * 0.72 + (wind.r - 0.5) * 0.38;
    vec2 shadeUV = clamp((p + motion * 1.3 + vec2(fleck * 5.0)) / uMapSize, 0.0, 1.0);
    float tree = texture2D(uShade, vec2(shadeUV.x, 1.0 - shadeUV.y)).a;
    tree = clamp(tree * (1.15 - fleck * 0.94), 0.0, 1.0);
    float slit = axis.y + 8.0 * wind.r + 15.0 * soft;
    float shaft = pow(max(0.0, cos((slit - 32.0) * 0.027)), 12.0);
    float field = streak.r * 0.50 + streak.g * 0.18 + soft * 0.32 + fleck * 0.30;
    float pool = smoothstep(0.36, 0.66, field + shaft * 0.11);
    float beam = smoothstep(0.49, 0.74, field + fleck * 0.40);
    float facade = smoothstep(900.0, 925.0, p.x) * (1.0 - smoothstep(236.0, 282.0, p.y));
    float exposure = mix(pool, 0.65 + 0.30 * pool, facade);
    float sun = (exposure + 0.27 * beam + 0.19 * shaft) * (1.0 - tree * 0.94);
    float dim = clamp(max(tree * 0.94, 0.80 * (1.0 - exposure)), 0.0, 1.0);

    // Keep the original palette saturated; give ink a lifted, cool film toe
    // and let the low sun warm the highlights independently of the base art.
    vec3 c = mix(vec3(y), src, 1.04);
    c *= vec3(1.015, 0.95, 0.87);
    c += vec3(0.041, 0.015, 0.031) * (0.84 - y * 0.46);
    float red = smoothstep(0.11, 0.34, src.r - src.g);
    dim *= 1.0 - 0.27 * red;
    c = mix(c, c * vec3(0.43, 0.53, 0.71) + vec3(0.014, 0.020, 0.057), dim);
    c += (vec3(0.24, 0.115, 0.025) * c
        + vec3(0.094, 0.036, -0.009) * smoothstep(0.09, 0.52, y)) * sun;
    c += vec3(0.105, 0.058, 0.024) * shaft * (1.0 - tree);

    vec2 d = vec2(3.0, 2.0) / uView;
    vec3 halo = texture2D(uMainSampler, clamp(uv + d, 0.0, 1.0)).rgb
        + texture2D(uMainSampler, clamp(uv - d, 0.0, 1.0)).rgb
        + texture2D(uMainSampler, clamp(uv + vec2(-d.x, d.y), 0.0, 1.0)).rgb
        + texture2D(uMainSampler, clamp(uv + vec2(d.x, -d.y), 0.0, 1.0)).rgb;
    c += vec3(0.085, 0.046, 0.018) * smoothstep(0.58, 0.90, luminance(halo * 0.25)) * (0.25 + sun);
    c = min(c, vec3(0.86)) + (1.0 - exp(-max(vec3(0.0), c - 0.86) * 6.8)) * 0.14;
    vec2 corner = uv * 2.0 - 1.0;
    c *= 1.0 - 0.12 * pow(dot(corner, corner) * 0.5, 1.7);
    vec2 roll = mod(floor(uTime * 12.0) * vec2(43.0, 73.0), vec2(256.0));
    float grain = noiseAt((floor(px) + roll + 0.5) / 256.0).b - 0.5;
    c += grain * (0.045 + 0.038 * y);
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

class EveningNode extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
  constructor(manager) {
    super(filterName, manager, null, fragment);
  }

  setupTextures(controller, textures) {
    textures[1] = controller.noise;
    textures[2] = controller.shade;
  }

  setupUniforms(controller, drawingContext) {
    const { camera } = controller;
    const program = this.programManager;
    program.setUniform('uNoise', 1);
    program.setUniform('uShade', 2);
    const topLeft = camera.getWorldPoint(camera.x, camera.y);
    const topRight = camera.getWorldPoint(camera.x + camera.width, camera.y);
    const bottomLeft = camera.getWorldPoint(camera.x, camera.y + camera.height);
    program.setUniform('uOrigin', [topLeft.x, topLeft.y]);
    program.setUniform('uWorldX', [topRight.x - topLeft.x, topRight.y - topLeft.y]);
    program.setUniform('uWorldY', [bottomLeft.x - topLeft.x, bottomLeft.y - topLeft.y]);
    program.setUniform('uView', [drawingContext.width, drawingContext.height]);
    program.setUniform('uMapSize', controller.mapSize);
    program.setUniform('uTime', camera.scene.time.now / 1000);
  }
}

export function applyEveningLight(scene, location) {
  const renderer = scene.game.renderer;
  if (renderer.type !== Phaser.WEBGL) {
    // Canvas rendering keeps the same cast shadows and warm tint.
    scene.add.image(0, 0, shadeKey).setOrigin(0).setAlpha(0.6).setDepth(location.size.height + 1);
    scene.add.rectangle(0, 0, location.size.width, location.size.height, 0xe7a363, 0.13)
      .setOrigin(0).setDepth(location.size.height + 2);
    return;
  }

  if (!renderer.renderNodes.hasNode(filterName)) {
    renderer.renderNodes.addNodeConstructor(filterName, EveningNode);
  }
  const camera = scene.cameras.main;
  const controller = new Phaser.Filters.Controller(camera, filterName);
  scene.textures.get(noiseKey).setFilter(Phaser.Textures.FilterMode.LINEAR);
  scene.textures.get(shadeKey).setFilter(Phaser.Textures.FilterMode.LINEAR);
  controller.noise = scene.textures.getFrame(noiseKey).glTexture;
  controller.shade = scene.textures.getFrame(shadeKey).glTexture;
  controller.mapSize = [location.size.width, location.size.height];
  camera.filters.internal.add(controller);
}
