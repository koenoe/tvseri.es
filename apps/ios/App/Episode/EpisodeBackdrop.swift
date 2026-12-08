import SwiftUI

/// The episode sheet's ground (`EpisodeView.tsx`):
/// - **Open wide:** the series' colour mixed solid (95% + white), the still
///   filling the whole landscape sheet, then the web's two dims in its dim
///   colour (page colour 60% + black): one rising from the foot (clear by 45%)
///   and the horizontal column dim (96 / 82 / 25 / 70 / 92%).
/// - **Closed & held tall:** the web's portrait/phone face (`h-[300px]` top
///   still band so a 16:9 still isn't zoomed 4× to fill a tall portrait sheet),
///   a light top scrim behind the glass toolbar buttons, and the web's 180 pt
///   `PHONE_FADE` melting into the solid dark ground (70% page colour + black).
/// Without a still the ground shows alone.
struct EpisodeBackdrop: View {
    let still: String
    let ink: Color

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        let sheetGround = ground(wide: wide)
        // CSS color-mix in srgb: a straight mix of the device values.
        let dim = ink.mix(with: .black, by: 0.4, in: .device)

        ZStack(alignment: .top) {
            sheetGround
            if wide {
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
                    stops: Self.stops(Self.acrossColumns, dim: dim),
                    startPoint: .leading,
                    endPoint: .trailing
                )
            } else {
                // Portrait / closed: web's 300 pt top still band + 180 pt bottom
                // fade into the solid sheet ground (`EpisodeView.tsx` STILL_LAYER / PHONE_FADE).
                ZStack(alignment: .bottom) {
                    ZStack {
                        if !still.isEmpty {
                            Picture(still, .hero)
                                .frame(maxWidth: .infinity)
                                .frame(height: 300)
                                .clipped()
                                .id(still)
                                .transition(.opacity)
                        }
                    }
                    .animation(.easeOut(duration: 0.28), value: still)

                    // Gentle top scrim so the glass Close / ‹ › buttons stay crisp
                    // over bright stills.
                    VStack(spacing: 0) {
                        LinearGradient(
                            stops: [
                                .init(color: dim.opacity(0.45), location: 0),
                                .init(color: dim.opacity(0), location: 1),
                            ],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                        .frame(height: 84)
                        Spacer(minLength: 0)
                    }

                    // Web `PHONE_FADE`: 180 pt fade at the foot of the 300 pt band.
                    LinearGradient(
                        stops: [
                            .init(color: sheetGround, location: 0),
                            .init(color: sheetGround.opacity(0), location: 1),
                        ],
                        startPoint: .bottom,
                        endPoint: .top
                    )
                    .frame(height: 180)
                }
                .frame(maxWidth: .infinity)
                .frame(height: 300)
                .clipped()
            }
        }
        .ignoresSafeArea()
        .accessibilityHidden(true)
    }

    /// The board's grounds: open wide the page colour 95% + white, closed
    /// and tall 70% + black (the web's phone sheet).
    private func ground(wide: Bool) -> Color {
        wide ? ink.mix(with: .white, by: 0.05, in: .device) : ink.mix(with: .black, by: 0.3, in: .device)
    }

    /// The web's 96 / 82 / 25 / 70 / 92 % dim across the wide columns.
    private static let acrossColumns: [(alpha: Double, location: Double)] = [(0.96, 0), (0.82, 0.27), (0.25, 0.45), (0.70, 0.55), (0.92, 1)]

    private static func stops(_ steps: [(alpha: Double, location: Double)], dim: Color) -> [Gradient.Stop] {
        steps.map { Gradient.Stop(color: dim.opacity($0.alpha), location: $0.location) }
    }
}
