import SwiftUI

/// The hero's art: full width, under the side bar and the status bar,
/// dissolving into the series' ink at its foot. Open wide a left tint sits
/// behind the hero's words only, so faces on the left of the art stay clear.
struct HeroArt: View {
    let backdrop: String
    let ink: Color
    let height: CGFloat

    @Environment(\.pose) private var pose
    @Environment(\.foldX) private var foldX

    var body: some View {
        Picture(backdrop, .backdrop)
            .frame(height: height)
            .frame(maxWidth: .infinity)
            .overlay(alignment: .leading) {
                if pose == .wide {
                    LinearGradient(colors: [ink.opacity(0.78), ink.opacity(0)], startPoint: .leading, endPoint: .trailing)
                        .frame(width: foldX + Spacing.foldGap)
                        // Fades in from above the block rather than running
                        // the full height (Show-open-wide, "Left tint").
                        .mask(LinearGradient(stops: [.init(color: .clear, location: 0.35), .init(color: .black, location: 0.7)], startPoint: .top, endPoint: .bottom))
                }
            }
            .overlay {
                LinearGradient(
                    stops: [
                        .init(color: ink.opacity(0), location: 0.4),
                        .init(color: ink.opacity(0.7), location: 0.78),
                        .init(color: ink, location: 1),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            }
            // Under the vertical bar, the art runs on rather than stopping
            // at the safe area (TOKENS.md, safe areas).
            .backgroundExtensionEffect()
            .accessibilityHidden(true)
    }
}
