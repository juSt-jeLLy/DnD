import * as THREE from 'three';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

/** Round oak table. */
export function Table() {
  return (
    <group>
      {/* Tabletop */}
      <mesh position={[0, 0.85, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[2.2, 2.2, 0.18, 96]} />
        <meshStandardMaterial
          color="#3a281a"
          roughness={0.72}
          metalness={0.05}
          emissive="#1a0e05"
          emissiveIntensity={0.08}
        />
      </mesh>
      {/* Thin darker rim */}
      <mesh position={[0, 0.76, 0]}>
        <cylinderGeometry args={[2.22, 2.22, 0.02, 96]} />
        <meshStandardMaterial color="#1f140a" roughness={0.9} />
      </mesh>

      {/* Pedestal */}
      <mesh position={[0, 0.35, 0]} castShadow>
        <cylinderGeometry args={[0.7, 1.0, 0.7, 20]} />
        <meshStandardMaterial color="#241710" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <cylinderGeometry args={[1.3, 1.5, 0.1, 20]} />
        <meshStandardMaterial color="#1c120a" roughness={1} />
      </mesh>

      {/* Stone floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <circleGeometry args={[14, 48]} />
        <meshStandardMaterial color="#14100c" roughness={1} />
      </mesh>
    </group>
  );
}

/** Round parchment map on the table surface with ink lines. */
export function Map() {
  const scrollRef = useRef<THREE.Mesh>(null);
  const crystalRef = useRef<THREE.Mesh>(null);
  const crystalLight = useRef<THREE.PointLight>(null);
  const potionRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // Crystal ball slow rotation + glow pulse
    if (crystalRef.current) {
      crystalRef.current.rotation.y = t * 0.3;
    }
    if (crystalLight.current) {
      crystalLight.current.intensity = 0.6 + Math.sin(t * 1.8) * 0.3 + Math.sin(t * 4.2) * 0.1;
    }
    // Potion bubble
    if (potionRef.current) {
      potionRef.current.position.y = 0.002 + Math.sin(t * 2.2) * 0.003;
    }
  });

  return (
    <group position={[0, 0.951, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      {/* Parchment disc */}
      <mesh>
        <circleGeometry args={[1.6, 48]} />
        <meshStandardMaterial color="#d9c08a" roughness={0.95} />
      </mesh>
      {/* Subtle border wash */}
      <mesh position={[0, 0, 0.0005]}>
        <ringGeometry args={[1.45, 1.58, 48]} />
        <meshBasicMaterial color="#a88450" transparent opacity={0.6} />
      </mesh>
      {/* Ink paths — simple lines */}
      {[
        [-1.1, -0.5,  0.7,  0.2],
        [ 0.1,  0.3,  1.1, -0.4],
        [-0.6,  0.5,  0.7,  0.6],
        [-0.3, -0.8,  0.4, -0.3],
        [ 0.6, -0.6,  1.0,  0.1],
      ].map(([x1, y1, x2, y2], i) => {
        const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        return (
          <mesh key={i} position={[cx, cy, 0.001]} rotation={[0, 0, ang]}>
            <planeGeometry args={[len, 0.015]} />
            <meshBasicMaterial color="#3a230f" />
          </mesh>
        );
      })}
      {/* Location markers on the map */}
      {[[-0.5, 0.3], [0.7, -0.5], [0.2, 0.8], [-0.9, -0.4]].map(([x, y], i) => (
        <mesh key={`marker-${i}`} position={[x, y, 0.002]}>
          <circleGeometry args={[0.025, 8]} />
          <meshBasicMaterial color="#8a2a0a" />
        </mesh>
      ))}

      {/* Dagger pinning the map edge */}
      <group position={[-1.4, 0.5, 0.02]} rotation={[0, 0, -0.4]}>
        <mesh>
          <planeGeometry args={[0.06, 0.35]} />
          <meshStandardMaterial color="#b8bcc4" metalness={0.9} roughness={0.25} emissive="#222831" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0, -0.22, 0]}>
          <planeGeometry args={[0.1, 0.12]} />
          <meshStandardMaterial color="#2a1c12" roughness={0.9} />
        </mesh>
      </group>

      {/* Second dagger on the other side */}
      <group position={[1.35, -0.6, 0.02]} rotation={[0, 0, 1.1]}>
        <mesh>
          <planeGeometry args={[0.055, 0.3]} />
          <meshStandardMaterial color="#a8acb4" metalness={0.85} roughness={0.3} emissive="#1a2028" emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0, -0.19, 0]}>
          <planeGeometry args={[0.09, 0.1]} />
          <meshStandardMaterial color="#2a1c12" roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}

/** Extra atmospheric props scattered on the table. */
export function TableProps() {
  const crystalLight = useRef<THREE.PointLight>(null);
  const potionGlow = useRef<THREE.PointLight>(null);
  const scrollRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // Crystal ball glow pulse — coefficients ±0.2/±0.05 keep range [0.25, 0.75]
    if (crystalLight.current) {
      crystalLight.current.intensity = 0.5 + Math.sin(t * 1.6) * 0.2 + Math.sin(t * 3.8) * 0.05;
    }
    // Potion glow flicker
    if (potionGlow.current) {
      potionGlow.current.intensity = 0.4 + Math.sin(t * 4.5) * 0.2 + Math.sin(t * 9) * 0.1;
    }
    // Scroll slight drift
    if (scrollRef.current) {
      scrollRef.current.rotation.z = Math.sin(t * 0.4) * 0.015;
    }
  });

  return (
    <group>
      {/* Crystal ball — near center, slightly toward DM side */}
      <group position={[0.55, 0.97, -0.5]}>
        {/* Stand */}
        <mesh position={[0, -0.06, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.14, 0.08, 12]} />
          <meshStandardMaterial color="#2a2218" metalness={0.7} roughness={0.4} />
        </mesh>
        {/* Orb */}
        <mesh castShadow>
          <sphereGeometry args={[0.12, 20, 20]} />
          <meshStandardMaterial
            color="#8ab8d8"
            roughness={0.05}
            metalness={0.1}
            transparent
            opacity={0.75}
            emissive="#4a88c8"
            emissiveIntensity={0.6}
          />
        </mesh>
        {/* Inner swirl */}
        <mesh>
          <sphereGeometry args={[0.07, 14, 14]} />
          <meshBasicMaterial color="#a8d8ff" transparent opacity={0.4} />
        </mesh>
        <pointLight ref={crystalLight} position={[0, 0, 0]} color="#6ab8ff" distance={2.5} decay={2} intensity={0.5} />
      </group>

      {/* Potion bottle — left side */}
      <group position={[-0.7, 0.97, 0.3]}>
        {/* Bottle body */}
        <mesh castShadow>
          <cylinderGeometry args={[0.055, 0.07, 0.2, 10]} />
          <meshStandardMaterial color="#2a5a2a" roughness={0.2} metalness={0.1} transparent opacity={0.8} emissive="#1a4a1a" emissiveIntensity={0.3} />
        </mesh>
        {/* Neck */}
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.025, 0.045, 0.1, 8]} />
          <meshStandardMaterial color="#2a5a2a" roughness={0.2} transparent opacity={0.8} />
        </mesh>
        {/* Cork */}
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.022, 0.025, 0.04, 8]} />
          <meshStandardMaterial color="#8a6a3a" roughness={0.9} />
        </mesh>
        {/* Liquid glow */}
        <mesh position={[0, -0.02, 0]}>
          <sphereGeometry args={[0.05, 10, 10]} />
          <meshBasicMaterial color="#40ff60" transparent opacity={0.5} />
        </mesh>
        <pointLight ref={potionGlow} position={[0, 0, 0]} color="#40ff60" distance={1.2} decay={2} intensity={0.4} />
      </group>

      {/* Red potion — right side */}
      <group position={[1.1, 0.97, 0.6]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.05, 0.065, 0.18, 10]} />
          <meshStandardMaterial color="#6a1a1a" roughness={0.2} transparent opacity={0.82} emissive="#4a0808" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0, 0.13, 0]}>
          <cylinderGeometry args={[0.022, 0.04, 0.09, 8]} />
          <meshStandardMaterial color="#6a1a1a" roughness={0.2} transparent opacity={0.82} />
        </mesh>
        <mesh position={[0, 0.185, 0]}>
          <cylinderGeometry args={[0.02, 0.022, 0.035, 8]} />
          <meshStandardMaterial color="#7a5a2a" roughness={0.9} />
        </mesh>
        <mesh position={[0, -0.02, 0]}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshBasicMaterial color="#ff3030" transparent opacity={0.5} />
        </mesh>
        <pointLight position={[0, 0, 0]} color="#ff3030" distance={1.0} decay={2} intensity={0.3} />
      </group>

      {/* Rolled scroll — near front */}
      <group ref={scrollRef} position={[-1.1, 0.97, 0.9]} rotation={[0, 0.4, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.35, 10]} />
          <meshStandardMaterial color="#d4b87a" roughness={0.85} />
        </mesh>
        {/* End caps */}
        <mesh position={[0, 0.19, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.025, 10]} />
          <meshStandardMaterial color="#8a6a3a" roughness={0.7} metalness={0.2} />
        </mesh>
        <mesh position={[0, -0.19, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.025, 10]} />
          <meshStandardMaterial color="#8a6a3a" roughness={0.7} metalness={0.2} />
        </mesh>
      </group>

      {/* Unrolled scroll — partially open */}
      <group position={[0.2, 0.955, 0.85]} rotation={[-Math.PI / 2, 0, -0.3]}>
        <mesh>
          <planeGeometry args={[0.28, 0.22]} />
          <meshStandardMaterial color="#d8c07a" roughness={0.9} emissive="#c8a040" emissiveIntensity={0.08} />
        </mesh>
        {/* Ink lines on scroll */}
        {[[-0.06, 0.06], [-0.06, 0.02], [-0.06, -0.02], [-0.06, -0.06]].map(([x, y], i) => (
          <mesh key={i} position={[x + 0.06, y, 0.001]}>
            <planeGeometry args={[0.18, 0.008]} />
            <meshBasicMaterial color="#3a2a0a" />
          </mesh>
        ))}
        {/* Curl at the edge */}
        <mesh position={[0, 0.12, 0.01]} rotation={[0.3, 0, 0]}>
          <planeGeometry args={[0.28, 0.04]} />
          <meshStandardMaterial color="#c8b060" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Dice — a few scattered d20s */}
      {[
        { pos: [0.85, 0.965, -0.2] as [number,number,number], rot: [0.3, 0.8, 0.2] as [number,number,number], color: '#c8c8d8' },
        { pos: [-0.4, 0.965, -0.7] as [number,number,number], rot: [0.6, 0.2, 1.1] as [number,number,number], color: '#d8a8a8' },
        { pos: [1.3, 0.965, -0.4] as [number,number,number], rot: [1.2, 0.5, 0.3] as [number,number,number], color: '#a8c8a8' },
      ].map(({ pos, rot, color }, i) => (
        <mesh key={`die-${i}`} position={pos} rotation={rot} castShadow>
          <icosahedronGeometry args={[0.055, 0]} />
          <meshStandardMaterial color={color} roughness={0.3} metalness={0.2} emissive={color} emissiveIntensity={0.1} />
        </mesh>
      ))}

      {/* Ink well + quill — near the DM side */}
      <group position={[-0.3, 0.965, -0.85]}>
        {/* Ink well */}
        <mesh castShadow>
          <cylinderGeometry args={[0.055, 0.065, 0.09, 12]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.6} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.04, 0.055, 0.02, 12]} />
          <meshBasicMaterial color="#050505" />
        </mesh>
        {/* Quill */}
        <mesh position={[0.08, 0.12, 0.04]} rotation={[0.2, 0, -0.5]} castShadow>
          <cylinderGeometry args={[0.006, 0.003, 0.28, 6]} />
          <meshStandardMaterial color="#e8e0c8" roughness={0.8} />
        </mesh>
        {/* Feather tip */}
        <mesh position={[0.18, 0.22, 0.06]} rotation={[0.2, 0, -0.5]}>
          <coneGeometry args={[0.025, 0.12, 6]} />
          <meshStandardMaterial color="#f0e8d0" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Coin pile — scattered gold */}
      {[
        [0.6, 0.963, 0.9],
        [0.65, 0.963, 0.88],
        [0.58, 0.963, 0.92],
        [0.62, 0.968, 0.9],
      ].map((pos, i) => (
        <mesh key={`coin-${i}`} position={pos as [number,number,number]} rotation={[-Math.PI / 2 + (i * 0.15), 0, i * 0.8]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.008, 14]} />
          <meshStandardMaterial color="#d4a820" metalness={0.9} roughness={0.2} emissive="#c89010" emissiveIntensity={0.2} />
        </mesh>
      ))}
    </group>
  );
}

