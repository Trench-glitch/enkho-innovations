precision highp float;

uniform float uProgress;
uniform float uTime;
uniform vec2 uResolution;
uniform vec3 uWipeColor;

varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  if (uProgress <= 0.001) discard;

  vec2 aspectUv = vUv;
  aspectUv.x *= uResolution.x / max(uResolution.y, 1.0);

  float n = noise(aspectUv * 5.5 + vec2(uTime * 0.6, -uTime * 0.4));
  float n2 = noise(aspectUv * 11.0 - vec2(uTime * 0.8));
  float organicMask = vUv.y * 0.75 + (n * 0.18 + n2 * 0.07);

  // Smooth bell curve over route transition progress (0 -> 1 -> 0)
  float wave = sin(uProgress * 3.14159265);
  float edge = smoothstep(wave * 1.25 + 0.06, wave * 1.25 - 0.08, organicMask);
  float rim = smoothstep(0.02, 0.45, edge) * (1.0 - smoothstep(0.55, 0.98, edge));

  vec3 col = mix(uWipeColor, vec3(0.776, 1.0, 0.18), rim * 0.85);
  gl_FragColor = vec4(col, edge * 0.92);
}
