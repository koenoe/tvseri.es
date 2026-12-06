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
        case .season13: "square.stack"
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
        case .chevronDown15: "chevron.down"
        }
    }

    /// The boards' size for this icon, in points.
    var pointSize: CGFloat {
        switch self {
        case .trending12: 12
        case .binge13, .calendar13, .clock13, .eye13, .external13, .season13, .skipped13, .star13, .tag13, .trending13, .user13, .variantBurst13: 13
        case .chevronDown15: 15
        case .plus16, .variantDice16: 16
        case .bookmark20, .eye20, .heart20, .history20: 20
        case .calendar22, .compass22, .home22, .library22, .more22, .search22, .settings22, .share22, .userRound22: 22
        case .bookmark24, .bookmarkFilled24, .eye24, .heart24, .heartFilled24: 24
        }
    }

    /// A plain image for system chrome (tabs, toolbars, menus), which sizes
    /// and weights symbols itself.
    func systemImage(bold: Bool) -> Image {
        symbol.map { Image(systemName: $0) } ?? Image(image(bold: bold))
    }
}

/// An icon in content: the symbol at the boards' size (or `textStyle`'s,
/// so it scales with Dynamic Type beside its text), regular, a weight up
/// with Bold Text, as the text beside it steps.
struct GlyphIcon: View {
    let glyph: Glyph
    /// Size the symbol as this text style, scaling with Dynamic Type; `nil`
    /// for the board's fixed size (circles, keys).
    var textStyle: Font.TextStyle?

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        let bold = legibility == .bold
        let weight: Font.Weight = bold ? .semibold : .regular
        if let symbol = glyph.symbol {
            Image(systemName: symbol)
                .font(textStyle.map { Font.system($0, weight: weight) } ?? .system(size: glyph.pointSize, weight: weight))
        } else {
            Image(glyph.image(bold: bold))
        }
    }
}
