import * as THREE from 'three';
import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import type { CharacterClass } from '@/game/types';
import { CLASS_BY_ID } from '@/game/types';

interface Props {
  position: [number, number, number];
  facing: THREE.Vector3;           // where they should face (center of table)
  className?: CharacterClass;
  charName?: string;
  claimed: boolean;
  isActive: boolean;
  isMe: boolean;
  seatIndex: number;
  event: string;
  eventPulse: number;
}

/** Stylized low-poly seated character + chair + rim-lit accent item.
 *  Cinematic silhouettes — not cartoon. */
export function Character({
  position, facing, className, charName, claimed, isActive, isMe, seatIndex, event, eventPulse,
}: Props) {
  const group = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Mesh>(null);
  const accentRef = useRef<THREE.PointLight>(null);

  const cls = className ? CLASS_BY_ID[className] : null;
  const accent = cls?.accentHex ?? '#8a6a3a';

  // Deterministic per-seat phase offsets for idle
  const phase = useMemo(() => seatIndex * 1.37, [seatIndex]);

  useFrame((state) => {
    if (!group.current || !bodyRef.current) return;
    const t = state.clock.elapsedTime;

    // Base idle: subtle breathing
    const breathe = Math.sin(t * 1.4 + phase) * 0.012;
    bodyRef.current.position.y = breathe;

    // Class-specific idle
    let leanX = 0, leanZ = 0, headTilt = 0;
    switch (className) {
      case 'fighter': // rolls neck occasionally
        headTilt = Math.sin(t * 0.6 + phase) * 0.08;
        break;
      case 'wizard': // tracing finger across a book — head down, subtle sway
        leanZ = 0.05 + Math.sin(t * 0.4 + phase) * 0.015;
        headTilt = -0.2 + Math.sin(t * 0.5) * 0.04;
        break;
      case 'rogue': // coin spin — lean back
        leanZ = -0.04;
        headTilt = Math.sin(t * 1.8 + phase) * 0.06;
        break;
      case 'cleric': // prayer
        headTilt = -0.1 + Math.sin(t * 0.8 + phase) * 0.02;
        break;
      case 'ranger': // glance at windows
        headTilt = Math.sin(t * 0.35 + phase) > 0.7 ? 0.15 : 0;
        break;
      case 'paladin': // perfectly upright
        headTilt = 0;
        break;
    }

    // Active player — lean in
    if (isActive) leanZ += 0.09;

    bodyRef.current.rotation.x = leanZ * 0.5;
    if (headRef.current) headRef.current.rotation.x = headTilt;
    bodyRef.current.rotation.z = leanX;

    // Face the table center
    const dir = new THREE.Vector3().subVectors(facing, new THREE.Vector3(position[0], 0, position[2]));
    group.current.rotation.y = Math.atan2(dir.x, dir.z);

    // Event reactions
    if (event === 'fireball' && className === 'wizard') {
      // Wizard stands + raises arms briefly
      const s = Math.max(0, 1 - (t % 4));
      bodyRef.current.position.y = breathe + s * 0.15;
    }
    if (event === 'betrayal') {
      // all characters freeze + stare
      bodyRef.current.rotation.x = -0.05;
    }

    // Accent light flicker
    if (accentRef.current) accentRef.current.intensity = 0.8 + Math.sin(t * 2 + phase) * 0.15;
  });

  if (!claimed) {
    // Empty chair
    return (
      <group position={position}>
        <Chair accent={undefined} />
      </group>
    );
  }

  return (
    <group ref={group} position={position}>
      <Chair accent={accent} active={isActive} />

      {/* Character body */}
      <group ref={bodyRef} position={[0, 0, -0.1]}>
        {/* Cloaked torso — tapered prism */}
        <mesh position={[0, 1.05, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.36, 0.85, 8]} />
          <meshStandardMaterial color="#14100a" roughness={0.95} />
        </mesh>
        {/* Shoulders/cloak rim */}
        <mesh position={[0, 1.42, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.3, 0.12, 8]} />
          <meshStandardMaterial color={accent} roughness={0.55} emissive={accent} emissiveIntensity={0.35} metalness={0.3} />
        </mesh>
        {/* Head */}
        <mesh ref={headRef} position={[0, 1.62, 0]} castShadow>
          <sphereGeometry args={[0.16, 16, 12]} />
          <meshStandardMaterial color="#1a140e" roughness={0.95} />
        </mesh>
        {/* Hood peak */}
        <mesh position={[0, 1.68, -0.02]} castShadow>
          <coneGeometry args={[0.2, 0.22, 8]} />
          <meshStandardMaterial color="#0c0806" roughness={1} />
        </mesh>
        {/* Face shadow — we don't render a face; rim light defines silhouette */}

        {/* Arms resting on table */}
        <mesh position={[-0.25, 0.95, 0.2]} rotation={[-0.4, 0, 0.15]} castShadow>
          <cylinderGeometry args={[0.07, 0.08, 0.5, 6]} />
          <meshStandardMaterial color="#120e08" roughness={0.95} />
        </mesh>
        <mesh position={[0.25, 0.95, 0.2]} rotation={[-0.4, 0, -0.15]} castShadow>
          <cylinderGeometry args={[0.07, 0.08, 0.5, 6]} />
          <meshStandardMaterial color="#120e08" roughness={0.95} />
        </mesh>

        {/* Class accent item on the table in front (small, atmospheric) */}
        <ClassAccent className={className!} accent={accent} phase={phase} />
      </group>

      {/* Name plate scratched into chair back — only render if facing camera reasonably */}
      <Text
        position={[0, 1.95, 0.05]}
        fontSize={0.08}
        color="#c8a868"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.003}
        outlineColor="#000"
        rotation={[0, Math.PI, 0]}
      >
        {charName ?? ''}
      </Text>

      {/* Tankard on the table in front of the seat */}
      <group position={[0, 0.95, 0.35]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.09, 0.08, 0.18, 14]} />
          <meshStandardMaterial color="#3a2a1a" roughness={0.7} metalness={0.2} />
        </mesh>
        {/* Turn ring */}
        {isActive && <TurnRing event={event} />}
      </group>

      {/* Accent rim light colored by class */}
      <pointLight ref={accentRef} position={[0, 1.5, 0.2]} color={accent} distance={1.8} decay={2} intensity={0.9} />

      {/* "Me" indicator — golden ground glow */}
      {isMe && (
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.5, 0.62, 32]} />
          <meshBasicMaterial color="#f0c266" transparent opacity={0.25} />
        </mesh>
      )}
    </group>
  );
}

