import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ColorCode, Cubie, FaceName, MaskMode } from '../types/cube';
import { MoveSpec, parseMove } from '../engine/cubeState';

export interface Cube3DProps {
  cubies: Cubie[];
  activeMove?: string | null;
  animKey?: number;
  speed?: number; // 1 = normal (~260ms per 90deg), 2 = fast, 0.5 = slow
  maskMode?: MaskMode;
  showArrow?: boolean;
  onMoveComplete?: () => void;
  height?: string;
}

/** Flagship magnetic speedcube (GAN / MoYu UV-coated) color palette */
const SPEED_COLORS: Record<ColorCode, string> = {
  W: '#f4f7fb', // Vivid crisp white
  Y: '#ffd426', // Warm golden yellow
  G: '#00b85c', // Rich emerald green
  B: '#1565f5', // Royal cobalt blue
  R: '#e11d38', // Crimson red
  O: '#ff6b1a', // Vibrant tangerine orange
};

const MASK_GRAY = '#253041';

// Shared geometries & materials for smooth 60fps performance (zero per-cubie allocation)
const CUBIE_SIZE = 0.96;
const CUBIE_GAP = 1.018;
const TILE_OFFSET = CUBIE_SIZE / 2 + 0.012;

const SHARED_CUBIE_GEO = new RoundedBoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE, 4, 0.105);
const SHARED_TILE_GEO = new RoundedBoxGeometry(0.81, 0.81, 0.048, 3, 0.022);
const SHARED_CORE_GEO = new THREE.SphereGeometry(1.16, 24, 24);

const BODY_MATERIAL = new THREE.MeshPhysicalMaterial({
  color: '#0b101b',
  roughness: 0.24,
  metalness: 0.14,
  clearcoat: 0.45,
  clearcoatRoughness: 0.22,
});

const CORE_MATERIAL = new THREE.MeshStandardMaterial({
  color: '#060a12',
  roughness: 0.55,
  metalness: 0.25,
});

const MASKED_TILE_MATERIAL = new THREE.MeshPhysicalMaterial({
  color: MASK_GRAY,
  roughness: 0.78,
  metalness: 0.08,
  clearcoat: 0.06,
  clearcoatRoughness: 0.65,
});

const TILE_MATERIALS: Record<ColorCode, THREE.MeshPhysicalMaterial> = {
  W: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS.W,
    roughness: 0.14,
    metalness: 0.03,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  }),
  Y: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS.Y,
    roughness: 0.15,
    metalness: 0.03,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  }),
  G: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS.G,
    roughness: 0.15,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  }),
  B: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS.B,
    roughness: 0.15,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  }),
  R: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS.R,
    roughness: 0.15,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  }),
  O: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS.O,
    roughness: 0.15,
    metalness: 0.03,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  }),
};

function getCenterColors(cubies: Cubie[]): { u: ColorCode; d: ColorCode } {
  let u: ColorCode = 'W';
  let d: ColorCode = 'Y';
  for (const c of cubies) {
    if (c.pos[0] === 0 && c.pos[1] === 1 && c.pos[2] === 0 && c.stickers.U) u = c.stickers.U;
    if (c.pos[0] === 0 && c.pos[1] === -1 && c.pos[2] === 0 && c.stickers.D) d = c.stickers.D;
  }
  return { u, d };
}

function shouldMaskSticker(
  cubie: Cubie,
  color: ColorCode,
  maskMode: MaskMode,
  uColor: ColorCode,
  dColor: ColorCode
): boolean {
  if (maskMode === 'full' || maskMode === 'pll') return false;
  const stickerColors = Object.values(cubie.stickers);
  const count = stickerColors.length;
  const hasU = stickerColors.includes(uColor);
  const hasD = stickerColors.includes(dColor);

  if (maskMode === 'cross') {
    if (count === 1) return false;
    if (count === 2 && hasD) return false;
    return true;
  }
  if (maskMode === 'f2l') {
    if (count === 1) return false;
    return hasU;
  }
  if (maskMode === 'oll') {
    if (!hasU) return false;
    return color !== uColor;
  }
  if (maskMode === 'cmll') {
    if (count === 2 && (hasU || hasD)) return true;
    return false;
  }
  if (maskMode === 'eo') {
    if (count === 3) return true;
    return false;
  }
  return false;
}

