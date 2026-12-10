import Artwork
import SwiftUI

/// A series' title art in its held box, bottom-left, as the web's `TitleArt`
/// (`components/ui/title/TitleArt.tsx`, `titleArtSpec.ts`): the TMDB logo,
/// or the title written in the variant's type when there's no logo or it
/// fails to load, in the same box, so nothing moves either way. The place
/// gives the box (the boards size it per pose) and adds its own traits
/// (a hero's heading).
struct TitleArt: View {
    enum Variant {
        /// A row tile: `title3`, two lines, the soft shadow.
        case tile
        /// A card: `title2`, two lines, the soft shadow.
        case card
        /// A landing's Spotlight: `title1`, two lines, the soft shadow.
        case feature
        /// A hero (the series page, the Spotlight): `display`, no shadow.
        case hero

        var token: KitFont {
            switch self {
            case .tile: .title3
            case .card: .title2
            case .feature: .title1
            case .hero: .display
            }
        }
    }

    let logo: String
    let title: String
    let variant: Variant
    let box: CGSize
    /// The written title's lines; the web clamps tiles and cards at two. A
    /// hero passes its own (one closed, two open wide).
    var lines: Int?
    /// The logo's decoded size in pixels, so a place can follow its ratio.
    var onLoad: ((CGSize) -> Void)?
    /// The written title centred in its box (the web's phone Spotlight,
    /// `justify-center`); bottom-left otherwise.
    var centred = false

    /// The logo that failed, so a new one gets its own try.
    @State private var failedLogo: String?
    @Environment(\.redactionReasons) private var redaction

    init(logo: String, title: String, variant: Variant, box: CGSize, lines: Int? = nil, centred: Bool = false, onLoad: ((CGSize) -> Void)? = nil) {
        self.centred = centred
        self.logo = logo
        self.title = title
        self.variant = variant
        self.box = box
        self.lines = lines ?? (variant == .hero ? nil : 2)
        self.onLoad = onLoad
    }

    var body: some View {
        if logo.isEmpty, variant == .hero, redaction.isEmpty {
            // When TMDB has no logo at all (and not a redacted placeholder),
            // let the display title span the column (web `TitleArt.tsx` /
            // `SlideBody.tsx`) instead of squeezing it into a logo box.
            Text(title)
                .kitFont(variant.token)
                .foregroundStyle(.white)
                .lineLimit(lines)
                .multilineTextAlignment(centred ? .center : .leading)
                .minimumScaleFactor(0.4)
                .frame(maxWidth: .infinity, alignment: centred ? .bottom : .bottomLeading)
                .accessibilityElement()
                .accessibilityLabel(title)
        } else {
            Group {
                if logo.isEmpty || failedLogo == logo {
                    Text(title)
                        .kitFont(variant.token)
                        .foregroundStyle(.white)
                        .lineLimit(lines)
                        .multilineTextAlignment(centred ? .center : .leading)
                        // The display face shrinks into its box before it cuts.
                        .minimumScaleFactor(variant == .hero ? 0.4 : 1)
                } else {
                    Picture(logo, .logo, onLoad: onLoad) { failedLogo = logo }
                }
            }
            .frame(width: box.width, height: box.height, alignment: centred ? .bottom : .bottomLeading)
            .modifier(LogoShadow(variant: variant))
            .accessibilityElement()
            .accessibilityLabel(title)
        }
    }
}

/// The web's drop-shadow(0 2px 12px black/45) under tile and card logos. A
/// hero has none, and gets no shadow modifier at all: even a clear shadow
/// renders the logo offscreen. The variant never changes for a view, so the
/// branch never swaps its identity.
private struct LogoShadow: ViewModifier {
    let variant: TitleArt.Variant

    func body(content: Content) -> some View {
        if variant == .hero {
            content
        } else {
            content.shadow(color: .black.opacity(0.45), radius: 6, y: 2)
        }
    }
}
