import SwiftUI

extension Glyph {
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
    private enum Mark {
        case symbol(String, box: CGSize)
        case drawing(Glyph, side: CGFloat)
    }

    private let mark: Mark
    /// Scale the fitted box with this text style for Dynamic Type; `nil` for
    /// fixed chrome sizes (circles, Remote keys).
    private let textStyle: Font.TextStyle?
    /// Optional explicit symbol weight; stepped up with Bold Text.
    private let baseWeight: Font.Weight

    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.dynamicTypeSize) private var typeSize

    /// `box` replaces what the web's glyph draws at `size`
    /// (`Glyph.drawn(at:)`), for a place that fits it itself.
    init(glyph: Glyph, size: CGFloat? = nil, fitting box: CGSize? = nil, textStyle: Font.TextStyle? = nil, weight: Font.Weight = .regular) {
        let size = size ?? glyph.pointSize
        mark = if let symbol = glyph.symbol {
            .symbol(symbol, box: box ?? glyph.drawn(at: size))
        } else {
            .drawing(glyph, side: box.map { max($0.width, $0.height) } ?? size)
        }
        self.textStyle = textStyle
        baseWeight = weight
    }

    init(systemName: String, size: CGFloat, textStyle: Font.TextStyle? = nil, weight: Font.Weight = .regular) {
        self.init(systemName: systemName, fitting: CGSize(width: size * 20 / 24, height: size * 20 / 24), textStyle: textStyle, weight: weight)
    }

    init(systemName: String, fitting box: CGSize, textStyle: Font.TextStyle? = nil, weight: Font.Weight = .regular) {
        mark = .symbol(systemName, box: box)
        self.textStyle = textStyle
        baseWeight = weight
    }

    var body: some View {
        let bold = legibility == .bold
        switch mark {
        case let .symbol(name, box):
            Image(systemName: name)
                .resizable()
                .fontWeight(bold ? baseWeight.legible : baseWeight)
                .scaledToFit()
                .frame(width: scaled(box.width), height: scaled(box.height))
        case let .drawing(glyph, side):
            Image(glyph.image(bold: bold))
                .resizable()
                .scaledToFit()
                .frame(width: scaled(side), height: scaled(side))
        }
    }

    private func scaled(_ value: CGFloat) -> CGFloat {
        textStyle?.scaled(value, at: typeSize) ?? value
    }
}
