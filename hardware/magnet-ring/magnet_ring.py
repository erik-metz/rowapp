"""Split magnet ring for a 26 mm shaft (Christopeit WP1000). Both halves are identical: print the part twice.
Needs: pip install build123d     All sizes in mm.

This is the original model printed for the WP1000. The generator on the RowApp page /build
(src/lib/hardware/magnetRing.ts) is a port of it that adapts the sizes to other shafts and magnets."""
from math import hypot
from build123d import *

SHAFT = 26.0
CLEARANCE = 0.2      # added to the bore diameter
GAP = 1.0            # air between the halves, so they clamp
MAG_D, MAG_T = 10.0, 5.0
FLOOR = 0.8
H = FLOOR + MAG_D + 0.6
R_IN = 24.0          # inner face of the magnet pockets
PW, PT = MAG_D + 0.3, MAG_T + 0.3      # pocket width / depth
R = hypot(R_IN + PT, PW / 2) + 0.85
ANGLES = (39, 99, 159)                 # second half: +180 -> every 60 degrees
XS, ZC = 16.5, H / 2                   # clamp screws
SEAT = 7.5                             # screw head seat, from the parting plane
NUT_W, NUT_T = 5.75, 2.7               # M3 nut: across flats / thickness
GRUB = 69                              # angle of the screw onto the shaft

def box(x0, x1, y0, y1, z0, z1):
    return Pos((x0+x1)/2, (y0+y1)/2, (z0+z1)/2) * Box(x1-x0, y1-y0, z1-z0)

def cyl_x(r, x0, x1, z=ZC):            # cylinder along +X
    return Pos((x0+x1)/2, 0, z) * Rot(0, 90, 0) * Cylinder(r, x1-x0)

def cyl_y(r, x, y0, y1, z=ZC):
    return Pos(x, (y0+y1)/2, z) * Rot(90, 0, 0) * Cylinder(r, y1-y0)

def wedge(x, b0, b1, y0, y1, h):       # tapered guide, y0 -> y1
    return extrude(make_face(Polyline((x-b0/2, y0), (x+b0/2, y0),
                   (x+b1/2, y1), (x-b1/2, y1), close=True)), h, dir=(0, 0, 1))

def half():
    p = Pos(0, 0, H/2) * Cylinder(R, H)
    p -= Pos(0, 0, H/2) * Cylinder((SHAFT+CLEARANCE)/2, H+2)
    p &= box(-50, 50, GAP/2, 50, -1, H+1)
    for a in ANGLES:                                   # magnet pockets, open at the top
        p -= Rot(0, 0, a) * box(R_IN, R_IN+PT, -PW/2, PW/2, FLOOR, H+1)
    # right: nut and groove
    p -= cyl_y(1.7, XS, -1, 13)
    p -= box(XS-NUT_W/2, XS+NUT_W/2, 4, 4+NUT_T, ZC-3.35, H+1)
    p -= wedge(24.5, 5.4, 4.4, GAP/2-.01, 4.8, 5.8)
    # left: screw head and tongue
    p -= cyl_y(1.7, -XS, -1, SEAT+1)
    p -= cyl_y(3.1, -XS, SEAT, 40)
    p += wedge(-24.5, 5.0, 4.0, GAP/2+.01, -4.0, 5.5)
    # screw onto the shaft
    q = Rot(0, 0, GRUB)
    p -= q * cyl_x(1.7, 10, 30)
    p -= q * cyl_x(3.2, 22.5, 40)
    p -= q * box(15.8, 15.8+NUT_T, -NUT_W/2, NUT_W/2, ZC-3.35, H+1)
    return p

if __name__ == "__main__":
    a = half()
    export_stl(a, "wp1000-half-print-2x.stl", tolerance=0.02, angular_tolerance=0.1)
    export_step(a, "wp1000-half.step")
    print(f"outer D {2*R:.1f}  height {H:.1f}")
