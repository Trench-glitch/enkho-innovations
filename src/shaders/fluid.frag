precision highp float;

uniform sampler2D uPrevBuffer;
uniform vec2 uPointerUv;
uniform vec2 uVelocity;
uniform vec2 uTexelSize;
uniform float uDissipation;

varying vec2 vUv;

void main() {
  // Advect & diffuse shallow Navier-Stokes ripple field
  vec2 advectedUv = vUv - uVelocity * 0.012;
  float center = texture2D(uPrevBuffer, advectedUv).r;
  float left = texture2D(uPrevBuffer, advectedUv - vec2(uTexelSize.x, 0.0)).r;
  float right = texture2D(uPrevBuffer, advectedUv + vec2(uTexelSize.x, 0.0)).r;
  float up = texture2D(uPrevBuffer, advectedUv + vec2(0.0, uTexelSize.y)).r;
  float down = texture2D(uPrevBuffer, advectedUv - vec2(0.0, uTexelSize.y)).r;

  float diffused = (center * 0.4 + (left + right + up + down) * 0.15) * uDissipation;

  // Inject kinetic pointer brush
  float dist = distance(vUv, uPointerUv);
  float speed = clamp(length(uVelocity) * 14.0, 0.0, 1.0);
  float splat = smoothstep(0.095, 0.0, dist) * speed * 0.65;

  float nextEnergy = clamp(diffused + splat, 0.0, 1.0);
  gl_FragColor = vec4(nextEnergy, uVelocity.x * 0.5 + 0.5, uVelocity.y * 0.5 + 0.5, 1.0);
}