/** Center candelabra — candles with glow. */
export function Candelabra({ intensity = 1 }: { intensity?: number }) {
  return (
    <group position={[0, 0.95, 0]}>
      {/* Base */}
      <mesh position={[0, 0.03, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.28, 0.06, 20]} />
        <meshStandardMaterial color="#2a2218" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.03, 0.04, 0.3, 12]} />
        <meshStandardMaterial color="#2a2218" metalness={0.7} roughness={0.4} />
      </mesh>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2;
        const x = Math.cos(a) * 0.22;
        const z = Math.sin(a) * 0.22;
        return <Candle key={i} position={[x, 0.36, z]} intensity={intensity} />;
      })}
      <Candle position={[0, 0.42, 0]} tall intensity={intensity * 1.2} />
    </group>
  );
}

function Candle({ position, tall, intensity = 1 }: { position: [number, number, number]; tall?: boolean; intensity?: number }) {
  const lightRef = useRef<THREE.PointLight>(null);
  useFrame((state) => {
    if (!lightRef.current) return;
    const t = state.clock.elapsedTime;
    lightRef.current.intensity = (1.1 + Math.sin(t * 14 + position[0] * 8) * 0.18 + Math.sin(t * 7.5) * 0.1) * intensity;
  });

  return (
    <group position={position}>
      <mesh>
        <cylinderGeometry args={[0.035, 0.04, tall ? 0.38 : 0.22, 12]} />
        <meshStandardMaterial color="#e8d6a8" roughness={0.7} emissive="#2a1a08" emissiveIntensity={0.2} />
      </mesh>
      {/* Flame */}
      <mesh position={[0, tall ? 0.28 : 0.2, 0]}>
        <sphereGeometry args={[0.05, 10, 10]} />
        <meshBasicMaterial color="#ffd27a" />
      </mesh>
      <mesh position={[0, tall ? 0.32 : 0.24, 0]}>
        <sphereGeometry args={[0.09, 10, 10]} />
        <meshBasicMaterial color="#ff8a2a" transparent opacity={0.35} />
      </mesh>
      <pointLight
        ref={lightRef}
        position={[0, tall ? 0.3 : 0.22, 0]}
        color="#ffaa55"
        distance={6}
        decay={2}
        intensity={1.1 * intensity}
        castShadow
      />
    </group>
  );
}

