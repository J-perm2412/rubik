import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, RoundedBox } from '@react-three/drei';
import { ColorCode, COLOR_HEX, Cubie, FaceName, MaskMode } from '../types/cube';
import { MoveSpec, parseMove } from '../engine/cubeState';

interface Cube3DProps {
  cubies: Cubie[];
  activeMove?: string | null;
  animKey?: number;
  speed?: number; // 1 = normal (~280ms per 90deg), 2 = fast, 0.5 = slow
  maskMode?: MaskMode;
  showArrow?: boolean;
  onMoveComplete?: () => void;
  height?: string;
}

const MASK_GRAY = '#334155';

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
    if (count === 1) return false; // centers always visible
    if (count === 2 && hasD) return false; // bottom cross edges visible
    return true;
  }
  if (maskMode === 'f2l') {
    // Show everything except top-layer pieces (those containing U color)
    if (count === 1) return false;
    return hasU;
  }
  if (maskMode === 'oll') {
    // Show F2L fully, and on U-layer pieces only show the U-colored stickers!
    if (!hasU) return false;
    return color !== uColor;
  }
  if (maskMode === 'cmll') {
    // Roux CMLL: show Left & Right 1x2x3 blocks + U corners; mask M-slice edges
    if (count === 2 && (hasU || hasD)) return true;
    return false;
  }
  if (maskMode === 'eo') {
    // Highlight edges and centers, mute corners
    if (count === 3) return true;
    return false;
  }
  return false;
}

const STICKER_OFFSETS: Record<FaceName, { pos: [number, number, number]; rot: [number, number, number] }> = {
  U: { pos: [0, 0.485, 0], rot: [-Math.PI / 2, 0, 0] },
  D: { pos: [0, -0.485, 0], rot: [Math.PI / 2, 0, 0] },
  R: { pos: [0.485, 0, 0], rot: [0, Math.PI / 2, 0] },
  L: { pos: [-0.485, 0, 0], rot: [0, -Math.PI / 2, 0] },
  F: { pos: [0, 0, 0.485], rot: [0, 0, 0] },
  B: { pos: [0, 0, -0.485], rot: [0, Math.PI, 0] },
};

const CubieMesh: React.FC<{
  cubie: Cubie;
  maskMode: MaskMode;
  uColor: ColorCode;
  dColor: ColorCode;
}> = React.memo(({ cubie, maskMode, uColor, dColor }) => {
  const [x, y, z] = cubie.pos;
  const gap = 1.015;

  return (
    <group position={[x * gap, y * gap, z * gap]}>
      <RoundedBox args={[0.96, 0.96, 0.96]} radius={0.08} smoothness={3}>
        <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.15} />
      </RoundedBox>
      {(Object.entries(cubie.stickers) as [FaceName, ColorCode][]).map(([face, color]) => {
        const cfg = STICKER_OFFSETS[face];
        const masked = shouldMaskSticker(cubie, color, maskMode, uColor, dColor);
        return (
          <mesh key={face} position={cfg.pos} rotation={cfg.rot}>
            <planeGeometry args={[0.8, 0.8]} />
            <meshStandardMaterial
              color={masked ? MASK_GRAY : COLOR_HEX[color]}
              roughness={masked ? 0.8 : 0.22}
              metalness={0.05}
            />
          </mesh>
        );
      })}
    </group>
  );
});

/** 3D Curved Arrow indicating the exact rotation direction of the active move */
const MoveArrow3D: React.FC<{ spec: MoveSpec }> = ({ spec }) => {
  const { tubeGeom, conePos, coneQuat } = useMemo(() => {
    const radius = 1.88;
    const arcSpan = Math.PI * 0.65;
    const startAngle = -arcSpan / 2;
    const endAngle = arcSpan / 2;

    // Build curve in XY plane around +Z axis; dir=-1 means clockwise in XY (decreasing angle)
    const points: THREE.Vector3[] = [];
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = spec.dir === 1
        ? startAngle + t * (endAngle - startAngle)
        : endAngle - t * (endAngle - startAngle);
      points.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0));
    }

    const curve = new THREE.CatmullRomCurve3(points);
    const tube = new THREE.TubeGeometry(curve, 24, 0.065, 10, false);

    const tip = points[points.length - 1];
    const prev = points[points.length - 2];
    const tangent = new THREE.Vector3().subVectors(tip, prev).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);

    return { tubeGeom: tube, conePos: tip, coneQuat: quat };
  }, [spec.dir]);

  useEffect(() => {
    return () => {
      tubeGeom.dispose();
    };
  }, [tubeGeom]);

  // Position & orient the XY-plane arrow to match the move axis & face offset
  let offset = 0;
  if ('Rrf'.includes(spec.base) || spec.base === 'U' || spec.base === 'u' || spec.base === 'F') {
    if (spec.base === 'R' || spec.base === 'r') offset = 1.15;
    if (spec.base === 'U' || spec.base === 'u') offset = 1.15;
    if (spec.base === 'F' || spec.base === 'f') offset = 1.15;
  }
  if (spec.base === 'L' || spec.base === 'l' || spec.base === 'D' || spec.base === 'd' || spec.base === 'B' || spec.base === 'b') {
    offset = -1.15;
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

  const arrowColor = spec.turns === 2 ? '#f59e0b' : '#22d3ee';

  return (
    <group position={groupPos} rotation={groupRot}>
      <mesh geometry={tubeGeom}>
        <meshStandardMaterial color={arrowColor} emissive={arrowColor} emissiveIntensity={0.65} />
      </mesh>
      <mesh position={conePos} quaternion={coneQuat}>
        <coneGeometry args={[0.17, 0.38, 12]} />
        <meshStandardMaterial color={arrowColor} emissive={arrowColor} emissiveIntensity={0.65} />
      </mesh>
    </group>
  );
};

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
      <ambientLight intensity={0.85} />
      <directionalLight position={[6, 10, 8]} intensity={1.15} />
      <directionalLight position={[-6, -8, -6]} intensity={0.45} />

      <group>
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
  return (
    <div className={`relative w-full ${height} rounded-2xl overflow-hidden bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border border-slate-800/90 shadow-inner`}>
      <Canvas camera={{ position: [4.6, 3.8, 5.2], fov: 38 }} dpr={[1, 2]}>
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
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-xl bg-slate-900/85 backdrop-blur border border-cyan-500/40 px-3 py-1.5 shadow-lg">
          <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="text-xs text-slate-400">Đang xoay:</span>
          <span className="font-mono text-base font-bold text-cyan-300">{activeMove}</span>
        </div>
      )}

      {/* Drag Hint */}
      <div className="pointer-events-none absolute bottom-2.5 right-3 text-[11px] text-slate-500 bg-slate-950/60 px-2 py-0.5 rounded-md">
        Kéo chuột để xoay góc nhìn • Cuộn để phóng to/nhỏ
      </div>
    </div>
  );
};
