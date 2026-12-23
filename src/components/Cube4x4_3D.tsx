import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ColorCode4, Cubie4, FaceName4, MaskMode4, MoveSpec4 } from '../types/cube4x4';
import { parseMove4x4 } from '../engine/cube4x4';

export interface Cube4x4_3DProps {
  cubies: Cubie4[];
  activeMove?: string | null;
  animKey?: number;
  speed?: number;
  maskMode?: MaskMode4;
  showArrow?: boolean;
  onMoveComplete?: () => void;
  height?: string;
}

/** Flagship magnetic speedcube (GAN / MoYu UV-coated) color palette */
const SPEED_COLORS_4: Record<ColorCode4, string> = {
  W: '#f4f7fb', // Vivid crisp white
  Y: '#ffd426', // Warm golden yellow
  G: '#00b85c', // Rich emerald green
  B: '#1565f5', // Royal cobalt blue
  R: '#e11d38', // Crimson red
  O: '#ff6b1a', // Vibrant tangerine orange
};

const MASK_GRAY = '#253041';

// 4x4 scaled geometry: 4 cubies * 0.76 span fits the exact same camera viewport cleanly
const CUBIE_SIZE_4 = 0.73;
const CUBIE_GAP_4 = 0.76;
const TILE_OFFSET_4 = CUBIE_SIZE_4 / 2 + 0.01;

const SHARED_CUBIE_GEO_4 = new RoundedBoxGeometry(CUBIE_SIZE_4, CUBIE_SIZE_4, CUBIE_SIZE_4, 4, 0.082);
const SHARED_TILE_GEO_4 = new RoundedBoxGeometry(0.615, 0.615, 0.038, 3, 0.017);
const SHARED_CORE_GEO_4 = new THREE.SphereGeometry(1.12, 24, 24);

const BODY_MATERIAL_4 = new THREE.MeshPhysicalMaterial({
  color: '#0b101b',
  roughness: 0.24,
  metalness: 0.14,
  clearcoat: 0.45,
  clearcoatRoughness: 0.22,
});

const HIGHLIGHT_BODY_MATERIAL_4 = new THREE.MeshPhysicalMaterial({
  color: '#172554',
  emissive: '#06b6d4',
  emissiveIntensity: 0.42,
  roughness: 0.22,
  metalness: 0.2,
  clearcoat: 0.65,
  clearcoatRoughness: 0.18,
});

const CORE_MATERIAL_4 = new THREE.MeshStandardMaterial({
  color: '#060a12',
  roughness: 0.55,
  metalness: 0.25,
});

const MASKED_TILE_MATERIAL_4 = new THREE.MeshPhysicalMaterial({
  color: MASK_GRAY,
  roughness: 0.78,
  metalness: 0.08,
  clearcoat: 0.06,
  clearcoatRoughness: 0.65,
});

const TILE_MATERIALS_4: Record<ColorCode4, THREE.MeshPhysicalMaterial> = {
  W: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS_4.W,
    roughness: 0.14,
    metalness: 0.03,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  }),
  Y: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS_4.Y,
    roughness: 0.15,
    metalness: 0.03,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  }),
  G: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS_4.G,
    roughness: 0.15,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  }),
  B: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS_4.B,
    roughness: 0.15,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  }),
  R: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS_4.R,
    roughness: 0.15,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  }),
  O: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS_4.O,
    roughness: 0.15,
    metalness: 0.03,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  }),
};

const HIGHLIGHT_TILE_MATERIALS_4: Record<ColorCode4, THREE.MeshPhysicalMaterial> = {
  W: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS_4.W,
    emissive: '#ffffff',
    emissiveIntensity: 0.22,
    roughness: 0.12,
    metalness: 0.03,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  }),
  Y: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS_4.Y,
    emissive: SPEED_COLORS_4.Y,
    emissiveIntensity: 0.28,
    roughness: 0.12,
    metalness: 0.03,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  }),
  G: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS_4.G,
    emissive: SPEED_COLORS_4.G,
    emissiveIntensity: 0.28,
    roughness: 0.12,
    metalness: 0.04,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  }),
  B: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS_4.B,
    emissive: SPEED_COLORS_4.B,
    emissiveIntensity: 0.3,
    roughness: 0.12,
    metalness: 0.04,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  }),
  R: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS_4.R,
    emissive: SPEED_COLORS_4.R,
    emissiveIntensity: 0.3,
    roughness: 0.12,
    metalness: 0.04,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  }),
  O: new THREE.MeshPhysicalMaterial({
    color: SPEED_COLORS_4.O,
    emissive: SPEED_COLORS_4.O,
    emissiveIntensity: 0.28,
    roughness: 0.12,
    metalness: 0.03,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  }),
};

const STICKER_OFFSETS_4: Record<FaceName4, { pos: [number, number, number]; rot: [number, number, number] }> = {
  U: { pos: [0, TILE_OFFSET_4, 0], rot: [-Math.PI / 2, 0, 0] },
  D: { pos: [0, -TILE_OFFSET_4, 0], rot: [Math.PI / 2, 0, 0] },
  R: { pos: [TILE_OFFSET_4, 0, 0], rot: [0, Math.PI / 2, 0] },
  L: { pos: [-TILE_OFFSET_4, 0, 0], rot: [0, -Math.PI / 2, 0] },
  F: { pos: [0, 0, TILE_OFFSET_4], rot: [0, 0, 0] },
  B: { pos: [0, 0, -TILE_OFFSET_4], rot: [0, Math.PI, 0] },
};

