import SwiftUI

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
        case .variantDice16: "dice"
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
    /// included), measured in production: the box a symbol is fitted into
    /// where the web's size matters (the hero's circles, the IMDb star).
    /// Glyphs not measured yet fill 20 of the 24 units, Lucide's live area.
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

/// An icon in content: the symbol at the boards' size (or `textStyle`'s,
/// so it scales with Dynamic Type beside its text), regular, a weight up
/// with Bold Text, as the text beside it steps. `init(systemName:)` is for a
/// symbol the web has no drawing of (Home's chevron up).
struct GlyphIcon: View {
    private let symbol: String?
    private let glyph: Glyph?
    private let size: CGFloat
    /// Size the symbol as this text style, scaling with Dynamic Type; `nil`
    /// for the board's fixed size (circles, keys).
    private let textStyle: Font.TextStyle?
    /// The web glyph's drawn box the symbol is fitted into, if any.
    private var box: CGSize?

    @Environment(\.legibilityWeight) private var legibility

    init(glyph: Glyph, textStyle: Font.TextStyle? = nil) {
        self.symbol = glyph.symbol
        self.glyph = glyph
        self.size = glyph.pointSize
        self.textStyle = textStyle
    }

    init(systemName: String, size: CGFloat, textStyle: Font.TextStyle? = nil) {
        self.symbol = systemName
        self.glyph = nil
        self.size = size
        self.textStyle = textStyle
    }

    /// The symbol fitted into `box`: the drawn size of the web's glyph at
    /// its place's size (`Glyph.drawn(at:)`), so it looks as large as the
    /// web's whatever the symbol's own margins.
    init(glyph: Glyph, fitting box: CGSize) {
        self.symbol = glyph.symbol
        self.glyph = glyph
        self.size = max(box.width, box.height)
        self.textStyle = nil
        self.box = box
    }

    init(systemName: String, fitting box: CGSize) {
        self.symbol = systemName
        self.glyph = nil
        self.size = max(box.width, box.height)
        self.textStyle = nil
        self.box = box
    }

    var body: some View {
        let bold = legibility == .bold
        let weight: Font.Weight = bold ? .semibold : .regular
        if let symbol, let box {
            // A symbol draws larger than its point size, and each by a
            // different amount: fitted to the web glyph's drawn box instead.
            Image(systemName: symbol)
                .resizable()
                .fontWeight(weight)
                .scaledToFit()
                .frame(width: box.width, height: box.height)
        } else if let symbol {
            Image(systemName: symbol)
                .font(textStyle.map { Font.system($0, weight: weight) } ?? .system(size: size, weight: weight))
        } else if let glyph {
            Image(glyph.image(bold: bold))
        }
    }
}
