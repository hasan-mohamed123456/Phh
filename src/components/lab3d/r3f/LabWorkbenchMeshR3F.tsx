import React, { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { createLabMatTexture } from '../labTextures';
import { BENCH_SLOTS, BenchSlot } from './workbenchCatalog';

interface LabWorkbenchMeshR3FProps {
  showDropSlots: boolean;
  armedToPlace: boolean;
  occupiedSlots: Set<number>;
  onSelectSlot: (slot: BenchSlot) => void;
  onClearSelection: () => void;
}

/**
 * Heavy dark-navy PHYSICS LAB 3 workbench with beveled metallic perimeter rails,
 * steel legs, blue centimeter cutting mat, and interactive snapped drop-zone slots.
 */
export const LabWorkbenchMeshR3F: React.FC<LabWorkbenchMeshR3FProps> = ({
  showDropSlots,
  armedToPlace,
  occupiedSlots,
  onSelectSlot,
  onClearSelection,
}) => {
  const { gl } = useThree();
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);

  const matTexture = useMemo(() => {
    const tex = createLabMatTexture();
    tex.anisotropy = gl.capabilities.getMaxAnisotropy();
    return tex;
  }, [gl]);

  useEffect(() => {
    return () => {
      matTexture.dispose();
    };
  }, [matTexture]);

  return (
    <group>
      {/* Heavy dark-navy workbench slab */}
      <mesh
        position={[0, -0.22, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onClearSelection();
        }}
      >
        <boxGeometry args={[11.4, 0.42, 6.8]} />
        <meshStandardMaterial color="#101f36" roughness={0.62} metalness={0.32} />
      </mesh>

      {/* Subtle electric-blue accent skirt bevel */}
      <mesh position={[0, -0.44, 0]}>
        <boxGeometry args={[11.1, 0.06, 6.5]} />
        <meshStandardMaterial color="#0ea5e9" emissive="#0284c7" emissiveIntensity={0.45} roughness={0.35} metalness={0.6} />
      </mesh>

      {/* Precision blue centimeter gridded cutting mat */}
      <mesh
        position={[0, 0.002, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onClearSelection();
        }}
      >
        <planeGeometry args={[10.6, 6.0]} />
        <meshStandardMaterial
          map={matTexture}
          roughness={0.56}
          metalness={0.06}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Brushed metallic perimeter rails */}
      {[
        { pos: [0, -0.02, 3.4] as [number, number, number], args: [11.48, 0.08, 0.08] as [number, number, number] },
        { pos: [0, -0.02, -3.4] as [number, number, number], args: [11.48, 0.08, 0.08] as [number, number, number] },
        { pos: [-5.7, -0.02, 0] as [number, number, number], args: [0.08, 0.08, 6.88] as [number, number, number] },
        { pos: [5.7, -0.02, 0] as [number, number, number], args: [0.08, 0.08, 6.88] as [number, number, number] },
      ].map((r, i) => (
        <mesh key={i} position={r.pos}>
          <boxGeometry args={r.args} />
          <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.26} />
        </mesh>
      ))}

      {/* Steel workbench legs */}
      {[
        [-5.1, -1.02, -2.8],
        [5.1, -1.02, -2.8],
        [-5.1, -1.02, 2.8],
        [5.1, -1.02, 2.8],
      ].map(([lx, ly, lz], i) => (
        <group key={i} position={[lx, ly, lz]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.14, 0.12, 1.4, 16]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.34} />
          </mesh>
          <mesh position={[0, -0.68, 0]}>
            <cylinderGeometry args={[0.22, 0.24, 0.08, 16]} />
            <meshStandardMaterial color="#0b1120" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Subtle architectural dark-navy studio floor */}
      <mesh position={[0, -1.74, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[64, 64]} />
        <meshStandardMaterial color="#050b16" roughness={0.94} metalness={0.08} />
      </mesh>

      {/* Modular drop-zone grid slots on the cutting mat */}
      {(showDropSlots || armedToPlace) &&
        BENCH_SLOTS.map((slot) => {
          const isOccupied = occupiedSlots.has(slot.index);
          const isHovered = hoveredSlot === slot.index;
          const canDrop = armedToPlace && !isOccupied;

          if (!armedToPlace && isOccupied) return null;

          const borderColor = canDrop
            ? isHovered
              ? '#38bdf8'
              : '#0ea5e9'
            : isOccupied
              ? '#334155'
              : '#1e3a5f';

          return (
            <group key={slot.index} position={[slot.x, 0.012, slot.z]}>
              <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHoveredSlot(slot.index);
                  if (canDrop) document.body.style.cursor = 'copy';
                }}
                onPointerOut={() => {
                  setHoveredSlot((prev) => (prev === slot.index ? null : prev));
                  document.body.style.cursor = 'auto';
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isOccupied) onSelectSlot(slot);
                }}
              >
                <planeGeometry args={[1.68, 1.38]} />
                <meshBasicMaterial
                  color={isHovered && canDrop ? '#0ea5e9' : canDrop ? '#0284c7' : '#0b2545'}
                  transparent
                  opacity={isHovered && canDrop ? 0.36 : canDrop ? 0.18 : 0.08}
                  depthWrite={false}
                />
              </mesh>
              {/* Crisp corner frame outline */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
                <ringGeometry args={[0.32, 0.36, 4]} />
                <meshBasicMaterial
                  color={borderColor}
                  transparent
                  opacity={isHovered && canDrop ? 0.95 : canDrop ? 0.65 : 0.25}
                  depthWrite={false}
                />
              </mesh>
            </group>
          );
        })}
    </group>
  );
};
