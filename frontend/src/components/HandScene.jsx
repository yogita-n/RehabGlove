/**
 * HandScene — React Three Fiber canvas with realistic skin lighting.
 * 
 * Lighting rig designed for human skin:
 *   - Warm key light (simulates indoor therapy room)
 *   - Cool fill light (ambient skylight)
 *   - Rim light for separation
 *   - Environment map for subtle reflections on nails/clearcoat
 */
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, ContactShadows, useHelper } from '@react-three/drei';
import Hand3D from './Hand3D';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

// Target poses per exercise and state
const TARGET_POSES = {
  open_close_v1: {
    open:  { thumb: 0.0, index: 0.0, middle: 0.0, ring: 0.0, pinky: 0.0 },
    close: { thumb: 0.85, index: 0.85, middle: 0.85, ring: 0.85, pinky: 0.85 },
  },
  grasp_release_v1: {
    open:  { thumb: 0.0,  index: 0.0,  middle: 0.0,  ring: 0.0,  pinky: 0.0 },
    close: { thumb: 0.90, index: 0.92, middle: 0.92, ring: 0.88, pinky: 0.75 },
  },
  pinch_v1: {
    open:  { thumb: 0.0,  index: 0.0,  middle: 0.04, ring: 0.04, pinky: 0.04 },
    close: { thumb: 0.78, index: 0.78, middle: 0.04, ring: 0.04, pinky: 0.04 },
  },
};

function SkinLighting() {
  return (
    <>
      {/* Warm key light — upper right, simulates window */}
      <directionalLight
        position={[3, 5, 3]}
        intensity={1.6}
        color="#fff5e0"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      {/* Cool fill — left side, skylight */}
      <directionalLight
        position={[-4, 3, 1]}
        intensity={0.5}
        color="#c8d8ff"
      />
      {/* Rim light — behind, separates hand from bg */}
      <directionalLight
        position={[0, 2, -5]}
        intensity={0.4}
        color="#ffe8d0"
      />
      {/* Under-fill — softens harsh shadows */}
      <directionalLight
        position={[0, -3, 2]}
        intensity={0.2}
        color="#ffffff"
      />
      {/* Ambient — very low, just kills pure blacks */}
      <ambientLight intensity={0.25} color="#d4c8ff" />
    </>
  );
}

export default function HandScene({ liveState }) {
  const exerciseId    = liveState?.exercise_id    || 'open_close_v1';
  const exerciseState = liveState?.exercise_state || 'idle';

  const targetFlex = useMemo(() => {
    const poses = TARGET_POSES[exerciseId] || TARGET_POSES.open_close_v1;
    const isClose = exerciseState.includes('clos') ||
                    exerciseState.includes('grasp') ||
                    exerciseState.includes('pinch');
    return isClose ? poses.close : poses.open;
  }, [exerciseId, exerciseState]);

  const patientFlex = liveState?.norm_flex || { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 };
  const handPose    = liveState?.hand_pose  || { pitch: 0, roll: 0, yaw: 0 };

  return (
    <div className="hand-scene-container">
      {/* Overlay */}
      <div className="scene-overlay">
        <span className="badge badge-teal">
          {liveState ? '● LIVE' : '○ WAITING'}
        </span>
        {exerciseState !== 'idle' && (
          <span className="badge badge-blue">
            {exerciseState.replace(/_/g, ' ')}
          </span>
        )}
      </div>

      {/* Legend */}
      <div className="scene-legend">
        <div className="legend-item">
          <div className="legend-dot" style={{ background: '#c8956c' }} />
          Patient Hand
        </div>
        <div className="legend-item">
          <div className="legend-dot" style={{ background: '#2dd4bf', opacity: 0.6 }} />
          Target Pose
        </div>
      </div>

      <Canvas
        camera={{ position: [0, 0.6, 2.8], fov: 42 }}
        shadows
        style={{ background: 'transparent' }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
      >
        <SkinLighting />

        {/* Subtle environment for nail/clearcoat reflections */}
        <Environment preset="apartment" />

        {/* Target hand (ghost) — left */}
        <group position={[-0.62, 0, 0]}>
          <Hand3D
            mode="target"
            flexValues={targetFlex}
            handPose={{ pitch: 0, roll: 0, yaw: 0 }}
          />
        </group>

        {/* Patient hand (live) — right */}
        <group position={[0.62, 0, 0]}>
          <Hand3D
            mode="patient"
            flexValues={patientFlex}
            handPose={handPose}
          />
        </group>

        {/* Realistic ground shadow */}
        <ContactShadows
          position={[0, -0.75, 0]}
          opacity={0.45}
          scale={5}
          blur={2.5}
          far={2}
          color="#2a1a0a"
        />

        <OrbitControls
          enablePan={false}
          minDistance={1.8}
          maxDistance={5}
          minPolarAngle={Math.PI * 0.05}
          maxPolarAngle={Math.PI * 0.65}
          autoRotate={!liveState}
          autoRotateSpeed={0.6}
          target={[0, 0, 0]}
        />
      </Canvas>
    </div>
  );
}
