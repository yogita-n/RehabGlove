/**
 * Hand3D — procedural human hand, no external assets.
 *
 * Palm: a real hand-silhouette outline (thenar/hypothenar bulges, thumb
 * notch, wrist taper, gently scalloped knuckle row) built with
 * THREE.Shape + bezier curves, extruded with a bevel so every edge is
 * curved rather than a right angle. Kept deliberately plain — an earlier
 * pass added front/back volume domes and knuckle-ridge bumps on top of
 * this, but that read as lumpy/uneven, so it's back to just the outline +
 * wrist capsule (this is what's in the thumb-tuner reference).
 *
 * Fingers: capsule bone segments (rounded caps blend into the next joint,
 * no hard seams), a baked-in resting curl so the open pose doesn't look
 * bolt-straight, and a plain rounded fingertip (no nail geometry — also
 * matching the tuner; add a nail mesh back in if you want that detail).
 */
import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ─── Anatomical constants ──────────────────────────────────

const FINGERS = {
  thumb: {
    bones: [0.20, 0.155, 0.115],
    radii: [0.080, 0.070, 0.060],
    attach: [-0.255, -0.13, 0.05],
    // x is intentionally POSITIVE here — with this rig's rotation order,
    // negative x tilts the thumb's rest direction *backward* (behind the
    // palm), which was the actual bug: the thumb was leaning the wrong
    // way before any bending even happened. y dropped to 0 (was adding an
    // extra twist that made the bend axis hard to reason about); z alone
    // now handles the sideways swing away from the palm center.
    baseRot: [0.32, -0.01, 0.50],
    restCurl: [0.15, 0.18, 0.15],
    spreadRot: 0.0,
    maxBend: [0.55, 0.55, 0.5],
    // Flip this to -1 in-browser if pinching still curls the wrong way —
    // I can't render this myself, so this is the one value worth eyeballing
    // and toggling directly if the direction is still off.
    bendSign: -1,
  },
  index: {
    bones: [0.28, 0.19, 0.135],
    radii: [0.068, 0.057, 0.051],
    attach: [-0.175, 0.27, 0.0],
    baseRot: [0.0, 0.0, -0.07],
    restCurl: [0.10, 0.14, 0.12],
    spreadRot: -0.065,
    maxBend: [0.95, 1.05, 0.85],
  },
  middle: {
    bones: [0.31, 0.205, 0.145],
    radii: [0.072, 0.065, 0.059],
    attach: [0.0, 0.30, 0.0],
    baseRot: [0.0, 0.0, 0.0],
    restCurl: [0.11, 0.15, 0.13],
    spreadRot: 0.0,
    maxBend: [0.95, 1.05, 0.85],
  },
  ring: {
    bones: [0.285, 0.19, 0.135],
    radii: [0.066, 0.059, 0.053],
    attach: [0.18, 0.27, 0.0],
    baseRot: [0.0, 0.0, 0.06],
    restCurl: [0.11, 0.15, 0.13],
    spreadRot: 0.055,
    maxBend: [0.95, 1.05, 0.85],
  },
  pinky: {
    bones: [0.21, 0.145, 0.105],
    radii: [0.053, 0.046, 0.040],
    attach: [0.33, 0.16, -0.01],
    baseRot: [0.02, 0.0, 0.15],
    restCurl: [0.14, 0.18, 0.14],
    spreadRot: 0.15,
    maxBend: [0.95, 1.05, 0.85],
  },
};

// ─── Materials ─────────────────────────────────────────────

