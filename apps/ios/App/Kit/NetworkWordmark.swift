import Artwork
import SwiftUI

/// A network's wordmark (the web's `NetworkWordmark`): white where its shape
/// reads as one or in its own colours where the place keeps them, else in its
/// own colours on a light chip as large. Its name stands in for a mark that
/// doesn't load, at its own width: never squeezed into a box drawn for a
/// wordmark.
struct NetworkWordmark: View {
    let url: String
    let name: String
    let silhouette: Bool
    /// In its own colours with no chip (Netflix red on its landing).
    var keepColours = false
    /// The mark's box, chip included.
    let box: CGSize
    /// The chip's padding.
    var inset = Spacing.s4
    var alignment: Alignment = .leading
    var font = KitFont.bodySm
    var weight: Font.Weight?

    var body: some View {
        if keepColours {
            mark(.white, size: box)
        } else if silhouette {
            mark(.white, size: box)
                .modifier(Silhouette())
        } else {
            mark(.rkText, size: CGSize(width: max(0, box.width - inset * 2), height: max(0, box.height - inset * 2)))
                .padding(inset)
                .background(.white.opacity(0.92), in: .rect(cornerRadius: 6))
        }
    }

    private func mark(_ ink: Color, size: CGSize) -> some View {
        LogoMark(url: url, slot: .logo, alignment: alignment, size: size) {
            Text(name)
                .kitFont(font, weight: weight)
                .foregroundStyle(ink)
        }
    }

    /// The box a mark of `ratio` fills at `height`, no wider than `widest`.
    static func box(ratio: Double, height: CGFloat, widest: CGFloat, inset: CGFloat) -> CGSize {
        CGSize(width: min((height - inset * 2) * ratio + inset * 2, widest), height: height)
    }
}

extension NetworkWordmark {
    /// A mark at its own `ratio`, `height` tall and no wider than `widest`.
    init(
        url: String,
        name: String,
        silhouette: Bool,
        keepColours: Bool = false,
        ratio: Double,
        height: CGFloat,
        widest: CGFloat,
        inset: CGFloat = Spacing.s4,
        alignment: Alignment = .leading,
        font: KitFont,
        weight: Font.Weight? = nil
    ) {
        let padding = silhouette || keepColours ? 0 : inset
        self.init(
            url: url,
            name: name,
            silhouette: silhouette,
            keepColours: keepColours,
            box: Self.box(ratio: ratio, height: height, widest: widest, inset: padding),
            inset: padding,
            alignment: alignment,
            font: font,
            weight: weight
        )
    }
}

/// A dark logo on the dark page drawn white (the web's `silhouette`).
private struct Silhouette: ViewModifier {
    func body(content: Content) -> some View {
        content
            .colorMultiply(.black)
            .colorInvert()
    }
}
