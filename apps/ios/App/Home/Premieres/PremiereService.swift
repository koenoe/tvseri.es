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
        let height: CGFloat = isOpen ? 22 : 19
        // What the web's 84 and 104 leave beside the icon.
        let widest: CGFloat = isOpen ? 80 : 63
        IconLine(.network13, size: 15, gap: isOpen ? 9 : 7) {
            Group {
                if let mark = network.wordmark {
                    let inset: CGFloat = mark.silhouette ? 0 : Spacing.s2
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
                    // Two down: a wordmark stands on the words' baseline.
                    .offset(y: 2)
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
}
