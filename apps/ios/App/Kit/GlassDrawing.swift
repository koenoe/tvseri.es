import Core
import SwiftUI
import UIKit

/// The pieces a glass bake draws with, in the top-left, y-down space
/// `GlassBake.draw` hands out, matching how SwiftUI lays out what the
/// live views drew.
nonisolated enum GlassDrawing {
    /// A gradient stop: one colour at `alpha`, `at` from 0 to 1.
    nonisolated struct Stop: Hashable, Sendable {
        let alpha: Double
        let at: Double
    }

    /// The page colour from the API's `#rrggbb`, else the ground (`Color(ink:)`).
    static func ink(_ hex: String) -> CGColor {
        guard let color = HexColor(hex) else { return asset("Ground") }
        return CGColor(srgbRed: color.red, green: color.green, blue: color.blue, alpha: 1)
    }

    /// The colour at half brightness, else the deep ground (`Color(halfInk:)`).
    static func halfInk(_ hex: String) -> CGColor {
        guard let color = HexColor(hex) else { return asset("GroundDeep") }
        return CGColor(srgbRed: color.red / 2, green: color.green / 2, blue: color.blue / 2, alpha: 1)
    }

    private static func asset(_ name: String) -> CGColor {
        let color = UIColor(named: name) ?? .black
        return color.resolvedColor(with: UITraitCollection(userInterfaceStyle: .dark)).cgColor
    }

    /// `rect` filled with `color` along `stops`, padded past both ends like
    /// SwiftUI's `LinearGradient`; `from` and `to` are unit points of `rect`.
    static func linear(_ context: CGContext, _ stops: [Stop], color: CGColor, in rect: CGRect, from: UnitPoint, to: UnitPoint) {
        guard let gradient = gradient(stops, color: color) else { return }
        context.saveGState()
        context.clip(to: rect)
        context.drawLinearGradient(
            gradient,
            start: point(from, in: rect),
            end: point(to, in: rect),
            options: [.drawsBeforeStartLocation, .drawsAfterEndLocation]
        )
        context.restoreGState()
    }

    /// `rect` filled with a circular gradient around its centre, as
    /// SwiftUI's `RadialGradient(center: .center, …)`.
    static func radial(_ context: CGContext, _ stops: [Stop], color: CGColor, in rect: CGRect, startRadius: CGFloat, endRadius: CGFloat) {
        guard let gradient = gradient(stops, color: color) else { return }
        let centre = CGPoint(x: rect.midX, y: rect.midY)
        context.saveGState()
        context.clip(to: rect)
        context.drawRadialGradient(
            gradient,
            startCenter: centre,
            startRadius: startRadius,
            endCenter: centre,
            endRadius: endRadius,
            options: [.drawsBeforeStartLocation, .drawsAfterEndLocation]
        )
        context.restoreGState()
    }

    /// `image` filling `rect`, centred and cut to it, as `Picture`'s
    /// `.fill` draws a hero or card.
    static func filling(_ context: CGContext, _ image: CGImage, in rect: CGRect) {
        let size = CGSize(width: image.width, height: image.height)
        guard size.width > 0, size.height > 0 else { return }
        let fill = max(rect.width / size.width, rect.height / size.height)
        let drawn = CGRect(
            x: rect.midX - size.width * fill / 2,
            y: rect.midY - size.height * fill / 2,
            width: size.width * fill,
            height: size.height * fill
        )
        context.saveGState()
        context.clip(to: rect)
        context.interpolationQuality = .high
        // CGContext draws images y-up; flip about the drawn rect's middle.
        context.translateBy(x: 0, y: drawn.minY + drawn.maxY)
        context.scaleBy(x: 1, y: -1)
        context.draw(image, in: drawn)
        context.restoreGState()
    }

    private static func gradient(_ stops: [Stop], color: CGColor) -> CGGradient? {
        // One colour at every stop (fading to its own clear, never black),
        // so interpolating straight or premultiplied comes out the same.
        let colors = stops.map { color.copy(alpha: $0.alpha) ?? color } as CFArray
        let locations = stops.map { CGFloat($0.at) }
        return CGGradient(colorsSpace: GlassBake.sRGB, colors: colors, locations: locations)
    }

    private static func point(_ unit: UnitPoint, in rect: CGRect) -> CGPoint {
        CGPoint(x: rect.minX + unit.x * rect.width, y: rect.minY + unit.y * rect.height)
    }
}
