import SwiftUI
import Testing
import UIKit

/// A view drawn at 1× on a mid-grey ground with 40 pt around it (room for a
/// shadow), as RGBA bytes, to compare two drawings pixel for pixel.
@MainActor
enum RenderedPixels {
    static func of(_ view: some View) throws -> [UInt8] {
        let renderer = ImageRenderer(content: view.padding(40).background(Color(white: 0.3)))
        renderer.scale = 1
        return try Pixels(#require(renderer.cgImage)).bytes
    }

    /// The largest channel difference, in 8-bit levels; `.max` when the
    /// drawings differ in size.
    static func largestDifference(_ a: [UInt8], _ b: [UInt8]) -> Int {
        guard a.count == b.count else { return .max }
        return zip(a, b).map { abs(Int($0) - Int($1)) }.max() ?? 0
    }

    /// Pixels carrying a hue (channels more than 16 levels apart), with the
    /// box they span: a ghost has none (DESIGN.md, Loading). The ground
    /// itself is 9 apart; a redacted IMDb star drew 20 to 25, which the
    /// old 24 missed in two poses of three.
    static func hued(in image: UIImage) throws -> (count: Int, box: CGRect) {
        let hued = try Pixels(image).matching { r, g, b in max(r, g, b) - min(r, g, b) > 16 }
        return (hued.count, hued.box ?? .zero)
    }
}
