# Magnet ring (WP1000)

Split ring that carries the magnets for the Hall sensor on the flywheel shaft. Two identical halves clamp around
the shaft, so the shaft can stay in the machine. This is the ring printed for the Christopeit WP1000.

For other shafts and magnets use the generator on the RowApp page **/build**: it builds the same design in the
browser (`src/lib/hardware/magnetRing.ts`) and downloads an STL. Its defaults reproduce this ring.

| File | Contents |
|---|---|
| `wp1000-half-print-2x.stl` | Print file: one half, print it twice |
| `wp1000-half.step` | The same half for CAD programs (Fusion, FreeCAD, …) |
| `magnet_ring.py` | Source of both files ([build123d](https://github.com/gumyr/build123d)); sizes at the top |
| `preview.png` | Rendering |

## Sizes (mm)

| | |
|---|---|
| Shaft | Ø 26.0, bore Ø 26.2 |
| Outer diameter | 61.2 |
| Height | 11.4 |
| Gap between the halves | 1.0, so the screws pull the halves onto the shaft |
| Magnets | 6 discs Ø 10 × 5, three per half, every 60°, standing upright in pockets open at the top, flat side facing out |
| Plastic in front of the magnets | 0.85–1.3 |

## Parts

- 6 neodymium disc magnets 10 × 5 mm, all with the same pole facing out (the A3144 reacts to one pole only)
- 2 × M3 × 16 screws to clamp the halves, 2 × M3 × 10 screws pressing on the shaft, 4 × M3 nuts
