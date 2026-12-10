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
        /// A feature (a landing's Spotlight, Home's Countdown and What's on):
        /// the display face at `title1`'s size, as the web's `font-display
        /// text-title-1`, two lines, the soft shadow.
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
    /// The written title's line height where the place sets its own (Home's
    /// Spotlight open wide: `md:leading-[70px]`).
    var lineHeight: CGFloat?

    /// The logo that failed, so a new one gets its own try.
    @State private var failedLogo: String?
    @Environment(\.redactionReasons) private var redaction

    init(logo: String, title: String, variant: Variant, box: CGSize, lines: Int? = nil, centred: Bool = false, lineHeight: CGFloat? = nil, onLoad: ((CGSize) -> Void)? = nil) {
        self.centred = centred
        self.lineHeight = lineHeight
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
            WrittenTitle(title: title, variant: variant, lines: lines, centred: centred, shrinks: true, lineHeight: lineHeight)
                .frame(maxWidth: .infinity, alignment: centred ? .bottom : .bottomLeading)
                .accessibilityElement()
                .accessibilityLabel(title)
        } else {
            Group {
                if logo.isEmpty || failedLogo == logo {
                    // The display face shrinks into its box before it cuts.
                    WrittenTitle(title: title, variant: variant, lines: lines, centred: centred, shrinks: variant == .hero, lineHeight: lineHeight)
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

/// The title written in its token, at most `lines` lines. A shrinking one
/// (a hero's display face) steps down to fit before it cuts, each step set
/// through `kitFont(size:)` so its tracking stays in em, as the web's
/// `-0.03em` does at any size: `minimumScaleFactor` shrinks the glyphs but
/// keeps the tracking in points, and at 40 % display's −1.2 pt ate the word
/// spaces ("IransFrauen–Dieandere…", owner, 10 Dec).
private struct WrittenTitle: View {
    let title: String
    let variant: TitleArt.Variant
    let lines: Int?
    let centred: Bool
    let shrinks: Bool
    let lineHeight: CGFloat?

    private var token: KitFont { variant.token }

    @Environment(\.kitWide) private var wide
    @Environment(\.dynamicTypeSize) private var typeSize

    /// Down to 40 % of the token, the old floor.
    private static let steps: [CGFloat] = [1, 0.85, 0.72, 0.6, 0.5, 0.4]

    var body: some View {
        if shrinks, let lines {
            let spec = shrinkSpec
            // The tallest the title may be: its lines at the token's line
            // height, scaled as kitFont scales it.
            let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
            let bound = UIFontMetrics(forTextStyle: spec.textStyle.uiKit)
                .scaledValue(for: spec.lineHeight, compatibleWith: traits) * CGFloat(lines) + 1
            ViewThatFits(in: .vertical) {
                ForEach(Self.steps.dropLast(), id: \.self) { step in
                    text(spec: spec, step: step)
                        .fixedSize(horizontal: false, vertical: true)
                }
                text(spec: spec, step: Self.steps.last ?? 0.4)
                    .lineLimit(lines)
            }
            .frame(maxHeight: bound, alignment: .bottom)
        } else if variant == .feature {
            // `font-display text-title-1`: Jakarta at title1's size and line, no tracking.
            let spec = KitFont.title1.spec(wide: wide)
            Text(title)
                .kitFont(.display, size: spec.size, lineHeight: spec.lineHeight, tracking: 0)
                .foregroundStyle(.white)
                .lineLimit(lines)
                .multilineTextAlignment(centred ? .center : .leading)
        } else {
            Text(title)
                .kitFont(token)
                .foregroundStyle(.white)
                .lineLimit(lines)
                .multilineTextAlignment(centred ? .center : .leading)
        }
    }

    /// The token's spec, with the place's own line height.
    private var shrinkSpec: KitFont.Spec {
        let spec = token.spec(wide: wide)
        guard let lineHeight else { return spec }
        return KitFont.Spec(face: spec.face, size: spec.size, lineHeight: lineHeight, weight: spec.weight, textStyle: spec.textStyle, tracking: spec.tracking)
    }

    private func text(spec: KitFont.Spec, step: CGFloat) -> some View {
        Text(title)
            .kitFont(token, size: spec.size * step, lineHeight: spec.lineHeight * step)
            .foregroundStyle(.white)
            .multilineTextAlignment(centred ? .center : .leading)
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
