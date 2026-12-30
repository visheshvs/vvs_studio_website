// ADDED for this site (not in LeafThrough): the boards of a hardcover book. A board is as stiff as
// the pages are soft: it has a thickness, reaches a little past the pages on its three outer edges
// and only ever turns about the spine. The first and the last sheet are boards when `covers.hard`.
import * as THREE from 'three'
import type { ResolvedSettings } from '../options'
import type { SharedResources } from '../shared'

/** A board is thick: nothing shows through it. */
export const boardSettings = (settings: ResolvedSettings): ResolvedSettings => ({ ...settings, paper: { ...settings.paper, showThrough: 0 } })

export const boardChunk = ({ covers }: ResolvedSettings) => /* glsl */ `
  uniform vec2 uFlipRotation;
  uniform float uStackGap; // how high the board lies
  attribute vec3 aNoise;   // 1 on the face with the front print, -1 on the other

  vec3 sheetPosition(vec2 uv, float face) {
    float x = uv.x * ${(1 + covers.overhang).toFixed(5)};
    float y = (uv.y - 0.5) * (SHEET_ASPECT + ${(2 * covers.overhang).toFixed(5)});
    float z = face * ${(covers.thickness / 2).toFixed(5)};
    return vec3(x * uFlipRotation.x - z * uFlipRotation.y, y, x * uFlipRotation.y + z * uFlipRotation.x + uStackGap);
  }
`

// Two faces and the rim between them. Both faces run the same way round, so the paper's own shader
// prints the front picture on one side and the back picture on the other.
function createBoardGeometry() {
  const uv: number[] = []
  const face: number[] = []
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]]
  const quad = (points: [number[], number][]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [[u, v], side] = points[i]
      uv.push(u, v)
      face.push(side, side, side)
    }
  }
  quad(corners.map((c) => [c, 1]))
  quad(corners.map((c) => [c, -1]))
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % 4]
    quad([[p, 1], [p, -1], [q, -1], [q, 1]])
  })
  const geometry = new THREE.BufferGeometry()
  const flat = uv.flatMap((n, i) => (i % 2 ? [n, 0] : [n]))
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(flat.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('aNoise', new THREE.Float32BufferAttribute(face, 3))
  return geometry
}

export function sharedBoardGeometry(shared: SharedResources) {
  return { geometry: shared.acquire('board-geometry', createBoardGeometry), release: () => shared.release('board-geometry') }
}
