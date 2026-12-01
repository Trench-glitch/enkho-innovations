uniform float uTime;
uniform float uScrollVelocity;
uniform vec2 uPointer;
uniform vec2 uPointerVelocity;
uniform float uDeformStrength;
uniform float uMorphCaseStudy;

varying vec3 vNormalView;
varying vec3 vPositionView;
varying vec3 vWorldPos;
varying vec2 vUv;
varying float vDisplacement;

// Compact 3D harmonic wave field for tactile soft-body breath
float organicField(vec3 p, float t) {
  float n1 = sin(p.x * 2.4 + t * 1.35) * cos(p.y * 2.1 - t * 1.1) * sin(p.z * 2.6 + t * 0.95);
  float n2 = sin(p.x * 4.8 - t * 2.1 + p.z * 3.2) * 0.35;
  return n1 + n2;
}

void main() {
  vUv = uv;
  vec3 pos = position;
  vec3 norm = normalize(normal);

  // Soft-body breathing + case-study expansion harmonic
  float wave = organicField(pos, uTime);
  float disp = wave * (0.085 + uMorphCaseStudy * 0.06) * uDeformStrength;

  // Velocity-driven pointer stretch & magnetic pull in object space
  vec3 pointerTarget = vec3(uPointer.x * 1.65, uPointer.y * 1.35, 0.45);
  float distToPointer = distance(pos, pointerTarget);
  float influence = smoothstep(1.85, 0.0, distToPointer) * uDeformStrength;

  pos += norm * disp;
  pos.xy += uPointerVelocity * influence * 0.55;
  pos += normalize(pointerTarget - pos + vec3(0.0001)) * influence * 0.14;

  // Scroll-velocity axial stretch
  pos.y += pos.y * uScrollVelocity * 0.16 * uDeformStrength;

  vDisplacement = disp + influence * 0.4;

  vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
  vWorldPos = worldPosition.xyz;

  vec4 mvPosition = viewMatrix * worldPosition;
  vPositionView = -mvPosition.xyz;
  vNormalView = normalize(normalMatrix * norm);

  gl_Position = projectionMatrix * mvPosition;
}
