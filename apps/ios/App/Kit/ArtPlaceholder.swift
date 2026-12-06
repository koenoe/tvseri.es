import SwiftUI

/// A series or episode without art, as the web's `ArtPlaceholder`
/// (`components/ui/tile/PosterArt.tsx`): a dark 165° gradient, a dashed
/// white/14 outline inset from the edge, and the title bottom-left in up to
/// three lines. Fills its frame; the caller clips it.
struct ArtPlaceholder: View {
    let title: String
    /// The frame's corner radius; the outline's follows it, inset.
    let radius: CGFloat

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            // CSS 165deg: towards the bottom, a little to the right.
            LinearGradient(
                stops: [
                    .init(color: Self.top, location: 0),
                    .init(color: Self.foot, location: 0.7),
                ],
                startPoint: UnitPoint(x: 0.37, y: 0.02),
                endPoint: UnitPoint(x: 0.63, y: 0.98)
            )
            RoundedRectangle(cornerRadius: max(2, radius - Spacing.s8))
                .strokeBorder(.white.opacity(0.14), style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
                .padding(Spacing.s8)
            if !title.isEmpty {
                Text(title)
                    .kitFont(.body, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(3)
                    .multilineTextAlignment(.leading)
                    .padding(Spacing.s20)
            }
        }
        .accessibilityHidden(true)
    }

    /// The web's #2b3335 and #1a1f20.
    private static let top = Color(.sRGB, red: 0x2B / 255, green: 0x33 / 255, blue: 0x35 / 255)
    private static let foot = Color(.sRGB, red: 0x1A / 255, green: 0x1F / 255, blue: 0x20 / 255)
}