function useSkinMaterials(mode) {
  return useMemo(() => {
    if (mode === 'target') {
      const mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#2dd4bf'),
        transparent: true,
        opacity: 0.18,
        roughness: 0.4,
        metalness: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const jointMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#2dd4bf'),
        transparent: true,
        opacity: 0.28,
        roughness: 0.3,
        metalness: 0.1,
        depthWrite: false,
      });
      const nailMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#7ef7f0'),
        transparent: true,
        opacity: 0.35,
        roughness: 0.15,
        metalness: 0.1,
        depthWrite: false,
      });
      return { bone: mat, joint: jointMat, nail: nailMat, palm: mat };
    }

    const skinColor = new THREE.Color('#d1997a');
    const skinDark = new THREE.Color('#c08862');
    const jointColor = new THREE.Color('#cc8a6c');

    const bone = new THREE.MeshPhysicalMaterial({
      color: skinColor,
      roughness: 0.72,
      metalness: 0.0,
      sheen: 0.2,
      sheenColor: new THREE.Color('#ffcba4'),
      clearcoat: 0.06,
      clearcoatRoughness: 0.75,
      transmission: 0.06,
      thickness: 0.6,
      ior: 1.35,
    });

    const joint = new THREE.MeshPhysicalMaterial({
      color: jointColor,
      roughness: 0.66,
      metalness: 0.0,
      sheen: 0.25,
      sheenColor: new THREE.Color('#ffcba4'),
      transmission: 0.05,
      thickness: 0.5,
      ior: 1.35,
    });

    const palm = new THREE.MeshPhysicalMaterial({
      color: skinDark,
      roughness: 0.75,
      metalness: 0.0,
      sheen: 0.15,
      sheenColor: new THREE.Color('#e8a87c'),
      transmission: 0.04,
      thickness: 0.8,
      ior: 1.35,
    });

    const nail = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#f0d3c5'),
      roughness: 0.18,
      metalness: 0.0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });

    return { bone, joint, nail, palm };
  }, [mode]);
}

// ─── Bone segment — capsule so it blends smoothly into the next joint ──

function BoneSeg({ length, radius, mat }) {
  const capLen = Math.max(length - radius * 1.1, length * 0.35);
  const geo = useMemo(
    () => new THREE.CapsuleGeometry(radius, capLen, 6, 12),
    [radius, capLen]
  );
  return (
    <mesh geometry={geo} position={[0, length / 2, 0]}>
      <primitive object={mat} attach="material" />
    </mesh>
  );
}

