import Core
import SwiftUI

/// One season on the ladder (the board's 34 pt grid row): the label in
/// caption 500 white/60, the bar (8 pt, white/88, r2) from its first night
/// to its last, at least as long as it is tall, and the day in meta white/80
/// right-aligned; the last row white, its day semibold, the finale's 14 pt
/// cyan ring at the bar's end. One element to VoiceOver: its sentence.
struct BingeLadderRow: View {
    let row: Home.Feature.Binge.Ladder.Row
    let labelWidth: CGFloat
    /// The halfway line's place on the track, drawn dashed through the row.
    let halfway: Double?

    static let dateWidth: CGFloat = 64
    private static let bar: CGFloat = 8
    private static let ring: CGFloat = 14

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        HStack(spacing: Spacing.s12) {
            Text(verbatim: row.label)
                // `LADDER_LABEL`: 12 px 600.
                .kitFont(.caption, weight: .semibold)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(row.last ? 1 : 0.6))
                .lineLimit(1)
                .frame(width: labelWidth, alignment: .leading)
            track
            Text(verbatim: row.date)
                // `LADDER_DATE`: 13 px 500, the last row bold.
                .kitFont(.meta, weight: row.last ? .bold : .medium)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(row.last ? 1 : 0.8))
                .lineLimit(1)
                .frame(width: Self.dateWidth, alignment: .trailing)
        }
        .frame(height: 34)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: row.text))
    }

    private var track: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let from = width * row.from
            let length = max(Self.bar, width * (row.to - row.from))
            ZStack(alignment: .leading) {
                if let halfway {
                    Path { path in
                        path.move(to: CGPoint(x: width * halfway, y: 0))
                        path.addLine(to: CGPoint(x: width * halfway, y: proxy.size.height))
                    }
                    .stroke(.white.opacity(0.22), style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
                }
                RoundedRectangle(cornerRadius: 2)
                    .fill(.white.opacity(0.88))
                    .frame(width: min(length, max(0, width - from)), height: Self.bar)
                    .offset(x: from)
                if row.last {
                    // The finale: groundDeep inside a 2.5 pt cyan ring.
                    Circle()
                        .fill(Color(.groundDeep))
                        .overlay(Circle().strokeBorder(Color.cyan, lineWidth: 2.5))
                        .frame(width: Self.ring, height: Self.ring)
                        .offset(x: width - Self.ring / 2)
                }
            }
            .frame(maxHeight: .infinity)
        }
        .animation(reduceMotion ? nil : .smooth(duration: 0.32), value: row)
    }
}