/** Fireplace at back wall — flickering warm light + emissive plane. */
export function Fireplace() {
  const lightRef = useRef<THREE.PointLight>(null);
  const emissiveRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const flicker = 2.2 + Math.sin(t * 11) * 0.4 + Math.sin(t * 5.3) * 0.3;
    if (lightRef.current) lightRef.current.intensity = flicker;
    if (emissiveRef.current) emissiveRef.current.opacity = 0.7 + Math.sin(t * 9) * 0.15;
  });

  return (
    <group position={[0, 0, -5.5]}>
      {/* Stone surround */}
      <mesh position={[0, 1.2, 0]}>
        <boxGeometry args={[2.8, 2.4, 0.4]} />
        <meshStandardMaterial color="#2a2420" roughness={1} />
      </mesh>
      {/* Opening */}
      <mesh position={[0, 0.85, 0.05]}>
        <boxGeometry args={[1.6, 1.5, 0.1]} />
        <meshBasicMaterial color="#0a0605" />
      </mesh>
      {/* Fire glow plane */}
      <mesh position={[0, 0.7, 0.12]}>
        <planeGeometry args={[1.4, 1.2]} />
        <meshBasicMaterial ref={emissiveRef} color="#ff6a1a" transparent opacity={0.8} />
      </mesh>
      <mesh position={[0, 0.5, 0.13]}>
        <planeGeometry args={[1.2, 0.8]} />
        <meshBasicMaterial color="#ffc070" transparent opacity={0.6} />
      </mesh>
      <pointLight ref={lightRef} position={[0, 0.9, 0.5]} color="#ff7a2a" distance={14} decay={2} intensity={2.2} castShadow />
    </group>
  );
}

