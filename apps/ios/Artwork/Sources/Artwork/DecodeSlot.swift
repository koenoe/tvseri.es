import CoreGraphics
import CoreImage
import CoreImage.CIFilterBuiltins
import Kingfisher
import UIKit

/// The size a picture is fetched and decoded at: one fixed box per kind of
/// slot, the largest that slot is drawn at in any pose, never read from the
/// live frame. Folding, rotating or a row's width changing asks for the same
/// file and reuses the same decode, so nothing reloads or flickers and the
/// view keeps its identity.
public enum DecodeSlot: Hashable, Sendable, CaseIterable {
    /// Every poster tile (rows, recommendations): 188 pt, the widest row's.
    case poster
    /// A small poster beside a line (an opened pass's earlier episodes).
    case posterMark
    /// 16:9 tiles: episode tiles, backdrop tiles, up to 400 pt wide.
    case still
    /// 16:9 cards up to a pane's or the page's width (Pick one, Focus).
    case card
    /// A small still beside a line (the watched group's rows).
    case thumb
    /// A hero's art: the widest Duo hero, filled.
    case hero
    /// The hero's ambient copy: TMDB's 300 px file, blurred, so decoded small.
    case ambient
    /// Title art in its held box.
    case logo
    /// A face or headshot.
    case face
    /// A provider or network mark.
    case icon

    /// The box in points (pixels at scale 1 for `ambient`).
    public var points: CGSize {
        switch self {
        case .poster: CGSize(width: 188, height: 282)
        case .posterMark: CGSize(width: 36, height: 54)
        case .still: CGSize(width: 400, height: 225)
        case .card: CGSize(width: 640, height: 360)
        case .thumb: CGSize(width: 96, height: 54)
        case .hero: CGSize(width: 1280, height: 720)
        case .ambient: CGSize(width: 300, height: 169)
        case .logo: CGSize(width: 320, height: 120)
        case .face: CGSize(width: 72, height: 91)
        case .icon: CGSize(width: 48, height: 48)
        }
    }

    /// The scale it's decoded at: the screen's, except the ambient's fixed
    /// small file.
    public func scale(on displayScale: CGFloat) -> CGFloat {
        self == .ambient ? 1 : displayScale
    }

    /// The width in pixels to ask the image server for: the box's, or less
    /// where the caller knows the slot never draws that wide (`drawnUpTo`, in
    /// points). The decode keeps the box, and a smaller file is never
    /// enlarged, so the processor and its cache entries stay the same.
    public func pixelWidth(on displayScale: CGFloat, drawnUpTo width: CGFloat? = nil) -> Int {
        Int((min(width ?? points.width, points.width) * scale(on: displayScale)).rounded(.up))
    }

    /// How every fetch for this slot asks Kingfisher (the view, a prefetch,
    /// a warm, a bake's decode), so all of them land on one cache entry: the
    /// slot's decode at the screen's scale, read back from disk decoded.
    /// No `.backgroundDecode`: the downsample already hands back a decoded
    /// bitmap, and redrawing it made a second one (`DecodingCacheSerializer`).
    func options(for url: URL, on displayScale: CGFloat) -> KingfisherOptionsInfo {
        ArtworkMemory.configure()
        return [
            .asyncCacheTypeCheck,
            .processor(processor),
            .scaleFactor(scale(on: displayScale)),
            .cacheSerializer(DecodingCacheSerializer(key: url.cacheKey)),
        ]
    }

    /// The decode: downsampled to the slot's box; `.ambient` also pre-bakes
    /// the hero shade's Gaussian blur, saturation and dim once off-main so
    /// navigation transitions never drop or re-rasterize a live CAFilter blur.
    var processor: any ImageProcessor {
        switch self {
        case .ambient:
            AmbientImageProcessor(size: points)
        default:
            DownsamplingImageProcessor(size: points)
        }
    }
}

/// Downsamples a 300 px ambient backdrop and bakes the web's hero ambient
/// filter (`blur(44px) saturate(1.4) brightness(0.62)`) into the cached
/// bitmap once on a background queue. Drawing the result as a plain `UIImage`
/// eliminates live `CAFilter` offscreen blur passes that flicker on
/// `NavigationStack` zoom-back transitions.
private struct AmbientImageProcessor: ImageProcessor {
    let size: CGSize

    var identifier: String {
        "es.tvseri.ambient.v1(\(Int(size.width))x\(Int(size.height)))"
    }

    private static let context = CIContext(options: [.useSoftwareRenderer: false])

    func process(item: ImageProcessItem, options: KingfisherParsedOptionsInfo) -> KFCrossPlatformImage? {
        guard let downsampled = DownsamplingImageProcessor(size: size).process(item: item, options: options),
              let cgImage = downsampled.cgImage
        else {
            return nil
        }

        let input = CIImage(cgImage: cgImage)
        let extent = input.extent
        guard !extent.isEmpty else { return downsampled }

        // Matches HeroShadeRecipe's 44 / 690 blur-to-box ratio scaled to the
        // 300x169 bitmap (accounting for the 1.18x scaleEffect in HeroShade).
        let blur = CIFilter.gaussianBlur()
        blur.inputImage = input.clampedToExtent()
        blur.radius = Float(extent.height * 0.058)

        guard let blurred = blur.outputImage?.cropped(to: extent) else { return downsampled }

        let controls = CIFilter.colorControls()
        controls.inputImage = blurred
        controls.saturation = 1.4

        guard let saturated = controls.outputImage else { return downsampled }

        let dim = CIFilter.colorMatrix()
        dim.inputImage = saturated
        dim.rVector = CIVector(x: 0.62, y: 0, z: 0, w: 0)
        dim.gVector = CIVector(x: 0, y: 0.62, z: 0, w: 0)
        dim.bVector = CIVector(x: 0, y: 0, z: 0.62, w: 0)
        dim.aVector = CIVector(x: 0, y: 0, z: 0, w: 1)
        dim.biasVector = CIVector(x: 0, y: 0, z: 0, w: 0)

        guard let output = dim.outputImage,
              let rendered = Self.context.createCGImage(output, from: extent)
        else {
            return downsampled
        }

        return UIImage(cgImage: rendered, scale: 1, orientation: .up)
    }
}
