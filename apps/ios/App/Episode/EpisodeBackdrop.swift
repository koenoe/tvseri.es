import SwiftUI

/// The episode sheet's ground (board "Show · Watch history and episode",
/// Different from the web: Episode background): the series' colour mixed
/// solid, the still filling the whole sheet, then the web's two dims in its
/// dim colour (the page colour 60% + black, `EpisodeView.tsx` DIM): one
/// rising from the foot, clear by 45%, and the web's desktop dim moved to
/// the Duo. Open wide it runs across the columns, its clear spot beside the
/// fold; closed and held tall it runs foot to top, clear above the words.
/// Without a still the ground and dims show alone.
struct EpisodeBackdrop: View {
    let still: String
    let ink: Color

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        // CSS color-mix in srgb: a straight mix of the device values.
        let dim = ink.mix(with: .black, by: 0.4, in: .device)
        ZStack {
            ground(wide: wide)
            ZStack {
                if !still.isEmpty {
                    Picture(still, .hero)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .clipped()
                        .id(still)
                        .transition(.opacity)
                }
            }
            .animation(.easeOut(duration: 0.28), value: still)
            LinearGradient(
                stops: [.init(color: dim.opacity(0.9), location: 0), .init(color: dim.opacity(0), location: 0.45)],
                startPoint: .bottom,
                endPoint: .top
            )
            LinearGradient(
                stops: Self.stops(wide ? Self.acrossColumns : Self.footToTop, dim: dim),
                startPoint: wide ? .leading : .bottom,
                endPoint: wide ? .trailing : .top
            )
        }
        .ignoresSafeArea()
        .accessibilityHidden(true)
    }

    /// The board's grounds: open wide the page colour 95% + white, closed
    /// and tall 70% + black (the web's phone sheet).
    private func ground(wide: Bool) -> Color {
        wide ? ink.mix(with: .white, by: 0.05, in: .device) : ink.mix(with: .black, by: 0.3, in: .device)
    }

    /// The web's 96 / 82 / 25 / 70 / 92 % dim, placed on the Duo's columns:
    /// open wide at 0 / 27 / 45 / 55 / 100 %, closed foot to top at
    /// 0 / 54 / 75 / 90 / 100 %.
    private static let acrossColumns: [(alpha: Double, location: Double)] = [(0.96, 0), (0.82, 0.27), (0.25, 0.45), (0.70, 0.55), (0.92, 1)]
    private static let footToTop: [(alpha: Double, location: Double)] = [(0.96, 0), (0.82, 0.54), (0.25, 0.75), (0.70, 0.90), (0.92, 1)]

    private static func stops(_ steps: [(alpha: Double, location: Double)], dim: Color) -> [Gradient.Stop] {
        steps.map { Gradient.Stop(color: dim.opacity($0.alpha), location: $0.location) }
    }
}