function getPieceVisualState4(
  cubie: Cubie4,
  maskMode: MaskMode4
): { masked: boolean; highlighted: boolean } {
  const stickerCount = Object.keys(cubie.stickers).length;
  const [x, y, z] = cubie.pos;

  if (maskMode === 'centers') {
    // Only 2x2 center pieces (1 sticker) are shown; edges & corners are grayed out
    return { masked: stickerCount !== 1, highlighted: false };
  }
  if (maskMode === 'edges') {
    // Centers (1 sticker) + edge wings (2 stickers) shown; corners (3 stickers) grayed out
    return { masked: stickerCount === 3, highlighted: false };
  }
  if (maskMode === 'oll-parity') {
    // Show all pieces cleanly, and strongly highlight top-layer (y === 1.5) front edge pair
    const isTopFrontEdge = y === 1.5 && z === 1.5 && Math.abs(x) === 0.5;
    return { masked: false, highlighted: isTopFrontEdge };
  }
  // 'full' and 'pll-parity' show all pieces cleanly
  return { masked: false, highlighted: false };
}

const CubieMesh4: React.FC<{
  cubie: Cubie4;
  maskMode: MaskMode4;
}> = React.memo(({ cubie, maskMode }) => {
  const [x, y, z] = cubie.pos;
  const { masked, highlighted } = getPieceVisualState4(cubie, maskMode);

  return (
    <group position={[x * CUBIE_GAP_4, y * CUBIE_GAP_4, z * CUBIE_GAP_4]}>
      <mesh
        geometry={SHARED_CUBIE_GEO_4}
        material={highlighted ? HIGHLIGHT_BODY_MATERIAL_4 : BODY_MATERIAL_4}
      />
      {(Object.entries(cubie.stickers) as [FaceName4, ColorCode4][]).map(([face, color]) => {
        const cfg = STICKER_OFFSETS_4[face];
        const mat = masked
          ? MASKED_TILE_MATERIAL_4
          : highlighted
            ? HIGHLIGHT_TILE_MATERIALS_4[color]
            : TILE_MATERIALS_4[color];
        return (
          <mesh
            key={face}
            geometry={SHARED_TILE_GEO_4}
            material={mat}
            position={cfg.pos}
            rotation={cfg.rot}
          />
        );
      })}
    </group>
  );
});

/** Sleek glowing 3D curved arrow aligned to the exact 4x4 outer, wide, or inner slice */
const MoveArrow4x4_3D: React.FC<{ spec: MoveSpec4 }> = ({ spec }) => {
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const glowMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const { tubeGeom, glowTubeGeom, haloRingGeom, conePos, coneQuat } = useMemo(() => {
    const radius = 1.98;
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

  // Map MoveSpec4.layerOffset (in cubie coordinate space) to world-space slice plane
  const offset = (spec.layerOffset ?? 0) * CUBIE_GAP_4;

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
      <mesh geometry={haloRingGeom}>
        <meshBasicMaterial color={arrowColor} transparent opacity={0.14} depthWrite={false} />
      </mesh>
      <mesh geometry={glowTubeGeom}>
        <meshBasicMaterial ref={glowMatRef} color={arrowColor} transparent opacity={0.22} depthWrite={false} />
      </mesh>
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

const StudioLighting4: React.FC = () => (
  <>
    <hemisphereLight args={['#e2eeff', '#0b1120', 0.65]} />
    <ambientLight intensity={0.24} />
    <directionalLight position={[6.5, 10, 8]} intensity={1.7} color="#fffaf0" />
    <directionalLight position={[-8, 5, -7]} intensity={1.05} color="#7dd3fc" />
    <directionalLight position={[-5, -5, 7]} intensity={0.6} color="#fed7aa" />
    <pointLight position={[2, 7, -6]} intensity={22} distance={22} decay={2} color="#c4b5fd" />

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

const Cube4x4Scene: React.FC<{
  cubies: Cubie4[];
  activeMove: string | null;
  animKey: number;
  speed: number;
  maskMode: MaskMode4;
  showArrow: boolean;
  onMoveComplete?: () => void;
}> = ({ cubies, activeMove, animKey, speed, maskMode, showArrow, onMoveComplete }) => {
  const pivotRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);
  const completedKeyRef = useRef(-1);

  const spec = useMemo(() => (activeMove ? parseMove4x4(activeMove) : null), [activeMove]);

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
    if (!spec) return { moving: [] as Cubie4[], staticCubies: cubies };
    const m: Cubie4[] = [];
    const s: Cubie4[] = [];
    for (const c of cubies) {
      if (spec.filter(c.pos)) m.push(c);
      else s.push(c);
    }
    return { moving: m, staticCubies: s };
  }, [cubies, spec]);

  return (
    <>
      <StudioLighting4 />

      <group>
        {/* Internal dark speedcube core sphere prevents empty gaps mid-rotation */}
        <mesh geometry={SHARED_CORE_GEO_4} material={CORE_MATERIAL_4} />

        {staticCubies.map((c) => (
          <CubieMesh4 key={c.id} cubie={c} maskMode={maskMode} />
        ))}
        <group ref={pivotRef}>
          {moving.map((c) => (
            <CubieMesh4 key={c.id} cubie={c} maskMode={maskMode} />
          ))}
        </group>
        {spec && showArrow && <MoveArrow4x4_3D spec={spec} />}
      </group>

      <OrbitControls
        enablePan={false}
        minDistance={5.4}
        maxDistance={12.5}
        dampingFactor={0.08}
        enableDamping
      />
    </>
  );
};

export const Cube4x4_3D: React.FC<Cube4x4_3DProps> = ({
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
        camera={{ position: [4.85, 4.0, 5.45], fov: 37 }}
        dpr={[1, 2]}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <Cube4x4Scene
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
