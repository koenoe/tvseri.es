import Core
import SwiftUI

/// A paused row's poster (`PausedRow.tsx`): 40 × 60, desaturated and dimmed
/// black/8, on the lane's drop shadow. Its ghost is the plain ghost poster:
/// the dim would darken it past the other ghost blocks.
struct PausedPoster: View {
    let item: ProfileOverview.PausedItem

    @Environment(\.redactionReasons) private var redactionReasons

    var body: some View {
        Picture(item.poster, .poster, radius: 6, title: item.title)
            .frame(width: 40, height: 60)
            .saturation(0.4)
            .overlay {
                RoundedRectangle(cornerRadius: 6)
                    .fill(.black.opacity(redactionReasons.contains(.placeholder) ? 0 : 0.08))
                    .allowsHitTesting(false)
            }
            .posterDropShadow(cornerRadius: 6, opacity: 0.6, radius: 8, y: 4)
    }
}
