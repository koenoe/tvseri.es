import SwiftUI

/// The card's ground: the series' colour under `SeriesHero`'s `HeroShade`
/// backdrop dissolve, filling the card's surface.
struct WelcomeCardBackdrop: View {
    let colorHex: String
    let backdrop: String
    let isRegular: Bool

    var body: some View {
        GeometryReader { proxy in
            ZStack(alignment: .top) {
                Color(ink: colorHex)
                HeroShade(
                    kind: .show,
                    backdrop: backdrop,
                    color: colorHex,
                    includeReachInFrame: true,
                    height: heroHeight(for: proxy.size.height)
                )
                .environment(\.windowSize, proxy.size)
            }
            .frame(width: proxy.size.width, height: proxy.size.height, alignment: .top)
        }
        .ignoresSafeArea()
    }

    /// Full-bleed on regular-width surfaces (the Duo open, tall and wide);
    /// fitted on compact ones (iPhone, the Duo closed) so the art reaches
    /// cleanly into the title.
    private func heroHeight(for height: CGFloat) -> CGFloat {
        isRegular ? max(height, 520) : min(height * 0.58, 360)
    }
}
