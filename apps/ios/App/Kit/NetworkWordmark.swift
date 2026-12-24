import Artwork
import SwiftUI

/// A network's wordmark (the web's `NetworkWordmark`): white where its shape
/// reads as one, else in its own colours on a light chip as large. Its name
/// stands in for a mark that doesn't load.
struct NetworkWordmark: View {
    let url: String
    let name: String
    let silhouette: Bool
    /// The mark's box, chip included.
    let box: CGSize
    /// The chip's padding.
    var inset = Spacing.s4
    var alignment: Alignment = .leading
    var font = KitFont.bodySm

    var body: some View {
        if silhouette {
            mark(.white)
                .frame(width: box.width, height: box.height, alignment: alignment)
                .modifier(Silhouette(on: true))
        } else {
            mark(.rkText)
                .frame(maxWidth: box.width - inset * 2, maxHeight: box.height - inset * 2, alignment: alignment)
                .padding(inset)
                .background(.white.opacity(0.92), in: .rect(cornerRadius: 6))
        }
    }

    private func mark(_ ink: Color) -> some View {
        LogoMark(url: url, slot: .logo, alignment: alignment) {
            Text(name)
                .kitFont(font)
                .foregroundStyle(ink)
        }
    }

    /// The box a mark of `ratio` fills at `height`, no wider than `widest`.
    static func box(ratio: Double, height: CGFloat, widest: CGFloat, inset: CGFloat) -> CGSize {
        CGSize(width: min((height - inset * 2) * ratio + inset * 2, widest), height: height)
    }
}
