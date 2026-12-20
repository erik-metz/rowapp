import AppKit
import CoreGraphics

func hex(_ h: UInt32, _ a: CGFloat = 1) -> CGColor {
  CGColor(red: CGFloat((h >> 16) & 0xFF) / 255, green: CGFloat((h >> 8) & 0xFF) / 255, blue: CGFloat(h & 0xFF) / 255, alpha: a)
}

/// Draws the RowApp heart: a heart with a heartbeat line, scaled into `rect`.
func drawMark(_ ctx: CGContext, _ rect: CGRect, heart: CGColor, line: CGColor) {
  let s = rect.width
  let x0 = rect.minX, y0 = rect.minY
  func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x0 + x * s, y: y0 + (1 - y) * s) }
  let path = CGMutablePath()
  path.move(to: p(0.5, 0.88))
  path.addCurve(to: p(0.06, 0.38), control1: p(0.30, 0.70), control2: p(0.06, 0.58))
  path.addCurve(to: p(0.5, 0.20), control1: p(0.06, 0.12), control2: p(0.40, 0.08))
  path.addCurve(to: p(0.94, 0.38), control1: p(0.60, 0.08), control2: p(0.94, 0.12))
  path.addCurve(to: p(0.5, 0.88), control1: p(0.94, 0.58), control2: p(0.70, 0.70))
  path.closeSubpath()
  ctx.addPath(path); ctx.setFillColor(heart); ctx.fillPath()
  let ecg = CGMutablePath()
  ecg.move(to: p(0.0, 0.5))
  for (x, y) in [(0.28, 0.5), (0.36, 0.62), (0.44, 0.28), (0.54, 0.74), (0.62, 0.42), (0.68, 0.5), (1.0, 0.5)] as [(CGFloat, CGFloat)] {
    ecg.addLine(to: p(x, y))
  }
  ctx.addPath(ecg); ctx.setStrokeColor(line); ctx.setLineWidth(s * 0.055)
  ctx.setLineJoin(.round); ctx.setLineCap(.round); ctx.strokePath()
}

func render(_ name: String, size: Int, alpha: Bool, bg: CGColor?, markRect: CGRect, heart: CGColor, line: CGColor) {
  let cs = CGColorSpace(name: CGColorSpace.sRGB)!
  let info = alpha ? CGImageAlphaInfo.premultipliedLast.rawValue : CGImageAlphaInfo.noneSkipLast.rawValue
  let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0, space: cs, bitmapInfo: info)!
  if let bg { ctx.setFillColor(bg); ctx.fill(CGRect(x: 0, y: 0, width: size, height: size)) }
  drawMark(ctx, markRect, heart: heart, line: line)
  let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1] + "/" + name))
}

let bg = hex(0x0b1420), accent = hex(0x3fb6ff), heart = hex(0xff5d5d)
let clear = hex(0, 0)
render("icon.png", size: 1024, alpha: false, bg: bg, markRect: CGRect(x: 192, y: 192, width: 640, height: 640), heart: heart, line: accent)
render("splash-icon.png", size: 1024, alpha: true, bg: nil, markRect: CGRect(x: 192, y: 192, width: 640, height: 640), heart: heart, line: accent)
render("android-icon-foreground.png", size: 1024, alpha: true, bg: nil, markRect: CGRect(x: 312, y: 312, width: 400, height: 400), heart: heart, line: accent)
render("android-icon-background.png", size: 1024, alpha: false, bg: bg, markRect: .zero, heart: clear, line: clear)
render("android-icon-monochrome.png", size: 1024, alpha: true, bg: nil, markRect: CGRect(x: 312, y: 312, width: 400, height: 400), heart: hex(0xffffff), line: clear)