/** Tavern walls — vaulted feel via simple box, with windows. */
export function Tavern() {
  return (
    <group>
      {/* Back wall */}
      <mesh position={[0, 3, -6]} receiveShadow>
        <planeGeometry args={[16, 8]} />
        <meshStandardMaterial color="#1a130d" roughness={1} />
      </mesh>
      {/* Side walls */}
      <mesh position={[-7, 3, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[14, 8]} />
        <meshStandardMaterial color="#17100a" roughness={1} />
      </mesh>
      <mesh position={[7, 3, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[14, 8]} />
        <meshStandardMaterial color="#17100a" roughness={1} />
      </mesh>
      {/* Ceiling with beams */}
      <mesh position={[0, 6.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16, 14]} />
        <meshStandardMaterial color="#0d0906" roughness={1} />
      </mesh>
      {[-4, -1.5, 1.5, 4].map((x) => (
        <mesh key={x} position={[x, 6.2, 0]}>
          <boxGeometry args={[0.3, 0.35, 14]} />
          <meshStandardMaterial color="#1f150c" roughness={1} />
        </mesh>
      ))}

      {/* Leaded glass windows (left+right) with cool moonlight */}
      {[-6.95, 6.95].map((x, i) => (
        <group key={i} position={[x, 3.2, 0]}>
          <mesh rotation={[0, i === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
            <planeGeometry args={[2.4, 2.2]} />
            <meshBasicMaterial color="#3a5a7a" transparent opacity={0.55} />
          </mesh>
          <rectAreaLight
            position={[i === 0 ? 0.05 : -0.05, 0, 0]}
            rotation={[0, i === 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
            width={2.4}
            height={2.2}
            intensity={3}
            color="#6a8cb8"
          />
        </group>
      ))}
    </group>
  );
}
