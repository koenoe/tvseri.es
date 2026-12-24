import Core
import SwiftUI

/// The lead's service on the words' line (the web's `LeadService`): its
/// wordmark, white, or its name without one.
struct PremiereService: View {
    let network: Home.Tile.Network
    let isOpen: Bool

    @Environment(\.kitWide) private var isWide
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        // What the web's 84 and 104 leave beside the icon.
        let widest: CGFloat = isOpen ? 80 : 63
        IconLine(.network13, size: 15, gap: isOpen ? 9 : 7) {
            Group {
                if let mark = network.wordmark {
                    let inset: CGFloat = mark.silhouette ? 0 : Spacing.s2
                    let height = Self.height(ratio: mark.ratio, isOpen: isOpen) + inset * 2
                    let box = NetworkWordmark.box(ratio: mark.ratio, height: height, widest: widest, inset: inset)
                    NetworkWordmark(
                        url: mark.src,
                        name: network.name,
                        silhouette: mark.silhouette,
                        box: box,
                        inset: inset,
                        alignment: .center,
                        font: .meta
                    )
                    .frame(width: box.width, height: box.height)
                } else {
                    Text(verbatim: network.name)
                        .kitFont(.meta)
                        // As wide as it is, up to `widest`: the icon stays beside it.
                        .frame(maxWidth: widest, alignment: .leading)
                        .fixedSize(horizontal: true, vertical: false)
                }
            }
            .lineLimit(1)
            // The line's own height, so a taller wordmark doesn't move it.
            .frame(height: KitFont.meta.lineBox(wide: isWide, typeSize: typeSize))
        }
        .foregroundStyle(.white)
        .opacity(0.8)
        .offset(y: -1)
    }

    /// Every wordmark covers the same area, as the web's: at one height a
    /// short, heavy one (HBO) outweighed the words beside it. A square one
    /// stops at 17 (20 open wide).
    static func height(ratio: Double, isOpen: Bool) -> CGFloat {
        (isOpen ? 24 : 21) / max(ratio, 1.5).squareRoot()
    }
}