function Chair({ accent, active }: { accent?: string; active?: boolean }) {
  return (
    <group>
      {/* Seat */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 0.08, 0.55]} />
        <meshStandardMaterial color={active ? '#2c1f14' : '#1d1410'} roughness={0.9}
          emissive={accent && active ? accent : '#000'} emissiveIntensity={active ? 0.15 : 0} />
      </mesh>
      {/* Back */}
      <mesh position={[0, 1.1, -0.23]} castShadow>
        <boxGeometry args={[0.55, 1.3, 0.06]} />
        <meshStandardMaterial color="#20160e" roughness={0.95} />
      </mesh>
      {/* Legs */}
      {[[-0.24, -0.22], [0.24, -0.22], [-0.24, 0.22], [0.24, 0.22]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.22, z]} castShadow>
          <boxGeometry args={[0.06, 0.45, 0.06]} />
          <meshStandardMaterial color="#17100a" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function ClassAccent({ className, accent, phase }: { className: CharacterClass; accent: string; phase: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (!ref.current) return;
    // Coin spin for rogue, book pages flutter for wizard, slow pulse for others
    if (className === 'rogue') ref.current.rotation.y = t * 3 + phase;
    else if (className === 'wizard') ref.current.rotation.z = Math.sin(t * 1.2 + phase) * 0.05;
    else ref.current.rotation.y = Math.sin(t * 0.6 + phase) * 0.08;
  });

  const emissiveIntensity = 0.9;

  switch (className) {
    case 'wizard':
      // Small floating book
      return (
        <mesh ref={ref} position={[0, 0.98, 0.25]} rotation={[-0.2, 0, 0]}>
          <boxGeometry args={[0.25, 0.03, 0.18]} />
          <meshStandardMaterial color="#2a1a0a" emissive={accent} emissiveIntensity={0.4} roughness={0.6} />
        </mesh>
      );
    case 'fighter':
      // Whetstone + axe head peek
      return (
        <group position={[0, 0.96, 0.25]}>
          <mesh>
            <boxGeometry args={[0.18, 0.04, 0.08]} />
            <meshStandardMaterial color="#6a6a72" metalness={0.4} roughness={0.6} />
          </mesh>
          <mesh ref={ref} position={[0.12, 0.02, 0]}>
            <boxGeometry args={[0.02, 0.1, 0.12]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={emissiveIntensity * 0.3} metalness={0.7} roughness={0.25} />
          </mesh>
        </group>
      );
    case 'rogue':
      // Spinning coin
      return (
        <mesh ref={ref} position={[0, 1.0, 0.22]}>
          <cylinderGeometry args={[0.06, 0.06, 0.01, 16]} />
          <meshStandardMaterial color={accent} metalness={0.95} roughness={0.2} emissive={accent} emissiveIntensity={0.3} />
        </mesh>
      );
    case 'cleric':
      // Prayer beads — small ring
      return (
        <mesh ref={ref} position={[0, 0.97, 0.24]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.08, 0.012, 8, 24]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={emissiveIntensity} roughness={0.3} />
        </mesh>
      );
    case 'ranger':
      // Arrow shaft
      return (
        <mesh ref={ref} position={[0, 0.96, 0.24]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.008, 0.008, 0.26, 6]} />
          <meshStandardMaterial color="#c8b48a" emissive={accent} emissiveIntensity={0.2} roughness={0.8} />
        </mesh>
      );
    case 'paladin':
      // Holy sigil
      return (
        <mesh ref={ref} position={[0, 0.98, 0.24]}>
          <torusGeometry args={[0.07, 0.01, 8, 24]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={emissiveIntensity} metalness={0.8} roughness={0.2} />
        </mesh>
      );
  }
}

function TurnRing({ event }: { event: string }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (!ref.current) return;
    ref.current.rotation.z = t * 0.8;
    const mat = ref.current.material as THREE.MeshBasicMaterial;
    const pulse = 0.7 + Math.sin(t * 3) * 0.3;
    (mat as any).opacity = pulse;
  });
  const color = event === 'betrayal' ? '#a81818' : '#f0c266';
  return (
    <mesh ref={ref} position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.15, 0.22, 32]} />
      <meshBasicMaterial color={color} transparent opacity={0.8} />
    </mesh>
  );
}
