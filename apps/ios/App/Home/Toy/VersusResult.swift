import Core
import SwiftUI

/// Under the rows (the web's `VersusResult` + `VERSUS_RESULT`): top `1 pt`
/// `white/8` border, `12 pt` top padding, and a `44 pt` slot (`56 pt` total)
/// where the hint (`meta` white/60) swaps smoothly to Open + Watchlist without
/// shifting the card.
struct VersusResult: View {
    let hint: String
    let chosen: Home.Toy.Versus.Side?

    /// The sm capsule's height (`CapsuleSize.sm`), held either way.
    @ScaledMetric(relativeTo: .subheadline) private var height: CGFloat = CapsuleSize.sm.height

    var body: some View {
        ZStack {
            Color.clear.frame(height: height)
            if let chosen {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 14) {
                        ToyOpenButton(id: chosen.id, title: chosen.title, source: "versus", words: chosen.open)
                            .fixedSize()
                        WatchlistCapsule(seriesID: chosen.id, title: chosen.title)
                            .fixedSize()
                    }
                    VStack(spacing: Spacing.s8) {
                        ToyOpenButton(id: chosen.id, title: chosen.title, source: "versus", words: chosen.open)
                        WatchlistCapsule(seriesID: chosen.id, title: chosen.title)
                    }
                }
                .transition(.opacity)
            } else {
                Text(verbatim: hint)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .multilineTextAlignment(.center)
                    .transition(.opacity)
            }
        }
        .padding(.top, Spacing.s12)
        .frame(maxWidth: .infinity)
        .overlay(alignment: .top) {
            Rectangle().fill(.white.opacity(0.08)).frame(height: 1)
        }
        .animation(.easeOut(duration: 0.2), value: chosen?.id)
    }
}
