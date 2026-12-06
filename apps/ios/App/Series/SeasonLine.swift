import Core
import SwiftUI

/// The season line: one 4 pt segment per episode, as wide as its runtime
/// (the web's `linePlan`), 2 pt apart, centred in the board's 36 pt row
/// (k-sl), the room the web's touch targets take. Watched white, watched without a day white/45, skipped
/// white/5, next cyan/55, not aired a pink outline, the rest the track.
struct SeasonLine: View {
    let line: [Season.LineEpisode]

    var body: some View {
        WeightedRow(weights: line.map(\.weight), spacing: Spacing.s2) {
            ForEach(line, id: \.episodeNumber) { episode in
                segment(episode.mark)
                    .frame(height: 4)
            }
        }
        .frame(height: 36)
        .accessibilityHidden(true)
    }

    @ViewBuilder private func segment(_ mark: EpisodeMark) -> some View {
        let shape = RoundedRectangle(cornerRadius: 2)
        switch mark {
        case .watched: shape.fill(.white)
        case .undated: shape.fill(.white.opacity(0.45))
        case .skipped: shape.fill(.white.opacity(0.05))
        case .next: shape.fill(Color.cyan.opacity(0.55))
        case .unaired: shape.strokeBorder(Color.pink.opacity(0.45), lineWidth: 1)
        case .open, .unknown: shape.fill(.white.opacity(0.12))
        }
    }
}

/// Children side by side, each as wide as its share of the weights.
private struct WeightedRow: Layout {
    let weights: [Double]
    let spacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        CGSize(width: proposal.width ?? 0, height: proposal.height ?? 36)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let total = weights.prefix(subviews.count).reduce(0, +)
        let free = bounds.width - spacing * CGFloat(max(0, subviews.count - 1))
        guard total > 0, free > 0 else { return }
        var x = bounds.minX
        for (index, subview) in subviews.enumerated() {
            let width = free * CGFloat(weights[index] / total)
            subview.place(at: CGPoint(x: x, y: bounds.midY), anchor: .leading, proposal: ProposedViewSize(width: width, height: 4))
            x += width + spacing
        }
    }
}
