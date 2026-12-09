import Artwork
import SwiftUI

/// The app's one picture view, from the API's URL ('' for none): sized on
/// TMDB's ladder for its slot (`TMDBImage`, the web's loader), decoded at the
/// slot's fixed size (`DecodeSlot`), faded in once (`RemoteImage`). Each kind
/// keeps the web's frame while it loads and the web's fallback for a missing
/// picture; a picture that fails to load shows that same fallback (the app's
/// rule; the web leaves a broken image). Callers give it a frame.
struct Picture: View {
    nonisolated enum Kind: Equatable, Sendable {
        /// 2:3 with the 1 pt rim (`PosterArt.tsx`): white/5 while it loads;
        /// without art the web's ArtPlaceholder with the title.
        case poster
        /// A 16:9 backdrop tile (`BackdropTile.tsx`): white/5 while it loads
        /// and, without art, that frame alone.
        case tile
        /// A 16:9 episode still (`episodes/Still.tsx`): black while it loads;
        /// without one the stand-in (the series' backdrop, where the caller
        /// passes it), else the ArtPlaceholder without a title.
        case still
        /// A hero's art, filling its frame (`background/HeroArt.tsx`): no
        /// ghost; without art nothing, so the colour and tints show.
        case hero
        /// The hero's blurred copy: as `hero`, from TMDB's 300 px file.
        case ambient
        /// Title art, fitted bottom-leading, no ghost; without it nothing
        /// (`TitleArt` writes the title instead).
        case logo
        /// A face in a circle (`faces/Face.tsx`): without one the blank
        /// circle, white/10.
        case face

        /// The slot it's fetched and decoded for, unless the caller picks
        /// another (a still in a card, a thumbnail).
        var slot: DecodeSlot {
            switch self {
            case .poster: .poster
            case .tile, .still: .still
            case .hero: .hero
            case .ambient: .ambient
            case .logo: .logo
            case .face: .face
            }
        }
    }

    let url: String
    let kind: Kind
    /// A poster's corners: 10, 12 over 160 wide (TOKENS.md).
    var radius: CGFloat = 10
    /// The poster placeholder's words.
    var title = ""
    /// A still's stand-in when it has none or it fails (the series' backdrop).
    var standIn = ""
    var slot: DecodeSlot
    /// The decoded picture's size in pixels, once it's there.
    var onLoad: ((CGSize) -> Void)?
    /// Every source failed: the fallback is showing.
    var onFailure: (() -> Void)?

    @Environment(\.displayScale) private var displayScale
    @Environment(\.redactionReasons) private var redactionReasons
    /// Sources that failed to load, by their API URL.
    @State private var failed: Set<String> = []

    init(
        _ url: String,
        _ kind: Kind,
        radius: CGFloat = 10,
        title: String = "",
        standIn: String = "",
        slot: DecodeSlot? = nil,
        onLoad: ((CGSize) -> Void)? = nil,
        onFailure: (() -> Void)? = nil
    ) {
        self.url = url
        self.kind = kind
        self.radius = radius
        self.title = title
        self.standIn = standIn
        self.slot = slot ?? kind.slot
        self.onLoad = onLoad
        self.onFailure = onFailure
    }

    var body: some View {
        switch kind {
        case .poster:
            layers.aspectRatio(2 / 3, contentMode: .fit)
                .clipShape(.rect(cornerRadius: radius))
                .overlay(RoundedRectangle(cornerRadius: radius).strokeBorder(.white.opacity(0.1), lineWidth: 1))
        case .tile, .still:
            layers.aspectRatio(16 / 9, contentMode: .fit)
                .clipShape(.rect(cornerRadius: 12))
        case .hero, .ambient, .logo:
            layers
        case .face:
            layers.clipShape(.circle)
        }
    }

    @ViewBuilder private var layers: some View {
        let candidates = PictureSource.candidates(url, kind: kind, standIn: standIn)
        if let source = PictureSource.current(candidates, failed: failed),
           let address = Self.address(source, slot: slot, displayScale: displayScale) {
            RemoteImage(
                address,
                slot: slot,
                contentMode: kind == .logo ? .fit : .fill,
                alignment: kind == .logo ? .bottomLeading : .center,
                onLoad: onLoad
            ) {
                failed.insert(source)
                if PictureSource.current(candidates, failed: failed) == nil { onFailure?() }
            } loading: {
                loadingFrame
            }
            // A new source is a new image (Kingfisher keeps a view's first
            // URL); a pose change keeps the address, so it never reloads.
            .id(address)
            .accessibilityHidden(true)
        } else {
            fallback
                .accessibilityHidden(true)
        }
    }

    /// The frame behind a picture while it loads: the web's, never a pulse.
    @ViewBuilder private var loadingFrame: some View {
        switch kind {
        case .poster, .tile: Color.white.opacity(0.05)
        case .still: Color.black
        // A face's ring holds its place while it loads (`Face.tsx`).
        case .face: Circle().fill(.white.opacity(0.1))
        case .hero, .ambient, .logo: Color.clear
        }
    }

    /// What stands in for a missing or failed picture.
    @ViewBuilder private var fallback: some View {
        if redactionReasons.contains(.placeholder) {
            switch kind {
            case .poster, .tile, .still: Color.white.opacity(0.05)
            case .hero, .ambient, .logo: Color.clear
            case .face: Circle().fill(.white.opacity(0.1))
            }
        } else {
            switch kind {
            case .poster: ArtPlaceholder(title: title, radius: radius)
            case .tile: Color.white.opacity(0.05)
            case .still: ArtPlaceholder(title: "", radius: 12)
            case .hero, .ambient, .logo: Color.clear
            case .face: Circle().fill(.white.opacity(0.1))
            }
        }
    }

    /// The address a picture is fetched from for `slot`: the TMDB size of
    /// its kind at the slot's fixed width, so prefetching and drawing agree.
    static func address(_ url: String, slot: DecodeSlot, displayScale: CGFloat) -> URL? {
        guard !url.isEmpty else { return nil }
        return URL(string: TMDBImage.sized(url, pixels: slot.pixelWidth(on: displayScale)))
    }

    /// The address for a kind's own slot.
    static func address(_ url: String, kind: Kind, displayScale: CGFloat) -> URL? {
        address(url, slot: kind.slot, displayScale: displayScale)
    }
}

/// Which source a picture draws: the picture, then its stand-in, skipping
/// empty ones and ones that failed. `nil` is the fallback, the same for a
/// missing picture and a failed one.
nonisolated enum PictureSource {
    static func candidates(_ url: String, kind: Picture.Kind, standIn: String) -> [String] {
        kind == .still ? [url, standIn] : [url]
    }

    static func current(_ candidates: [String], failed: Set<String>) -> String? {
        candidates.first { !$0.isEmpty && !failed.contains($0) }
    }
}
