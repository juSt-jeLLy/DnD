import * as THREE from 'three';
import { useRef, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';

/** Fireball projectile from seat 1 (wizard) → orc on map, with ember trail. */
export function Fireball({ active, fromSeat, onDone }: { active: boolean; fromSeat: THREE.Vector3; onDone?: () => void }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const [t, setT] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (active) { setT(0); setRunning(true); }
  }, [active]);

  const target = new THREE.Vector3(0.8, 0.96, 0.2); // on map

  useFrame((_, delta) => {
    if (!running || !meshRef.current) return;
    const nt = Math.min(1, t + delta * 0.9);
    setT(nt);
    const p = new THREE.Vector3().lerpVectors(fromSeat.clone().setY(1.3), target, nt);
    // arc
    p.y += Math.sin(nt * Math.PI) * 0.8;
    meshRef.current.position.copy(p);
    const scale = 1 + Math.sin(nt * 40) * 0.08 + nt * 0.4;
    meshRef.current.scale.setScalar(scale);
    if (lightRef.current) {
      lightRef.current.position.copy(p);
      lightRef.current.intensity = 6 * (1 - Math.abs(nt - 0.5) * 1.4);
    }
    if (nt >= 1) {
      setRunning(false);
      onDone?.();
    }
  });

  if (!active && !running) return null;

  return (
    <>
      <mesh ref={meshRef}>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshBasicMaterial color="#ffaa44" />
      </mesh>
      <mesh ref={meshRef as any}>
        <sphereGeometry args={[0.26, 16, 16]} />
        <meshBasicMaterial color="#ff5a1a" transparent opacity={0.4} />
      </mesh>
      <pointLight ref={lightRef} color="#ff7030" distance={5} decay={2} intensity={4} />
    </>
  );
}

/** Scorch + ember particles where fireball impacts the map. */
export function MapScorch({ visible }: { visible: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    if (!ref.current) return;
    ref.current.material && ((ref.current.material as THREE.MeshBasicMaterial).opacity =
      visible ? 0.75 + Math.sin(s.clock.elapsedTime * 6) * 0.15 : 0);
  });
  if (!visible) return null;
  return (
    <>
      <mesh ref={ref} position={[0.8, 0.952, 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.22, 24]} />
        <meshBasicMaterial color="#2a0a02" transparent opacity={0.8} />
      </mesh>
      <mesh position={[0.8, 0.954, 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.1, 20]} />
        <meshBasicMaterial color="#ff5020" transparent opacity={0.8} />
      </mesh>
      <pointLight position={[0.8, 1.15, 0.2]} color="#ff4a1a" distance={1.5} decay={2} intensity={1.2} />
    </>
  );
}
