precision highp float;

uniform float uTime;
uniform vec3 uColorDeep;
uniform vec3 uColorMid;
uniform vec3 uColorCyan;
uniform float uCaseStudyAccent;
uniform sampler2D uFluidMap;
uniform vec2 uResolution;

varying vec3 vNormalView;
varying vec3 vPositionView;
varying vec3 vWorldPos;
varying vec2 vUv;
varying float vDisplacement;

// Blue-noise style interleaved gradient noise to prevent dark gradient banding
float ign(vec2 px) {
  vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
  return fract(magic.z * fract(dot(px, magic.xy)));
}

void main() {
  vec3 N = normalize(vNormalView);
  vec3 V = normalize(vPositionView);

  // Studio sculptural key + rim lights
  vec3 keyLight = normalize(vec3(0.65, 0.85, 0.75));
  vec3 fillLight = normalize(vec3(-0.75, -0.35, 0.4));

  float diffKey = max(dot(N, keyLight), 0.0);
  float diffFill = max(dot(N, fillLight), 0.0);

  // Subsurface scattering wrap approximation
  float subsurface = pow(max(0.0, dot(N, keyLight) * 0.5 + 0.5), 2.2);

  // Iridescent Fresnel rim (ENKHO obsidian navy -> electric cyan)
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.1);

  // Procedural matcap-style studio specular highlight
  vec3 H = normalize(keyLight + V);
  float spec = pow(max(dot(N, H), 0.0), 46.0);

  // Screen-space fluid ripple coupling
  vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
  float fluidEnergy = texture2D(uFluidMap, screenUv).r;

  // Traveling synaptic pulse along UV
  float pulse = smoothstep(0.4, 1.0, sin(vUv.x * 25.1327 - uTime * 2.4) * 0.5 + 0.5);

  vec3 baseColor = mix(uColorDeep, uColorMid, subsurface * 0.78 + diffFill * 0.25);
  // Navy body, cloud-white sheen, lime kept to a thin rim only
  baseColor += uColorCyan * (pow(fresnel, 1.6) * (0.34 + uCaseStudyAccent * 0.2));
  baseColor += mix(uColorMid, vec3(0.96, 0.97, 0.99), 0.5) * (vDisplacement * 0.9 + pulse * 0.08);
  baseColor += vec3(0.96, 0.97, 0.99) * spec * 0.65;
  baseColor += uColorCyan * fluidEnergy * 0.12;

  // Anti-banding dither
  baseColor += (ign(gl_FragCoord.xy) - 0.5) / 255.0;

  gl_FragColor = vec4(baseColor, 0.96);
}
