// check=1 (development only): walks the whole route in small steps and logs what a person
// would otherwise have to spot by eye. For every step it asks:
//   - does the straight line from the last place to this one pass through anything?
//   - is anything closer than 12 cm ahead, below or to a side?
//   - could the bare near wall be in the picture?
//   - how far did the look turn since the last step?
// It only reads the room; it changes nothing.
import * as THREE from 'three';
import type * as Three from 'three';
import { LEGS, STOPS } from '../../../lib/roomRoute.ts';
import { stops } from '../../../lib/studioHotspots.ts';
import type { Room, TargetId } from '../scene/room.js';

type Options = {
  room: Room;
  poseCamera: (cam: Three.PerspectiveCamera, p: number, z: number, look?: string) => void;
  camera: Three.PerspectiveCamera;
  tall: boolean;
};

export function run({ room, poseCamera, camera, tall }: Options) {
  const probe = camera.clone();
  room.scene.updateMatrixWorld(true);
  const solid: Three.Object3D[] = [];
  room.scene.traverse((o) => {
    const mesh = o as Three.Mesh;
    const m = mesh.material;
    if (mesh.isMesh && o.visible && m && !Array.isArray(m) && !m.transparent && m.side !== THREE.BackSide) solid.push(o);
  });
  const caster = new THREE.Raycaster();
  const NEAR = { z: 9.8, x: 2.3, y: 2.6 }; // the near wall (ROOM in room.js)
  const sides = [new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];
  const name = (o: Three.Object3D) => o.name || ((o as Three.Mesh).material && ((o as Three.Mesh).material as Three.Material).name) || (o.parent && o.parent.name) || 'something';
  const nearest = (origin: Three.Vector3, direction: Three.Vector3, far: number) => {
    caster.set(origin, direction); caster.near = 0; caster.far = far;
    const hits = caster.intersectObjects(solid, false);
    return hits.length ? hits[0] : null;
  };

  function walk(label: string, steps: number, pose: (cam: Three.PerspectiveCamera, k: number) => void) {
    const through = new Map<string, number>(), tight = new Map<string, number>();
    const wall: string[] = [];
    let widest = 0, widestAt = 0, sum = 0;
    const last = new THREE.Vector3(), lastLook = new THREE.Vector3(), look = new THREE.Vector3(), step = new THREE.Vector3(), corner = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      pose(probe, k);
      probe.getWorldDirection(look);
      if (i > 0) {
        const length = step.subVectors(probe.position, last).length();
        if (length > 1e-5) {
          const hit = nearest(last, step.normalize(), length);
          if (hit) through.set(name(hit.object), k);
        }
        const turn = THREE.MathUtils.radToDeg(lastLook.angleTo(look));
        sum += turn;
        if (turn > widest) { widest = turn; widestAt = k; }
      }
      for (const direction of [look, ...sides]) {
        const hit = nearest(probe.position, direction, 0.12);
        if (hit) { const n = name(hit.object); tight.set(n, Math.min(tight.get(n) ?? 9, hit.distance)); }
      }
      // The near wall is in the picture if a ray through the frame's edge reaches it inside the room.
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1], [-1, 0], [1, 0]]) {
        caster.setFromCamera(new THREE.Vector2(x, y), probe);
        const d = caster.ray.direction, o = caster.ray.origin;
        if (d.z <= 1e-6) continue;
        corner.copy(o).addScaledVector(d, (NEAR.z - o.z) / d.z);
        if (Math.abs(corner.x) <= NEAR.x && corner.y >= 0 && corner.y <= NEAR.y) { wall.push(k.toFixed(3)); break; }
      }
      last.copy(probe.position); lastLook.copy(look);
    }
    const list = <T,>(map: Map<string, T>, f: (entry: [string, T]) => string) => [...map].map(f).join('; ') || 'nothing';
    console.log('check ' + label + ': passes through ' + list(through, ([n, k]) => n + ' at ' + k.toFixed(3))
      + ' | closer than 12 cm to ' + list(tight, ([n, d]) => n + ' (' + (d * 100).toFixed(0) + ' cm)')
      + ' | near wall in sight at ' + (wall.length ? wall[0] + ' to ' + wall[wall.length - 1] + ' (' + wall.length + ' steps)' : 'no step')
      + ' | widest turn ' + widest.toFixed(2) + ' degrees in one step of ' + (100 / steps).toFixed(2) + '% at ' + widestAt.toFixed(3) + ', ' + sum.toFixed(0) + ' degrees in all');
  }

  // First prove the looking works: the floor must be found under the wide camera, and a
  // straight line through the sofa must be caught.
  const floor = nearest(new THREE.Vector3(0, 1.72, 9), new THREE.Vector3(0, -1, 0), 5);
  const a = new THREE.Vector3(0, 0.5, 5), b = new THREE.Vector3(-2, 0.5, 2.5);
  const sofa = nearest(a, b.clone().sub(a).normalize(), a.distanceTo(b));
  console.log('check itself: floor found ' + (floor ? floor.distance.toFixed(2) + ' m below the wide camera' : 'NOT FOUND')
    + '; a line through the sofa hits ' + (sofa ? name(sofa.object) + ' after ' + sofa.distance.toFixed(2) + ' m' : 'NOTHING (the check is broken)'));

  const shape = tall ? 'tall' : 'wide';
  for (let leg = 0; leg < LEGS; leg++) walk(shape + ' leg ' + leg + ' to ' + ((leg + 1) % LEGS), 80, (cam, k) => poseCamera(cam, (leg + k) / LEGS, 0));
  for (const [look, stop] of [['screen', 1], ['journal', 2], ['shelf', 3], ['frame', 5], ['projection', 6]] as const) if (look !== 'frame' || room.handles.gallery.length) walk(shape + ' moving close to the ' + look, 60, (cam, k) => poseCamera(cam, stop / LEGS, k, look));

  // The buttons on the things to click are hidden with a quick test (room.hidden). Compare that
  // with the real shapes, for each target's point, at every stop, and ask at its own stop:
  // can it be seen, is it inside the picture, and does a click on that point choose it?
  const onScreen = new THREE.Vector3();
  let faults = 0;
  for (let stop = 0; stop <= STOPS; stop++) {
    poseCamera(probe, stop / LEGS, 0);
    const wrong: string[] = [], unseen: string[] = [];
    for (const { id, stop: own, centre, box } of Object.values(room.handles.targets)) {
      const to = new THREE.Vector3(...centre), from = probe.position;
      onScreen.copy(to).project(probe);
      const inside = Math.abs(onScreen.x) < 1 && Math.abs(onScreen.y) < 1 && onScreen.z < 1;
      const mine = stops[stop - 1]?.id === own;
      if (!inside) { if (mine) wrong.push(id + ' is outside the picture at its own stop'); continue; }
      // A part of the thing itself in front of its own point does not hide it.
      const itself = new THREE.Box3(new THREE.Vector3(...box.min), new THREE.Vector3(...box.max)).expandByScalar(0.05);
      const met = nearest(from, to.clone().sub(from).normalize(), from.distanceTo(to) - 0.06);
      const hit = met && !itself.containsPoint(met.point) ? met : null;
      const quick = room.hidden(centre, probe);
      if (!!hit !== quick) wrong.push(id + ' (boxes say ' + (quick ? 'hidden' : 'seen') + ', the shapes say ' + (hit ? 'hidden by ' + name(hit.object) : 'seen') + ')');
      if (quick) unseen.push(id);
      if (!mine) continue;
      if (quick || hit) wrong.push(id + ' cannot be seen from its own stop');
      const picked: TargetId | undefined = room.pick({ x: onScreen.x, y: onScreen.y }, probe)?.target;
      if (picked !== id) wrong.push('a click on ' + id + ' chooses ' + (picked ?? 'nothing'));
    }
    faults += wrong.length;
    if (wrong.length) console.warn('check targets at stop ' + stop + ': FAIL ' + wrong.join('; '));
    else console.log('check targets at stop ' + stop + ': the quick test and the shapes agree' + (unseen.length ? '; out of sight: ' + unseen.join(', ') : ''));
  }
  console.log('check targets: ' + faults + ' faults');
  console.log('check done, ' + solid.length + ' solid things looked at');
}