const STICKER_OFFSETS: Record<FaceName, { pos: [number, number, number]; rot: [number, number, number] }> = {
  U: { pos: [0, TILE_OFFSET, 0], rot: [-Math.PI / 2, 0, 0] },
  D: { pos: [0, -TILE_OFFSET, 0], rot: [Math.PI / 2, 0, 0] },
  R: { pos: [TILE_OFFSET, 0, 0], rot: [0, Math.PI / 2, 0] },
  L: { pos: [-TILE_OFFSET, 0, 0], rot: [0, -Math.PI / 2, 0] },
  F: { pos: [0, 0, TILE_OFFSET], rot: [0, 0, 0] },
  B: { pos: [0, 0, -TILE_OFFSET], rot: [0, Math.PI, 0] },
};

const CubieMesh: React.FC<{
  cubie: Cubie;
  maskMode: MaskMode;
  uColor: ColorCode;
  dColor: ColorCode;
}> = React.memo(({ cubie, maskMode, uColor, dColor }) => {
  const [x, y, z] = cubie.pos;

  return (
    <group position={[x * CUBIE_GAP, y * CUBIE_GAP, z * CUBIE_GAP]}>
      <mesh geometry={SHARED_CUBIE_GEO} material={BODY_MATERIAL} />
      {(Object.entries(cubie.stickers) as [FaceName, ColorCode][]).map(([face, color]) => {
        const cfg = STICKER_OFFSETS[face];
        const masked = shouldMaskSticker(cubie, color, maskMode, uColor, dColor);
        return (
          <mesh
            key={face}
            geometry={SHARED_TILE_GEO}
            material={masked ? MASKED_TILE_MATERIAL : TILE_MATERIALS[color]}
            position={cfg.pos}
            rotation={cfg.rot}
          />
        );
      })}
    </group>
  );
});

/** Sleek glowing 3D curved arrow with subtle pulsing halo indicating move rotation direction */
const MoveArrow3D: React.FC<{ spec: MoveSpec }> = ({ spec }) => {
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const glowMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const { tubeGeom, glowTubeGeom, haloRingGeom, conePos, coneQuat } = useMemo(() => {
    const radius = 1.94;
    const arcSpan = Math.PI * 0.68;
    const startAngle = -arcSpan / 2;
    const endAngle = arcSpan / 2;

    const points: THREE.Vector3[] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle =
        spec.dir === 1
          ? startAngle + t * (endAngle - startAngle)
          : endAngle - t * (endAngle - startAngle);
      points.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0));
    }

    const curve = new THREE.CatmullRomCurve3(points);
    const tube = new THREE.TubeGeometry(curve, 28, 0.052, 12, false);
    const glowTube = new THREE.TubeGeometry(curve, 28, 0.105, 12, false);
    const haloRing = new THREE.TorusGeometry(radius, 0.014, 8, 64);

    const tip = points[points.length - 1];
    const prev = points[points.length - 2];
    const tangent = new THREE.Vector3().subVectors(tip, prev).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);

    return {
      tubeGeom: tube,
      glowTubeGeom: glowTube,
      haloRingGeom: haloRing,
      conePos: tip,
      coneQuat: quat,
    };
  }, [spec.dir]);

  useEffect(() => {
    return () => {
      tubeGeom.dispose();
      glowTubeGeom.dispose();
      haloRingGeom.dispose();
    };
  }, [tubeGeom, glowTubeGeom, haloRingGeom]);

  useFrame(({ clock }) => {
    const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 7.5);
    if (coreMatRef.current) {
      coreMatRef.current.emissiveIntensity = 0.9 + pulse * 0.55;
    }
    if (glowMatRef.current) {
      glowMatRef.current.opacity = 0.16 + pulse * 0.14;
    }
  });

  let offset = 0;
  if (
    spec.base === 'R' ||
    spec.base === 'r' ||
    spec.base === 'U' ||
    spec.base === 'u' ||
    spec.base === 'F' ||
    spec.base === 'f'
  ) {
    offset = 1.12;
  } else if (
    spec.base === 'L' ||
    spec.base === 'l' ||
    spec.base === 'D' ||
    spec.base === 'd' ||
    spec.base === 'B' ||
    spec.base === 'b'
  ) {
    offset = -1.12;
  }

  let groupPos: [number, number, number] = [0, 0, offset];
  let groupRot: [number, number, number] = [0, 0, 0];

  if (spec.axis === 'x') {
    groupPos = [offset, 0, 0];
    groupRot = [0, Math.PI / 2, 0];
  } else if (spec.axis === 'y') {
    groupPos = [0, offset, 0];
    groupRot = [-Math.PI / 2, 0, 0];
  } else {
    groupPos = [0, 0, offset];
    groupRot = [0, 0, 0];
  }

  const arrowColor = spec.turns === 2 ? '#fbbf24' : '#22d3ee';

  return (
    <group position={groupPos} rotation={groupRot}>
      {/* Subtle orbital guide ring */}
      <mesh geometry={haloRingGeom}>
        <meshBasicMaterial color={arrowColor} transparent opacity={0.14} depthWrite={false} />
      </mesh>
      {/* Outer neon glow sheath */}
      <mesh geometry={glowTubeGeom}>
        <meshBasicMaterial ref={glowMatRef} color={arrowColor} transparent opacity={0.22} depthWrite={false} />
      </mesh>
      {/* Core curved arrow shaft */}
      <mesh geometry={tubeGeom}>
        <meshStandardMaterial
          ref={coreMatRef}
          color={arrowColor}
          emissive={arrowColor}
          emissiveIntensity={1.1}
          roughness={0.2}
          metalness={0.1}
        />
      </mesh>
      {/* Sculpted arrowhead + glow aura */}
      <group position={conePos} quaternion={coneQuat}>
        <mesh>
          <coneGeometry args={[0.155, 0.36, 16]} />
          <meshStandardMaterial
            color={arrowColor}
            emissive={arrowColor}
            emissiveIntensity={1.2}
            roughness={0.15}
            metalness={0.1}
          />
        </mesh>
        <mesh scale={[1.38, 1.2, 1.38]}>
          <coneGeometry args={[0.155, 0.36, 16]} />
          <meshBasicMaterial color={arrowColor} transparent opacity={0.2} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
};

