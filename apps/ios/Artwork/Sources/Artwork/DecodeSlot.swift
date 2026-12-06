import CoreGraphics
import Kingfisher

/// The size a picture is fetched and decoded at: one fixed box per kind of
/// slot, the largest that slot is drawn at in any pose, never read from the
/// live frame. Folding, rotating or a row's width changing asks for the same
/// file and reuses the same decode, so nothing reloads or flickers and the
/// view keeps its identity.
public enum DecodeSlot: Hashable, Sendable, CaseIterable {
    /// Every poster tile (rows, recommendations): 188 pt, the widest row's.
    case poster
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

    /// The width in pixels to ask the image server for.
    public func pixelWidth(on displayScale: CGFloat) -> Int {
        Int((points.width * scale(on: displayScale)).rounded(.up))
    }

    /// The decode: the box's longer side × the scale (Kingfisher downsamples
    /// to that, never up).
    var processor: DownsamplingImageProcessor {
        DownsamplingImageProcessor(size: points)
    }
}
