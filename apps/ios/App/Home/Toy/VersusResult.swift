import Core
import SwiftUI

/// Under the rows (the web's `VersusResult`): the hint, meta white/60, or
/// the picked series' Open and Watchlist in the same place, one fading into
/// the other so the swap moves nothing (its height is the buttons').
struct VersusResult: View {
    let hint: String
    let chosen: Home.Toy.Versus.Side?

    /// The primary capsule's height (`PrimaryCapsule`), held either way.
    @ScaledMetric(relativeTo: .subheadline) private var height: CGFloat = 44

    var body: some View {
        ZStack {
            Color.clear.frame(height: height)
            if let chosen {
                HStack(spacing: Spacing.s8) {
                    ToyOpenButton(id: chosen.id, title: chosen.title, source: "versus", words: chosen.open)
                    WatchlistCapsule(title: chosen.title)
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
        .frame(maxWidth: .infinity)
        .animation(.easeOut(duration: 0.2), value: chosen?.id)
    }
}
