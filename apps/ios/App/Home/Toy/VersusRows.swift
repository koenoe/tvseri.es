import Core
import SwiftUI

/// The pair's comparison (the web's `VersusRows` + `layout.ts`): values hug
/// the centred label (`[1fr trailing] [label] [1fr leading]`), each row `34 pt`
/// tall under a `1 pt white/8` top hairline; the higher value bold white, the
/// lower value white/60, ties white regular.
struct VersusRows: View {
    let pair: Home.Toy.Versus.Pair
    let rowHeight: CGFloat
    var labelWidth: CGFloat = 96

    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(pair.rows.enumerated()), id: \.offset) { _, row in
                HStack(spacing: 0) {
                    value(row.left, wins: row.winner == .left, lost: row.winner == .right)
                        .padding(.trailing, Spacing.s6)
                        .frame(maxWidth: .infinity, alignment: .trailing)
                    Text(verbatim: row.label)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(width: labelWidth)
                    value(row.right, wins: row.winner == .right, lost: row.winner == .left)
                        .padding(.leading, Spacing.s6)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .frame(minHeight: rowHeight)
                .overlay(alignment: .top) {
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
            // The web's 15 px values, the winner bold (`versus/layout.ts`).
            .kitFont(.tileTitle, weight: wins ? .bold : .regular, size: 15)
            .monospacedDigit()
            .lineLimit(1)
            .foregroundStyle(.white.opacity(lost ? 0.6 : 1))
    }
}