const StudioLighting: React.FC = () => (
  <>
    <hemisphereLight args={['#e2eeff', '#0b1120', 0.65]} />
    <ambientLight intensity={0.24} />
    {/* Key studio softbox light */}
    <directionalLight position={[6.5, 10, 8]} intensity={1.7} color="#fffaf0" />
    {/* Cool cyan rim light to highlight dark beveled edges */}
    <directionalLight position={[-8, 5, -7]} intensity={1.05} color="#7dd3fc" />
    {/* Warm bottom-front bounce fill */}
    <directionalLight position={[-5, -5, 7]} intensity={0.6} color="#fed7aa" />
    {/* Subtle top-back specular accent */}
    <pointLight position={[2, 7, -6]} intensity={22} distance={22} decay={2} color="#c4b5fd" />

    {/* Offline procedural studio softbox reflections for glossy UV-coated tiles */}
    <Environment resolution={256} frames={1}>
      <Lightformer
        form="rect"
        intensity={2.4}
        color="#ffffff"
        position={[0, 7, 4]}
        rotation={[Math.PI / 2.6, 0, 0]}
        scale={[10, 6, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.6}
        color="#bae6fd"
        position={[-7, 3, -5]}
        rotation={[0, Math.PI / 3, 0]}
        scale={[8, 6, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.2}
        color="#fef3c7"
        position={[7, -2, 5]}
        rotation={[0, -Math.PI / 3, 0]}
        scale={[7, 5, 1]}
      />
      <Lightformer
        form="ring"
        intensity={1.1}
        color="#e0e7ff"
        position={[0, 9, -2]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={6}
      />
    </Environment>

    <ContactShadows
      position={[0, -2.35, 0]}
      opacity={0.58}
      scale={9.5}
      blur={2.4}
      far={4.5}
      frames={1}
      resolution={256}
      color="#020617"
    />
  </>
);

const CubeScene: React.FC<{
  cubies: Cubie[];
  activeMove: string | null;
  animKey: number;
  speed: number;
  maskMode: MaskMode;
  showArrow: boolean;
  onMoveComplete?: () => void;
}> = ({ cubies, activeMove, animKey, speed, maskMode, showArrow, onMoveComplete }) => {
  const pivotRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);
  const completedKeyRef = useRef(-1);

  const spec = useMemo(() => (activeMove ? parseMove(activeMove) : null), [activeMove]);
  const { u: uColor, d: dColor } = useMemo(() => getCenterColors(cubies), [cubies]);

  useEffect(() => {
    progressRef.current = 0;
    if (pivotRef.current) {
      pivotRef.current.rotation.set(0, 0, 0);
    }
  }, [animKey, activeMove]);

  useFrame((_, delta) => {
    if (!spec || !pivotRef.current) return;
    if (completedKeyRef.current === animKey) return;

    const baseDuration = spec.turns === 2 ? 0.36 : 0.26;
    const duration = baseDuration / Math.max(0.2, speed);
    progressRef.current = Math.min(1, progressRef.current + delta / duration);

    // Smooth ease-in-out cubic
    const t = progressRef.current;
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const targetAngle = spec.dir * spec.turns * (Math.PI / 2) * eased;

    pivotRef.current.rotation.set(
      spec.axis === 'x' ? targetAngle : 0,
      spec.axis === 'y' ? targetAngle : 0,
      spec.axis === 'z' ? targetAngle : 0
    );

    if (progressRef.current >= 1) {
      completedKeyRef.current = animKey;
      pivotRef.current.rotation.set(0, 0, 0);
      onMoveComplete?.();
    }
  });

  const { moving, staticCubies } = useMemo(() => {
    if (!spec) return { moving: [] as Cubie[], staticCubies: cubies };
    const m: Cubie[] = [];
    const s: Cubie[] = [];
    for (const c of cubies) {
      if (spec.filter(c.pos)) m.push(c);
      else s.push(c);
    }
    return { moving: m, staticCubies: s };
  }, [cubies, spec]);

  return (
    <>
      <StudioLighting />

      <group>
        {/* Internal dark speedcube core sphere prevents empty gaps mid-rotation */}
        <mesh geometry={SHARED_CORE_GEO} material={CORE_MATERIAL} />

        {staticCubies.map((c) => (
          <CubieMesh key={c.id} cubie={c} maskMode={maskMode} uColor={uColor} dColor={dColor} />
        ))}
        <group ref={pivotRef}>
          {moving.map((c) => (
            <CubieMesh key={c.id} cubie={c} maskMode={maskMode} uColor={uColor} dColor={dColor} />
          ))}
        </group>
        {spec && showArrow && <MoveArrow3D spec={spec} />}
      </group>

      <OrbitControls
        enablePan={false}
        minDistance={5.2}
        maxDistance={12}
        dampingFactor={0.08}
        enableDamping
      />
    </>
  );
};

export const Cube3D: React.FC<Cube3DProps> = ({
  cubies,
  activeMove = null,
  animKey = 0,
  speed = 1,
  maskMode = 'full',
  showArrow = true,
  onMoveComplete,
  height = 'h-[360px] md:h-[420px]',
}) => {
  const isDoubleTurn = activeMove?.endsWith('2');

  return (
    <div
      className={`relative w-full ${height} rounded-2xl overflow-hidden border border-slate-700/70 shadow-2xl shadow-slate-950/80`}
      style={{
        background:
          'radial-gradient(ellipse at 50% 42%, rgba(56, 189, 248, 0.14) 0%, rgba(99, 102, 241, 0.06) 36%, rgba(6, 10, 20, 0.98) 78%)',
      }}
    >
      {/* Subtle studio top specular hairline */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/35 to-transparent" />

      <Canvas
        camera={{ position: [4.7, 3.9, 5.3], fov: 37 }}
        dpr={[1, 2]}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <CubeScene
          cubies={cubies}
          activeMove={activeMove}
          animKey={animKey}
          speed={speed}
          maskMode={maskMode}
          showArrow={showArrow}
          onMoveComplete={onMoveComplete}
        />
      </Canvas>

      {/* Active Move Badge */}
      {activeMove && (
        <div
          className={`pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-xl bg-slate-950/80 backdrop-blur-md border px-3 py-1.5 shadow-lg ${
            isDoubleTurn ? 'border-amber-400/45' : 'border-cyan-400/45'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full animate-pulse ${
              isDoubleTurn ? 'bg-amber-400' : 'bg-cyan-400'
            }`}
          />
          <span className="text-xs text-slate-400">Đang xoay:</span>
          <span
            className={`font-mono text-base font-bold ${
              isDoubleTurn ? 'text-amber-300' : 'text-cyan-300'
            }`}
          >
            {activeMove}
          </span>
        </div>
      )}

      {/* Drag Hint */}
      <div className="pointer-events-none absolute bottom-2.5 right-3 text-[11px] text-slate-400/85 bg-slate-950/65 backdrop-blur-sm border border-slate-800/70 px-2.5 py-0.5 rounded-md">
        Kéo chuột để xoay góc nhìn • Cuộn để phóng to/nhỏ
      </div>
    </div>
  );
};
