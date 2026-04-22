import * as THREE from 'three';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { dmPosition } from './seatLayout';

/** The DM — a looming, terrifying hooded presence at the far side of the round table. */
export function DM({ event }: { active?: boolean; event: string }) {
  const body = useRef<THREE.Group>(null);
  const robe = useRef<THREE.Mesh>(null);
  const leftEye = useRef<THREE.Mesh>(null);
  const rightEye = useRef<THREE.Mesh>(null);
  const leftEyeLight = useRef<THREE.PointLight>(null);
  const rightEyeLight = useRef<THREE.PointLight>(null);
  const book = useRef<THREE.Group>(null);
  const glowRed = useRef<THREE.PointLight>(null);
  const glowBack = useRef<THREE.PointLight>(null);
  const glowFront = useRef<THREE.PointLight>(null);
  const candleL = useRef<THREE.PointLight>(null);
  const candleR = useRef<THREE.PointLight>(null);
  const leftArm = useRef<THREE.Mesh>(null);
  const rightArm = useRef<THREE.Mesh>(null);

  useFrame((s) => {
    const t = s.clock.elapsedTime;

    // Floating bob — more pronounced
    if (body.current) {
      body.current.position.y = 0.18 + Math.sin(t * 0.7) * 0.07;
      // Slow menacing sway
      body.current.rotation.z = Math.sin(t * 0.35) * 0.035;
      // Subtle forward lean that pulses
      body.current.rotation.x = -0.04 + Math.sin(t * 0.5) * 0.02;
    }

    // Robe ripple — more visible
    if (robe.current) {
      robe.current.rotation.y = Math.sin(t * 0.5) * 0.1;
      robe.current.scale.x = 1 + Math.sin(t * 0.8) * 0.015;
    }

    // Eye flicker — dramatic, independent
    if (leftEye.current) {
      const m = leftEye.current.material as THREE.MeshBasicMaterial;
      const flick = Math.random() > 0.982 ? 0.1 : 1;
      (m as any).opacity = flick * (0.9 + Math.sin(t * 2.8) * 0.1);
    }
    if (rightEye.current) {
      const m = rightEye.current.material as THREE.MeshBasicMaterial;
      const flick = Math.random() > 0.985 ? 0.1 : 1;
      (m as any).opacity = flick * (0.9 + Math.sin(t * 3.5 + 0.6) * 0.1);
    }

    // Eye lights pulse with the eyes
    if (leftEyeLight.current) {
      leftEyeLight.current.intensity = 2.5 + Math.sin(t * 2.8) * 0.8;
    }
    if (rightEyeLight.current) {
      rightEyeLight.current.intensity = 2.5 + Math.sin(t * 3.5 + 0.6) * 0.8;
    }

    // Arms — slow reaching gesture
    if (leftArm.current) {
      leftArm.current.rotation.x = -0.5 + Math.sin(t * 0.4) * 0.12;
      leftArm.current.rotation.z = -0.15 + Math.sin(t * 0.6 + 1) * 0.06;
    }
    if (rightArm.current) {
      rightArm.current.rotation.x = -0.5 + Math.sin(t * 0.4 + 0.8) * 0.12;
      rightArm.current.rotation.z = 0.15 + Math.sin(t * 0.6) * 0.06;
    }

    // Book subtle float
    if (book.current) {
      book.current.rotation.z = Math.sin(t * 0.5) * 0.025;
      book.current.position.y = 0.94 + Math.sin(t * 0.9) * 0.012;
    }

    // Red under-glow — strong and pulsing; coefficients kept to ±0.3/±0.1 so
    // idle range is [2.4, 3.2] ⊆ required [2.2, 3.4]
    if (glowRed.current) {
      let base = 2.8 + Math.sin(t * 1.8) * 0.3 + Math.sin(t * 5.5) * 0.1;
      if (event === 'betrayal') base *= 2.2;
      glowRed.current.intensity = base;
    }

    // Front fill light — makes the DM visible from the player side
    if (glowFront.current) {
      glowFront.current.intensity = 1.2 + Math.sin(t * 1.1) * 0.3;
      if (event === 'betrayal') glowFront.current.intensity *= 1.5;
    }

    if (glowBack.current) glowBack.current.intensity = 0.6 + Math.sin(t * 1.1) * 0.15;

    // Side candles flicker
    const f1 = 1.4 + Math.sin(t * 11) * 0.4 + Math.sin(t * 4.8) * 0.25;
    const f2 = 1.4 + Math.sin(t * 10.5 + 1.2) * 0.4 + Math.sin(t * 5.7) * 0.25;
    if (candleL.current) candleL.current.intensity = f1;
    if (candleR.current) candleR.current.intensity = f2;
  });

  const dmP = dmPosition();
  const eyeColor = event === 'betrayal' ? '#ff0000' : '#ff4a10';
  const robeColor = event === 'betrayal' ? '#1a0000' : '#060402';
  const collarEmissive = event === 'betrayal' ? '#cc0000' : '#8a0808';

  return (
    <group position={[dmP.x, dmP.y, dmP.z - 0.1]}>
      {/* Ornate throne — tall and imposing */}
      <group>
        {/* Seat */}
        <mesh position={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[1.1, 0.14, 1.0]} />
          <meshStandardMaterial color="#0d0906" roughness={1} />
        </mesh>
        {/* Back — very tall */}
        <mesh position={[0, 2.4, -0.46]} castShadow>
          <boxGeometry args={[1.2, 3.8, 0.14]} />
          <meshStandardMaterial color="#080604" roughness={1} />
        </mesh>
        {/* Throne wings/arms */}
        <mesh position={[-0.6, 1.15, -0.1]} castShadow>
          <boxGeometry args={[0.14, 1.3, 0.65]} />
          <meshStandardMaterial color="#060403" roughness={1} />
        </mesh>
        <mesh position={[0.6, 1.15, -0.1]} castShadow>
          <boxGeometry args={[0.14, 1.3, 0.65]} />
          <meshStandardMaterial color="#060403" roughness={1} />
        </mesh>
        {/* Crown spikes along the top */}
        {[-0.45, -0.18, 0.18, 0.45].map((x, i) => (
          <mesh key={i} position={[x, 4.45, -0.46]} castShadow>
            <coneGeometry args={[0.09, 0.5 + (i === 1 || i === 2 ? 0.18 : 0), 6]} />
            <meshStandardMaterial color="#1a120a" roughness={1} />
          </mesh>
        ))}
        {/* Central skull ornament */}
        <group position={[0, 3.85, -0.36]}>
          <mesh castShadow>
            <sphereGeometry args={[0.18, 14, 12]} />
            <meshStandardMaterial color="#d8cdb0" roughness={0.8} emissive="#3a1a08" emissiveIntensity={0.5} />
          </mesh>
          <mesh position={[-0.06, 0.02, 0.14]}>
            <sphereGeometry args={[0.038, 10, 10]} />
            <meshBasicMaterial color="#050200" />
          </mesh>
          <mesh position={[0.06, 0.02, 0.14]}>
            <sphereGeometry args={[0.038, 10, 10]} />
            <meshBasicMaterial color="#050200" />
          </mesh>
          <mesh position={[0, -0.12, 0.13]}>
            <boxGeometry args={[0.14, 0.022, 0.022]} />
            <meshBasicMaterial color="#1a0c06" />
          </mesh>
        </group>
      </group>

      {/* Side candelabra */}
      {[-1.0, 1.0].map((x, i) => (
        <group key={i} position={[x, 0.85, 0.25]}>
          <mesh position={[0, 0.5, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.045, 1.1, 10]} />
            <meshStandardMaterial color="#1a1208" metalness={0.65} roughness={0.45} />
          </mesh>
          <mesh position={[0, 1.15, 0]}>
            <cylinderGeometry args={[0.045, 0.05, 0.25, 10]} />
            <meshStandardMaterial color="#e8d6a8" emissive="#3a2008" emissiveIntensity={0.5} />
          </mesh>
          {/* Flame */}
          <mesh position={[0, 1.34, 0]}>
            <sphereGeometry args={[0.065, 10, 10]} />
            <meshBasicMaterial color="#ffdf80" />
          </mesh>
          <mesh position={[0, 1.38, 0]}>
            <sphereGeometry args={[0.13, 10, 10]} />
            <meshBasicMaterial color="#ff8a2a" transparent opacity={0.45} />
          </mesh>
          <pointLight
            ref={i === 0 ? candleL : candleR}
            position={[0, 1.38, 0]}
            color="#ffaa4a"
            distance={4.5}
            decay={2}
            intensity={1.4}
          />
        </group>
      ))}

      {/* DM — floating, massive, hooded */}
      <group ref={body} position={[0, 0.18, 0]}>
        {/* Outer tattered robe — tall cone */}
        <mesh ref={robe} position={[0, 1.45, 0]} castShadow>
          <coneGeometry args={[0.78, 2.8, 10, 1, true]} />
          <meshStandardMaterial color={robeColor} roughness={1} side={THREE.DoubleSide} />
        </mesh>
        {/* Inner robe body */}
        <mesh position={[0, 1.7, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.68, 1.75, 10]} />
          <meshStandardMaterial color="#080504" roughness={1} />
        </mesh>
        {/* Shoulder mantle */}
        <mesh position={[0, 2.4, 0]} castShadow>
          <cylinderGeometry args={[0.5, 0.6, 0.25, 10]} />
          <meshStandardMaterial color="#0c0705" roughness={1} />
        </mesh>
        {/* Shoulder spikes */}
        {Array.from({ length: 8 }).map((_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.58, 2.48, Math.sin(a) * 0.58]} rotation={[0, -a, 0]} castShadow>
              <coneGeometry args={[0.045, 0.22, 5]} />
              <meshStandardMaterial color="#1a0c08" roughness={1} />
            </mesh>
          );
        })}
        {/* Blood-red collar — emissive so it's visible */}
        <mesh position={[0, 2.62, 0]} castShadow>
          <cylinderGeometry args={[0.3, 0.42, 0.16, 10]} />
          <meshStandardMaterial color="#4a0808" emissive={collarEmissive} emissiveIntensity={0.9} roughness={0.4} />
        </mesh>

        {/* Head */}
        <mesh position={[0, 2.88, 0]} castShadow>
          <sphereGeometry args={[0.24, 16, 14]} />
          <meshStandardMaterial color="#040302" roughness={1} />
        </mesh>
        {/* Hood — large cone */}
        <mesh position={[0, 3.02, -0.05]} castShadow>
          <coneGeometry args={[0.42, 0.72, 10]} />
          <meshStandardMaterial color="#050302" roughness={1} />
        </mesh>
        {/* Hood shadow opening */}
        <mesh position={[0, 2.84, 0.2]} rotation={[-0.18, 0, 0]}>
          <planeGeometry args={[0.38, 0.3]} />
          <meshBasicMaterial color="#000" />
        </mesh>

        {/* GLOWING EYES — large and unmistakable */}
        <mesh ref={leftEye} position={[-0.085, 2.85, 0.24]}>
          <sphereGeometry args={[0.038, 12, 12]} />
          <meshBasicMaterial color={eyeColor} transparent opacity={1} />
        </mesh>
        <mesh ref={rightEye} position={[0.085, 2.85, 0.24]}>
          <sphereGeometry args={[0.038, 12, 12]} />
          <meshBasicMaterial color={eyeColor} transparent opacity={1} />
        </mesh>
        {/* Eye glow halos */}
        <mesh position={[-0.085, 2.85, 0.23]}>
          <sphereGeometry args={[0.07, 10, 10]} />
          <meshBasicMaterial color={eyeColor} transparent opacity={0.25} />
        </mesh>
        <mesh position={[0.085, 2.85, 0.23]}>
          <sphereGeometry args={[0.07, 10, 10]} />
          <meshBasicMaterial color={eyeColor} transparent opacity={0.25} />
        </mesh>
        {/* Eye point-lights — strong enough to illuminate the hood interior */}
        <pointLight ref={leftEyeLight} position={[-0.085, 2.85, 0.24]} color={eyeColor} distance={1.2} decay={2} intensity={2.5} />
        <pointLight ref={rightEyeLight} position={[0.085, 2.85, 0.24]} color={eyeColor} distance={1.2} decay={2} intensity={2.5} />

        {/* Arms — longer, more dramatic reach */}
        <mesh ref={leftArm} position={[-0.6, 1.15, 0.5]} rotation={[-0.5, 0.2, -0.15]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 0.65, 8]} />
          <meshStandardMaterial color="#060403" roughness={1} />
        </mesh>
        <mesh ref={rightArm} position={[0.6, 1.15, 0.5]} rotation={[-0.5, -0.2, 0.15]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 0.65, 8]} />
          <meshStandardMaterial color="#060403" roughness={1} />
        </mesh>
        {/* Skeletal hands */}
        <mesh position={[-0.82, 0.92, 0.72]} castShadow>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshStandardMaterial color="#c8beaa" roughness={0.85} emissive="#2a1a08" emissiveIntensity={0.2} />
        </mesh>
        <mesh position={[0.82, 0.92, 0.72]} castShadow>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshStandardMaterial color="#c8beaa" roughness={0.85} emissive="#2a1a08" emissiveIntensity={0.2} />
        </mesh>
        {/* Finger bones */}
        {[-0.82, 0.82].map((x, si) => (
          [-0.04, 0, 0.04].map((ox, fi) => (
            <mesh key={`${si}-${fi}`} position={[x + ox * (si === 0 ? 1 : 1), 0.88, 0.82]} rotation={[-0.3, 0, 0]}>
              <cylinderGeometry args={[0.008, 0.01, 0.1, 5]} />
              <meshStandardMaterial color="#c0b8a0" roughness={0.9} />
            </mesh>
          ))
        ))}

        {/* Open tome — glowing runes */}
        <group ref={book} position={[0, 0.94, 0.58]} rotation={[-0.38, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.36, 0.045, 0.26]} />
            <meshStandardMaterial color="#1a0c06" roughness={0.85} />
          </mesh>
          {/* Left page */}
          <mesh position={[-0.09, 0.025, 0]}>
            <planeGeometry args={[0.16, 0.22]} />
            <meshStandardMaterial color="#d8b878" emissive="#c8883a" emissiveIntensity={0.4} roughness={0.9} />
          </mesh>
          {/* Right page */}
          <mesh position={[0.09, 0.025, 0]}>
            <planeGeometry args={[0.16, 0.22]} />
            <meshStandardMaterial color="#d0b070" emissive="#ff4a1a" emissiveIntensity={0.5} roughness={0.9} />
          </mesh>
          {/* Glowing rune */}
          <mesh position={[0.09, 0.028, 0]}>
            <sphereGeometry args={[0.022, 10, 10]} />
            <meshStandardMaterial color="#ff4a1a" emissive="#ff4a1a" emissiveIntensity={3} />
          </mesh>
          {/* Book spine glow */}
          <pointLight position={[0, 0.06, 0]} color="#ff6a20" distance={1.2} decay={2} intensity={1.5} />
        </group>
      </group>

      {/* Name plate */}
      <Text
        position={[0, 4.85, -0.32]}
        fontSize={0.13}
        color={event === 'betrayal' ? '#dd3030' : '#c8a868'}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.005}
        outlineColor="#000"
      >
        THE  DUNGEON  MASTER
      </Text>

      {/* Under-lighting — strong horror up-light */}
      <pointLight ref={glowRed} position={[0, 0.75, 0.7]} color={event === 'betrayal' ? '#ff0808' : '#ff4a1a'} distance={5} decay={2} intensity={2.8} />
      {/* Front fill — illuminates the DM from the player's perspective */}
      <pointLight ref={glowFront} position={[0, 2.2, 1.8]} color={event === 'betrayal' ? '#ff1010' : '#ff6a20'} distance={4.5} decay={2} intensity={1.2} />
      {/* Soft backlight silhouette */}
      <pointLight ref={glowBack} position={[0, 3.6, -1.0]} color="#6a2010" distance={5} decay={2} intensity={0.6} />
      {/* Ground ember ring */}
      <mesh position={[0, 0.03, 0.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.7, 1.4, 32]} />
        <meshBasicMaterial color={event === 'betrayal' ? '#6a0808' : '#3a0e04'} transparent opacity={0.7} />
      </mesh>
    </group>
  );
}
