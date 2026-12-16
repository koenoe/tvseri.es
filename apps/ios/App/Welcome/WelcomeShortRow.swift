import SwiftUI

/// The welcome's poster grid, narrowed to the `tracks` its tiles take, each
/// one column of the full row wide, and centred in the full width: a whole
/// set shorter than the row sits under the centred head (the web's
/// `welcomePosterGrid`). With every column taken it is the full width, so a
/// full grid draws as it always did.
struct WelcomeShortRow: Layout {
    let columns: Int
    let tracks: Int
    let spacing: CGFloat

    /// The width `tracks` columns of the full row take, with the gaps
    /// between them.
    func width(in full: CGFloat) -> CGFloat {
        guard columns > 0, tracks < columns else { return full }
        let column = (full - spacing * CGFloat(columns - 1)) / CGFloat(columns)
        return column * CGFloat(tracks) + spacing * CGFloat(max(tracks - 1, 0))
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard let grid = subviews.first else { return .zero }
        guard let full = proposal.width else { return grid.sizeThatFits(proposal) }
        let size = grid.sizeThatFits(ProposedViewSize(width: width(in: full), height: proposal.height))
        return CGSize(width: full, height: size.height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard let grid = subviews.first else { return }
        grid.place(
            at: CGPoint(x: bounds.midX, y: bounds.minY),
            anchor: .top,
            proposal: ProposedViewSize(width: width(in: bounds.width), height: bounds.height)
        )
    }
}
