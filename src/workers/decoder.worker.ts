/**
 * Off-thread asset & high-poly sculptural mesh generator / Draco-KTX2 pipeline worker.
 * Streams high-resolution neural torus-knot & blue-noise buffers without blocking 60/120fps main thread.
 */

export interface WorkerDecodeRequest {
  type: 'GENERATE_HIGH_POLY_SCULPTURE' | 'DECODE_BUFFER';
  radialSegments?: number;
  tubularSegments?: number;
}

self.onmessage = (event: MessageEvent<WorkerDecodeRequest>) => {
  const { type, radialSegments = 48, tubularSegments = 260 } = event.data;

  if (type === 'GENERATE_HIGH_POLY_SCULPTURE') {
    // Generate high-poly p=3, q=4 sculptural neural knot geometry off the main thread
    const p = 3;
    const q = 4;
    const radius = 1.18;
    const tube = 0.34;

    const vertexCount = (tubularSegments + 1) * (radialSegments + 1);
    const positions = new Float32Array(vertexCount * 3);
    const normals = new Float32Array(vertexCount * 3);
    const uvs = new Float32Array(vertexCount * 2);
    const indices = new Uint32Array(tubularSegments * radialSegments * 6);

    const p1 = [0, 0, 0];
    const p2 = [0, 0, 0];

    const sampleKnot = (u: number, out: number[]) => {
      const cu = Math.cos(u);
      const su = Math.sin(u);
      const quOverP = (q / p) * u;
      const cs = Math.cos(quOverP);
      out[0] = radius * (2 + cs) * 0.5 * cu;
      out[1] = radius * (2 + cs) * su * 0.5;
      out[2] = radius * Math.sin(quOverP) * 0.5;
    };

    let vIdx = 0;
    let uvIdx = 0;

    for (let i = 0; i <= tubularSegments; i++) {
      const u = (i / tubularSegments) * p * Math.PI * 2;
      sampleKnot(u, p1);
      sampleKnot(u + 0.01, p2);

      // Tangent T = p2 - p1
      let tx = p2[0] - p1[0];
      let ty = p2[1] - p1[1];
      let tz = p2[2] - p1[2];

      // Normal & Binormal
      let nx = p2[0] + p1[0];
      let ny = p2[1] + p1[1];
      let nz = p2[2] + p1[2];

      // Cross T x N -> B
      let bx = ty * nz - tz * ny;
      let by = tz * nx - tx * nz;
      let bz = tx * ny - ty * nx;

      // Cross B x T -> N
      nx = by * tz - bz * ty;
      ny = bz * tx - bx * tz;
      nz = bx * ty - by * tx;

      const bLen = Math.hypot(bx, by, bz) || 1;
      bx /= bLen; by /= bLen; bz /= bLen;

      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen; ny /= nLen; nz /= nLen;

      // Subtle sculptural organic modulation along knot arc
      const organicPulse = 1 + 0.16 * Math.sin(u * 3.0);

      for (let j = 0; j <= radialSegments; j++) {
        const v = (j / radialSegments) * Math.PI * 2;
        const cx = -tube * organicPulse * Math.cos(v);
        const cy = tube * organicPulse * Math.sin(v);

        const vx = p1[0] + (cx * nx + cy * bx);
        const vy = p1[1] + (cx * ny + cy * by);
        const vz = p1[2] + (cx * nz + cy * bz);

        positions[vIdx] = vx;
        positions[vIdx + 1] = vy;
        positions[vIdx + 2] = vz;

        let nvx = vx - p1[0];
        let nvy = vy - p1[1];
        let nvz = vz - p1[2];
        const nvLen = Math.hypot(nvx, nvy, nvz) || 1;

        normals[vIdx] = nvx / nvLen;
        normals[vIdx + 1] = nvy / nvLen;
        normals[vIdx + 2] = nvz / nvLen;

        uvs[uvIdx] = i / tubularSegments;
        uvs[uvIdx + 1] = j / radialSegments;

        vIdx += 3;
        uvIdx += 2;
      }
    }

    let iIdx = 0;
    for (let j = 1; j <= tubularSegments; j++) {
      for (let i = 1; i <= radialSegments; i++) {
        const a = (radialSegments + 1) * (j - 1) + (i - 1);
        const b = (radialSegments + 1) * j + (i - 1);
        const c = (radialSegments + 1) * j + i;
        const d = (radialSegments + 1) * (j - 1) + i;

        indices[iIdx++] = a;
        indices[iIdx++] = b;
        indices[iIdx++] = d;

        indices[iIdx++] = b;
        indices[iIdx++] = c;
        indices[iIdx++] = d;
      }
    }

    (self as unknown as Worker).postMessage(
      {
        type: 'HIGH_POLY_READY',
        positions,
        normals,
        uvs,
        indices,
      },
      [positions.buffer, normals.buffer, uvs.buffer, indices.buffer]
    );
  }
};
