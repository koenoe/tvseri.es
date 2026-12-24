import Artwork
import CoreImage
import SwiftUI
import Synchronization
import UIKit

/// Frosted glass baked once per picture and size, then drawn as a plain
/// image. A live `blur(radius:)` over art is a filter the render server runs
/// again on every frame the layer moves (each scroll frame, each fold), and
/// the art behind these panes never changes, so its blur needn't either.
/// Bakes run off the main thread and land in the pictures' own memory cache
/// (Kingfisher's, through `ArtworkCache`), keyed by the picture, the recipe
/// and the size in pixels, so a pose that comes back (folding shut, then
/// open again) finds its bake waiting.
nonisolated enum GlassBake {
    nonisolated struct Key: Hashable, Sendable {
        /// The picture's address, or the colour when there's none.
        let source: String
        /// The recipe and its inputs (shade, tint strength, version).
        let recipe: String
        let width: Int
        let height: Int

        init(source: String, recipe: String, size: CGSize) {
            self.source = source
            self.recipe = recipe
            width = Int(size.width.rounded())
            height = Int(size.height.rounded())
        }

        /// The key in the pictures' memory cache (`ArtworkCache.storeMade`).
        var cacheKey: String {
            "glass|\(source)|\(recipe)|\(width)x\(height)"
        }
    }

    /// What a bake's work made.
    nonisolated struct Made: Sendable {
        let image: CGImage
        /// False when a picture in it didn't load: it's drawn but not kept,
        /// so the next pane bakes it again.
        var isWhole = true
    }

    /// A bake already made, for a body to draw on its first frame.
    static func cached(_ key: Key) -> CGImage? {
        ArtworkCache.made(forKey: key.cacheKey)
    }

    /// The bake for `key`: cached, already running for another pane (the
    /// card's bar and pill share one), or made now off the main thread.
    @concurrent static func bake(_ key: Key, make: @escaping @Sendable () async -> Made?) async -> CGImage? {
        if let image = cached(key) { return image }
        let task = running.withLock { running in
            if let task = running[key] { return task }
            let task = Task<CGImage?, Never> {
                let made = await make()
                if let made, made.isWhole {
                    ArtworkCache.storeMade(made.image, forKey: key.cacheKey)
                }
                _ = GlassBake.running.withLock { $0.removeValue(forKey: key) }
                return made?.image
            }
            running[key] = task
            return task
        }
        return await task.value
    }

    /// `source` blurred like `blur(radius:)` without `opaque`: the edges fade
    /// to clear, then sit on `base` when there is one (the pane's own fill).
    ///
    /// Fitted to SwiftUI's blur and held to it by the snapshot pairs
    /// (`GlassBakeSnapshotTests`): Core Image's sigma equals the radius in
    /// points, blurring gamma-encoded sRGB as Core Animation does (linear
    /// light comes out 7–10 levels off), with clear edges (clamped or
    /// mirrored edges fit worse).
    static func blurred(_ source: CGImage, radius: CGFloat, over base: CGColor?) -> CGImage? {
        let input = CIImage(cgImage: source)
        let extent = input.extent
        var output = input.applyingGaussianBlur(sigma: Double(radius)).cropped(to: extent)
        if let base {
            output = output.composited(over: CIImage(color: CIColor(cgColor: base)).cropped(to: extent))
        }
        return render(output, extent: extent)
    }

    static func render(_ image: CIImage, extent: CGRect) -> CGImage? {
        context.createCGImage(image, from: extent, format: .RGBA8, colorSpace: sRGB)
    }

    /// Draws a bake's source at `size` points, top-left origin, one pixel a
    /// point: a 12 pt blur leaves no detail finer than a few points, so the
    /// screen's 3× would cost nine times the memory for the same look.
    static func draw(_ size: CGSize, _ body: (CGContext) -> Void) -> CGImage? {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = false
        format.preferredRange = .standard
        return UIGraphicsImageRenderer(size: size, format: format).image { body($0.cgContext) }.cgImage
    }

    static var sRGB: CGColorSpace {
        CGColorSpace(name: CGColorSpace.sRGB)!
    }

    private static let context = CIContext(options: [.workingColorSpace: sRGB, .cacheIntermediates: false])

    /// Bakes in progress, so panes asking at once share one.
    private static let running = Mutex<[Key: Task<CGImage?, Never>]>([:])
}