function Knuckle({ r, mat, wide = false }) {
  return (
    <mesh scale={[wide ? 1.05 : 1.02, wide ? 0.92 : 1.0, wide ? 0.95 : 1.0]}>
      <sphereGeometry args={[r, 12, 10]} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
}

// ─── Full finger ────────────────────────────────────────────

function Finger({ def, bendAmount, mats }) {
  const j1 = useRef();
  const j2 = useRef();
  const j3 = useRef();

  const [b0len, b1len, b2len] = def.bones;
  const [b0r, b1r, b2r] = def.radii;
  const [m0, m1, m2] = def.maxBend;
  const [c0, c1, c2] = def.restCurl;
  // Every finger's `attach` rotation is nearly flat (small z spread only),
  // so bending on local X reliably curls the tip forward toward the palm.
  // The thumb's `attach` rotation is a big compound X/Y/Z twist (needed to
  // angle it into opposition), which also twists what direction its local
  // X-axis points in world space — with the default sign, the *pinch*
  // motion ends up swinging the tip backward/away instead of toward the
  // fingertips. `bendSign` flips only that dynamic pinch contribution; the
  // resting-curl offset (c0/c1/c2) always keeps its original sign so the
  // thumb's un-bent rest pose stays exactly what `baseRot` was tuned for.
  const dynSign = def.bendSign ?? -1;

  useFrame(() => {
    const bend = Math.max(0, Math.min(1, bendAmount));
    if (j1.current) j1.current.rotation.x = -c0 + dynSign * bend * m0;
    if (j2.current) j2.current.rotation.x = -c1 + dynSign * bend * m1;
    if (j3.current) j3.current.rotation.x = -c2 + dynSign * bend * m2;
  });

  return (
    <group>
      <Knuckle r={b0r * 1.12} mat={mats.joint} wide />
      <group ref={j1}>
        <BoneSeg length={b0len} radius={b0r} mat={mats.bone} />
        <group position={[0, b0len, 0]}>
          <Knuckle r={b1r * 1.05} mat={mats.joint} />
          <group ref={j2}>
            <BoneSeg length={b1len} radius={b1r} mat={mats.bone} />
            <group position={[0, b1len, 0]}>
              <Knuckle r={b2r * 1.02} mat={mats.joint} />
              <group ref={j3}>
                <BoneSeg length={b2len} radius={b2r} mat={mats.bone} />
                <group position={[0, b2len, 0]}>
                  <mesh scale={[1.0, 0.8, 0.95]}>
                    <sphereGeometry args={[b2r * 0.95, 10, 10]} />
                    <primitive object={mats.joint} attach="material" />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

// ─── Palm — real hand-silhouette outline, not a box ────────────────────
//
// Traced as a closed bezier path in the XY plane (same coordinate frame
// the finger `attach` points use), then extruded with a bevel so every
// edge is rounded. Landmarks going counter-clockwise from the wrist:
//   wrist-left → thenar bulge (thumb-side mound) → thumb notch →
//   index knuckle → gentle scallop across the knuckle row → pinky
//   knuckle → hypothenar bulge (pinky-side mound) → wrist-right →
//   back across the wrist to close.

function buildPalmOutline() {
  const s = new THREE.Shape();
  s.moveTo(-0.20, -0.40);
  s.bezierCurveTo(-0.27, -0.27, -0.26, -0.07, -0.23, 0.045);
  s.bezierCurveTo(-0.24, 0.12, -0.21, 0.21, -0.185, 0.27);
  s.bezierCurveTo(-0.16, 0.30, -0.07, 0.31, 0.0, 0.31);
  s.bezierCurveTo(0.07, 0.31, 0.15, 0.30, 0.18, 0.27);
  s.bezierCurveTo(0.22, 0.24, 0.27, 0.21, 0.32, 0.16);
  s.bezierCurveTo(0.355, 0.12, 0.34, 0.02, 0.30, -0.07);
  s.bezierCurveTo(0.27, -0.18, 0.245, -0.29, 0.22, -0.40);
  s.bezierCurveTo(0.10, -0.455, -0.10, -0.455, -0.20, -0.40);
  return s;
}

function Palm({ mat }) {
  const outlineGeo = useMemo(() => {
    const shape = buildPalmOutline();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.17,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.04,
      bevelSegments: 8,
      curveSegments: 16,
    });
    geo.translate(0, 0, -0.1275); // center on z=0
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <group>
      {/* Core silhouette — curved edges everywhere, no right angles */}
      <mesh geometry={outlineGeo}>
        <primitive object={mat} attach="material" />
      </mesh>

      {/* Wrist taper */}
      <mesh position={[0, -0.46, 0]}>
        <capsuleGeometry args={[0.1, 0.18, 8, 10]} />
        <primitive object={mat} attach="material" />
      </mesh>
    </group>
  );
}

// ─── Main export ────────────────────────────────────────────

export default function Hand3D({ mode = 'patient', flexValues = {}, handPose = {} }) {
  const groupRef = useRef();
  const mats = useSkinMaterials(mode);

  useFrame(() => {
    if (!groupRef.current) return;
    const g = groupRef.current.rotation;
    const pitch = ((handPose.pitch || 0) * Math.PI) / 180;
    const roll = ((handPose.roll || 0) * Math.PI) / 180;
    const yaw = ((handPose.yaw || 0) * Math.PI) / 180;
    g.x += (pitch * 0.12 - g.x) * 0.08;
    g.z += (roll * 0.12 - g.z) * 0.08;
    g.y += (yaw * 0.04 - g.y) * 0.08;
  });

  return (
    <group ref={groupRef} position={[0, -0.23, 0]} scale={1.09}>
      <Palm mat={mats.palm} />
      {Object.entries(FINGERS).map(([name, def]) => (
        <group
          key={name}
          position={def.attach}
          rotation={[
            def.baseRot[0],
            def.baseRot[1] + def.spreadRot,
            def.baseRot[2],
          ]}
        >
          <Finger def={def} bendAmount={flexValues[name] || 0} mats={mats} />
        </group>
      ))}
    </group>
  );
}