import SwiftUI
import UIKit

/// The icons as SF Symbols (owner, 6 Dec; DESIGN.md, Icons): each of the
/// web's icons names the symbol that says the same thing, so every place
/// that asks for a `Glyph` draws the symbol, at the text's weight. Only the
/// season facts' binge and skipped marks have no symbol and stay the web's.
extension Glyph {
    /// The SF Symbol for this icon, or `nil` where only the web's mark fits.
    var symbol: String? {
        switch self {
        case .binge13, .skipped13: nil
        case .calendar13, .calendar22: "calendar"
        case .clock13: "clock"
        case .eye13, .eye20, .eye24: "eye"
        case .season13: "square.stack.3d.up"
        case .star13: "star.fill"
        case .tag13: "tag"
        case .trending12, .trending13: "chart.line.uptrend.xyaxis"
        case .user13: "person"
        case .bookmark20, .bookmark24: "bookmark"
        case .bookmarkFilled24: "bookmark.fill"
        case .heart20, .heart24: "heart"
        case .heartFilled24: "heart.fill"
        case .history20: "clock.arrow.circlepath"
        case .compass22: "safari"
        case .home22: "house"
        case .library22: "books.vertical"
        case .more22: "ellipsis"
        case .search22: "magnifyingglass"
        case .settings22: "gearshape"
        case .share22: "square.and.arrow.up"
        case .userRound22: "person.crop.circle"
        case .variantBurst13: "sparkles"
        case .plus16: "plus"
        case .variantDice16: "die.face.5"
        case .external13: "arrow.up.right"
        case .chevronDown15, .chevronDown16: "chevron.down"
        case .swap16: "arrow.left.arrow.right"
        case .shuffle16: "shuffle"
        case .link16: "link"
        case .chevronRight16: "chevron.right"
        case .chevronLeft16: "chevron.left"
        case .arrowRight16: "arrow.right"
        case .tv16: "tv"
        case .pin16: "mappin"
        case .info14: "info.circle"
        case .variantFilmStrip14: "film"
        case .variantHourglass14: "hourglass"
        case .refresh18: "arrow.clockwise"
        }
    }

    /// The boards' size for this icon, in points.
    var pointSize: CGFloat {
        switch self {
        case .trending12: 12
        case .binge13, .calendar13, .clock13, .eye13, .external13, .season13, .skipped13, .star13, .tag13, .trending13, .user13, .variantBurst13: 13
        case .info14, .variantFilmStrip14, .variantHourglass14: 14
        case .chevronDown15: 15
        case .plus16, .variantDice16, .swap16, .shuffle16, .link16, .chevronRight16, .chevronLeft16, .chevronDown16, .arrowRight16, .tv16, .pin16: 16
        case .refresh18: 18
        case .bookmark20, .eye20, .heart20, .history20: 20
        case .calendar22, .compass22, .home22, .library22, .more22, .search22, .settings22, .share22, .userRound22: 22
        case .bookmark24, .bookmarkFilled24, .eye24, .heart24, .heartFilled24: 24
        }
    }

    /// What the web's glyph draws at `size` (its 24-unit path, stroke
    /// included), measured in production: the box every SF Symbol is fitted
    /// into so symbols never over-draw past their web Lucide counterparts.
    /// Glyphs not measured explicitly fill 20 of the 24 units, Lucide's live area.
    func drawn(at size: CGFloat) -> CGSize {
        let units: CGSize = switch self {
        case .eye13, .eye20, .eye24: CGSize(width: 21.6, height: 15.1)
        case .heart20, .heart24, .heartFilled24: CGSize(width: 21.75, height: 19.75)
        case .bookmark20, .bookmark24, .bookmarkFilled24: CGSize(width: 15.75, height: 19.75)
        case .star13: CGSize(width: 20, height: 19)
        default: CGSize(width: 20, height: 20)
        }
        return CGSize(width: units.width * size / 24, height: units.height * size / 24)
    }

    /// A plain image for system chrome (tabs, toolbars, menus), which sizes
    /// and weights symbols itself.
    func systemImage(bold: Bool) -> Image {
        symbol.map { Image(systemName: $0) } ?? Image(image(bold: bold))
    }
}

/// An icon in content: every SF Symbol is fitted to the web glyph's exact
/// drawn box (Lucide's live area) rather than raw `.font(.system(size:))`,
/// which over-draws SF Symbols by ~25–35% and ignored `glyph.pointSize`
/// whenever `textStyle` was passed. When `textStyle` is given, the fitted box
/// scales proportionally with Dynamic Type alongside its text.
struct GlyphIcon: View {
    private let symbol: String?
    private let glyph: Glyph?
    private let size: CGFloat
    /// Scale the fitted box with this text style for Dynamic Type; `nil` for
    /// fixed chrome sizes (circles, Remote keys).
    private let textStyle: Font.TextStyle?
    /// Explicit fitted box, when a caller overrides `glyph.drawn(at: size)`.
    private let box: CGSize?
    /// Optional explicit symbol weight; stepped up with Bold Text.
    private let baseWeight: Font.Weight

    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.dynamicTypeSize) private var typeSize

    init(glyph: Glyph, size: CGFloat? = nil, textStyle: Font.TextStyle? = nil, weight: Font.Weight = .regular) {
        self.symbol = glyph.symbol
        self.glyph = glyph
        self.size = size ?? glyph.pointSize
        self.textStyle = textStyle
        self.box = nil
        self.baseWeight = weight
    }

    init(systemName: String, size: CGFloat, textStyle: Font.TextStyle? = nil, weight: Font.Weight = .regular) {
        self.symbol = systemName
        self.glyph = nil
        self.size = size
        self.textStyle = textStyle
        self.box = nil
        self.baseWeight = weight
    }

    /// The symbol fitted into `box`: the drawn size of the web's glyph at
    /// its place's size (`Glyph.drawn(at:)`).
    init(glyph: Glyph, fitting box: CGSize, weight: Font.Weight = .regular) {
        self.symbol = glyph.symbol
        self.glyph = glyph
        self.size = max(box.width, box.height)
        self.textStyle = nil
        self.box = box
        self.baseWeight = weight
    }

    init(systemName: String, fitting box: CGSize, textStyle: Font.TextStyle? = nil, weight: Font.Weight = .regular) {
        self.symbol = systemName
        self.glyph = nil
        self.size = max(box.width, box.height)
        self.textStyle = textStyle
        self.box = box
        self.baseWeight = weight
    }

    var body: some View {
        let bold = legibility == .bold
        let weight = bold ? baseWeight.legible : baseWeight
        if let symbol {
            let fitted = fittedBox
            Image(systemName: symbol)
                .resizable()
                .fontWeight(weight)
                .scaledToFit()
                .frame(width: fitted.width, height: fitted.height)
        } else if let glyph {
            Image(glyph.image(bold: bold))
        }
    }

    private var fittedBox: CGSize {
        let base = box ?? glyph?.drawn(at: size) ?? CGSize(width: size * 20 / 24, height: size * 20 / 24)
        guard let textStyle else { return base }
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        let metrics = UIFontMetrics(forTextStyle: textStyle.uiKit)
        return CGSize(
            width: metrics.scaledValue(for: base.width, compatibleWith: traits),
            height: metrics.scaledValue(for: base.height, compatibleWith: traits)
        )
    }
}
