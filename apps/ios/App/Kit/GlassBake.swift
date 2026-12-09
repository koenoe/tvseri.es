import CoreImage
import SwiftUI
import Synchronization
import UIKit

/// Frosted glass baked once per picture and size, then drawn as a plain
/// image. A live `blur(radius:)` over art is a filter the render server runs
/// again on every frame the layer moves (each scroll frame, each fold), and
/// the art behind these panes never changes, so its blur needn't either.
/// Bakes run off the main thread and land in one memory cache keyed by the
/// picture, the recipe and the size in pixels, so a pose that comes back
/// (folding shut, then open again) finds its bake waiting.
nonisolated enum GlassBake {
    /// How a bake matches SwiftUI's `blur(radius:)`, fitted and held to it
    /// by the snapshot pairs (`GlassBakeSnapshotTests`): Core Image's sigma
    /// equals the radius in points, blurring gamma-encoded sRGB as Core
    /// Animation does (linear light comes out 7–10 levels off), with clear
    /// edges (clamped or mirrored edges fit worse).
    nonisolated struct Blur: Hashable, Sendable {
        /// Core Image's sigma for one point of SwiftUI's radius.
        var sigmaPerPoint: CGFloat = 1
        var space: Space = .sRGB
        /// Pixels per point. A 12 pt blur leaves no detail finer than a few
        /// points, so the screen's 3× would cost nine times the memory for
        /// the same look.
        var scale: CGFloat = 1
        nonisolated enum Space: Hashable, Sendable {
            /// Core Image's default: linear light.
            case linear
            /// Gamma-encoded sRGB values, as Core Animation blurs them.
            case sRGB
            /// No colour management at all.
            case none
        }
    }

    static let blur = Blur()

    nonisolated struct Key: Hashable, Sendable {
        /// The picture's address, or the colour when there's none.
        let source: String
        /// The recipe and its inputs (shade, tint strength, version).
        let recipe: String
        let width: Int
        let height: Int
        let blur: Blur

        init(source: String, recipe: String, size: CGSize, blur: Blur) {
            self.source = source
            self.recipe = recipe
            self.blur = blur
            width = Int((size.width * blur.scale).rounded())
            height = Int((size.height * blur.scale).rounded())
        }
    }

    /// A bake already made, for a body to draw on its first frame.
    static func cached(_ key: Key) -> CGImage? {
        store.cache.object(forKey: KeyBox(key))?.image
    }

    /// The bake for `key`: cached, already running for another pane (the
    /// card's bar and pill share one), or made now off the main thread.
    @concurrent static func bake(_ key: Key, make: @escaping @Sendable () async -> CGImage?) async -> CGImage? {
        if let image = cached(key) { return image }
        let task = running.withLock { running in
            if let task = running[key] { return task }
            let task = Task<CGImage?, Never> {
                let image = await make()
                if let image {
                    store.cache.setObject(ImageBox(image), forKey: KeyBox(key), cost: image.bytesPerRow * image.height)
                }
                _ = GlassBake.running.withLock { $0.removeValue(forKey: key) }
                return image
            }
            running[key] = task
            return task
        }
        return await task.value
    }

    /// `source` blurred like `blur(radius:)` without `opaque`: the edges fade
    /// to clear, then sit on `base` when there is one (the pane's own fill).
    static func blurred(_ source: CGImage, radius: CGFloat, over base: CGColor?, blur: Blur) -> CGImage? {
        let input = CIImage(cgImage: source)
        let extent = input.extent
        let sigma = Double(radius * blur.scale * blur.sigmaPerPoint)
        var output = input.applyingGaussianBlur(sigma: sigma).cropped(to: extent)
        if let base {
            output = output.composited(over: CIImage(color: CIColor(cgColor: base)).cropped(to: extent))
        }
        return render(output, extent: extent, blur: blur)
    }

    /// `image` rendered to 8-bit sRGB in the blur's working space.
    static func render(_ image: CIImage, extent: CGRect, blur: Blur) -> CGImage? {
        context(blur.space).createCGImage(image, from: extent, format: .RGBA8, colorSpace: sRGB)
    }

    /// Draws a bake's source at `size` points, top-left origin, `scale`
    /// pixels a point.
    static func draw(_ size: CGSize, scale: CGFloat, _ body: (CGContext) -> Void) -> CGImage? {
        let format = UIGraphicsImageRendererFormat()
        format.scale = scale
        format.opaque = false
        format.preferredRange = .standard
        return UIGraphicsImageRenderer(size: size, format: format).image { body($0.cgContext) }.cgImage
    }

    static var sRGB: CGColorSpace {
        CGColorSpace(name: CGColorSpace.sRGB)!
    }

    private static func context(_ space: Blur.Space) -> CIContext {
        switch space {
        case .linear: store.linear
        case .sRGB: store.sRGB
        case .none: store.plain
        }
    }

    private static let store = Store()

    /// CIContext and NSCache are thread-safe; Swift just can't see it.
    private nonisolated final class Store: @unchecked Sendable {
        let linear = CIContext(options: [.cacheIntermediates: false])
        let sRGB = CIContext(options: [.workingColorSpace: GlassBake.sRGB, .cacheIntermediates: false])
        let plain = CIContext(options: [.workingColorSpace: NSNull(), .cacheIntermediates: false])
        /// A few screens of cards and a hero or two; bakes are small at 1×.
        let cache: NSCache<KeyBox, ImageBox> = {
            let cache = NSCache<KeyBox, ImageBox>()
            cache.totalCostLimit = 48 * 1024 * 1024
            return cache
        }()
    }

    private static let running = Mutex<[Key: Task<CGImage?, Never>]>([:])

    private nonisolated final class KeyBox: NSObject {
        let key: Key
        init(_ key: Key) { self.key = key }
        override var hash: Int { key.hashValue }
        override func isEqual(_ object: Any?) -> Bool { (object as? KeyBox)?.key == key }
    }

    private nonisolated final class ImageBox {
        let image: CGImage
        init(_ image: CGImage) { self.image = image }
    }
}

extension EnvironmentValues {
    /// The blur glass bakes match; the snapshot pairs try others.
    @Entry var glassBlur = GlassBake.blur
}
