import { Canvas } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, ChromaticAberration, DepthOfField, Noise } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { useRef, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useThree, useFrame } from '@react-three/fiber';
import { Table, Map, Candelabra, Fireplace, Tavern, TableProps } from './Environment';
import { Character } from './Character';
import { DM } from './DM';
import { Fireball, MapScorch } from './Effects';
import { seatCamera, seatPosition } from './seatLayout';
import { useGame } from '@/game/store';

function CameraRig() {
  const { camera } = useThree();
  const mySeat = useGame((s) => s.session.mySeat);
  const players = useGame((s) => s.session.players);
  const activeSeat = useGame((s) => s.activeSeat);
  const event = useGame((s) => s.sceneEvent);

  const targetEye = useRef(new THREE.Vector3());
  const targetLook = useRef(new THREE.Vector3());
  const currentLook = useRef(new THREE.Vector3());
  // drag state: accumulated offset while dragging
  const drag = useRef({ active: false, startX: 0, startY: 0, yaw: 0, pitch: 0, baseYaw: 0, basePitch: 0 });

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      drag.current.active = true;
      drag.current.startX = e.clientX;
      drag.current.startY = e.clientY;
      drag.current.baseYaw = drag.current.yaw;
      drag.current.basePitch = drag.current.pitch;
    };
    const onMove = (e: MouseEvent) => {
      if (!drag.current.active) return;
      const dx = (e.clientX - drag.current.startX) / window.innerWidth;
      const dy = (e.clientY - drag.current.startY) / window.innerHeight;
      drag.current.yaw = drag.current.baseYaw + dx * Math.PI * 1.2;
      drag.current.pitch = Math.max(-Math.PI / 8, Math.min(Math.PI / 8, drag.current.basePitch - dy * Math.PI * 0.5));
    };
    const onUp = () => { drag.current.active = false; };

    window.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  useEffect(() => {
    const { eye, target } = seatCamera(mySeat, players);
    targetEye.current.copy(eye);
    targetLook.current.copy(target);
    currentLook.current.copy(target);
    // reset drag offsets on seat change
    drag.current.yaw = 0;
    drag.current.pitch = 0;
    drag.current.baseYaw = 0;
    drag.current.basePitch = 0;
  }, [mySeat, players]);

  useFrame((_, delta) => {
    const { eye, target } = seatCamera(mySeat, players);
    // Active push-forward
    const pushed = eye.clone();
    if (activeSeat === mySeat) pushed.lerp(target, 0.05);
    targetEye.current.lerp(pushed, Math.min(1, delta * 4));

    // Drag look: accumulated yaw/pitch from drag
    const yaw = drag.current.yaw;
    const pitch = drag.current.pitch;
    const baseForward = new THREE.Vector3().subVectors(target, eye).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(baseForward, up).normalize();
    const look = baseForward.clone()
      .applyAxisAngle(up, -yaw)
      .applyAxisAngle(right, -pitch);
    const desiredTarget = targetEye.current.clone().add(look.multiplyScalar(3));

    currentLook.current.lerp(desiredTarget, Math.min(1, delta * 4));
    camera.position.copy(targetEye.current);
    camera.lookAt(currentLook.current);

    // Shake on fireball impact
    if (event === 'fireball') {
      camera.position.x += (Math.random() - 0.5) * 0.02;
      camera.position.y += (Math.random() - 0.5) * 0.02;
    }
  });

  return null;
}

function EventHandler({ children }: { children: React.ReactNode }) {
  const event = useGame((s) => s.sceneEvent);
  const pulse = useGame((s) => s.eventPulse);
  const trigger = useGame((s) => s.triggerEvent);
  const [fireballActive, setFireballActive] = useState(false);
  const [scorch, setScorch] = useState(false);

  useEffect(() => {
    if (event === 'fireball') {
      setFireballActive(true);
      const t = setTimeout(() => { setFireballActive(false); setScorch(true); }, 1200);
      const t2 = setTimeout(() => { setScorch(false); trigger('idle'); }, 5500);
      return () => { clearTimeout(t); clearTimeout(t2); };
    }
    if (event === 'betrayal') {
      const t = setTimeout(() => trigger('idle'), 5000);
      return () => clearTimeout(t);
    }
  }, [event, pulse, trigger]);

  const players = useGame((s) => s.session.players);
  const wizardSeat = useMemo(() => {
    const seats = useGame.getState().session.seats;
    const idx = seats.findIndex((s) => s.className === 'wizard');
    return idx >= 0 ? idx : 1;
  }, [pulse]);

  const fromPos = seatPosition(wizardSeat, players);

  return (
    <>
      {children}
      <Fireball active={fireballActive} fromSeat={fromPos} />
      <MapScorch visible={scorch} />
    </>
  );
}

export function TavernScene() {
  const seats = useGame((s) => s.session.seats);
  const players = useGame((s) => s.session.players);
  const mySeat = useGame((s) => s.session.mySeat);
  const activeSeat = useGame((s) => s.activeSeat);
  const event = useGame((s) => s.sceneEvent);
  const eventPulse = useGame((s) => s.eventPulse);

  const centerFacing = new THREE.Vector3(0, 1, 0);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
      camera={{ position: [0, 1.35, 2.4], fov: 58 }}
      style={{ cursor: 'grab' }}
    >
      <color attach="background" args={['#06040a']} />
      <fog attach="fog" args={['#06040a', 6, 16]} />

      {/* Low ambient */}
      <ambientLight intensity={0.08} color="#4a3a28" />
      <hemisphereLight args={['#2a2018', '#050405', 0.15]} />

      <CameraRig />

      <EventHandler>
        <Tavern />
        <Fireplace />
        <Table />
        <Map />
        <TableProps />
        <Candelabra intensity={event === 'betrayal' ? 0.35 : 1} />

        <DM active={activeSeat === -1} event={event} />

        {seats.map((seat) => {
          const pos = seatPosition(seat.index, players);
          return (
            <Character
              key={seat.index}
              seatIndex={seat.index}
              position={[pos.x, pos.y, pos.z]}
              facing={centerFacing}
              className={seat.className}
              charName={seat.charName}
              claimed={seat.claimed}
              isActive={activeSeat === seat.index}
              isMe={mySeat === seat.index}
              event={event}
              eventPulse={eventPulse}
            />
          );
        })}
      </EventHandler>

      <EffectComposer multisampling={0}>
        <Bloom intensity={0.9} luminanceThreshold={0.3} luminanceSmoothing={0.7} mipmapBlur radius={0.8} />
        <DepthOfField focusDistance={0.012} focalLength={0.04} bokehScale={2.2} />
        <ChromaticAberration
          offset={new THREE.Vector2(event === 'fireball' || event === 'betrayal' ? 0.003 : 0.0007, event === 'fireball' || event === 'betrayal' ? 0.003 : 0.0007)}
          radialModulation={false}
          modulationOffset={0}
        />
        <Noise opacity={0.045} blendFunction={BlendFunction.OVERLAY} premultiply={false} />
        <Vignette offset={0.18} darkness={event === 'betrayal' ? 0.95 : 0.75} />
      </EffectComposer>
    </Canvas>
  );
}
