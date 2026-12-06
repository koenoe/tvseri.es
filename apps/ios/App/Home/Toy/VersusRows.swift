import Core
import SwiftUI

/// The pair's comparison (the board's rows, the web's `VersusRows`): the two
/// values either side of the label (caption white/60, 96 wide), each row 44
/// tall over a 1 pt white/8 line; the higher value semibold white, the other
/// white/60, both white/60 without a winner.
struct VersusRows: View {
    let pair: Home.Toy.Versus.Pair
    let rowHeight: CGFloat

    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(pair.rows.enumerated()), id: \.offset) { _, row in
                HStack(spacing: 0) {
                    value(row.left, wins: row.winner == .left, lost: row.winner == .right)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Text(verbatim: row.label)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(width: 96)
                    value(row.right, wins: row.winner == .right, lost: row.winner == .left)
                        .frame(maxWidth: .infinity, alignment: .trailing)
                }
                .frame(minHeight: rowHeight)
                .overlay(alignment: .bottom) {
                    Rectangle().fill(.white.opacity(0.08)).frame(height: 1)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(Text(verbatim: "\(row.label): \(pair.left.title) \(row.left), \(pair.right.title) \(row.right)"))
            }
        }
        .id("\(pair.left.id)-\(pair.right.id)")
        .transition(.opacity)
    }

    private func value(_ text: String, wins: Bool, lost: Bool) -> some View {
        Text(verbatim: text)
            .kitFont(.bodySm, weight: wins ? .semibold : nil)
            .monospacedDigit()
            .lineLimit(1)
            .foregroundStyle(.white.opacity(wins ? 1 : 0.6))
    }
}
