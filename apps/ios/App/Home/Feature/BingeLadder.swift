import Core
import SwiftUI

/// When each season is done (the board's `k-panel-fill` panel, the web's
/// `BingeLadder`): white/5, r12, 16 in; the title in title3 and the note in
/// meta white/60, 12 above the axis; the axis row (Tonight, the month
/// ticks), then a 34 pt row a season: its label, its bar from its first
/// night to its last on one axis from tonight, its day. The last row is
/// white with the finale's cyan ring. Columns 40 · the track · 64, 12
/// apart (52 for grouped labels, "S6–10"). VoiceOver reads each row's
/// sentence.
struct BingeLadder: View {
    let ladder: Home.Feature.Binge.Ladder
    let tonight: String

    @Environment(\.kitWide) private var wide

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: ladder.title)
                    .kitFont(.title3)
                    .monospacedDigit()
                    .foregroundStyle(.white)
                Text(verbatim: ladder.note)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            }
            .padding(.bottom, Spacing.s12)
            axis
            ForEach(Array(ladder.rows.enumerated()), id: \.offset) { _, row in
                BingeLadderRow(row: row, labelWidth: labelWidth, halfway: ladder.halfway?.at)
            }
            if let halfway = ladder.halfway {
                columns {
                    Text(verbatim: halfway.label)
                        .kitFont(.caption, weight: .semibold)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.7))
                        .padding(.horizontal, Spacing.s6)
                        .background(.white.opacity(0.06), in: .rect(cornerRadius: 6))
                        .fixedSize()
                        .accessibilityLabel(Text(verbatim: halfway.text))
                        .positioned(at: halfway.at)
                }
                .padding(.top, Spacing.s4)
            }
        }
        .padding(Spacing.cardPad)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(.white.opacity(0.05), in: .rect(cornerRadius: 12))
    }

    /// Wider labels when seasons group in fives.
    private var labelWidth: CGFloat {
        ladder.rows.contains { $0.label.contains("–") } ? 52 : Spacing.s40
    }

    /// Tonight at the track's start, each month centred on its day.
    private var axis: some View {
        columns {
            ZStack(alignment: .topLeading) {
                Text(verbatim: tonight)
                    .kitFont(.caption, weight: .medium)
                    .foregroundStyle(.white)
                ForEach(Array(ladder.ticks.enumerated()), id: \.offset) { _, tick in
                    if wide || tick.narrow {
                        Text(verbatim: tick.label)
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .fixedSize()
                            .positioned(at: tick.at)
                    }
                }
            }
        }
        .accessibilityHidden(true)
    }

    /// The ladder's three columns with `track` in the middle one.
    private func columns<Track: View>(@ViewBuilder _ track: () -> Track) -> some View {
        HStack(spacing: Spacing.s12) {
            Color.clear.frame(width: labelWidth, height: 0)
            track().frame(maxWidth: .infinity, alignment: .leading)
            Color.clear.frame(width: BingeLadderRow.dateWidth, height: 0)
        }
    }
}

private extension View {
    /// Centred `share` of the way along its track (0 tonight, 1 the end),
    /// on the axis's 20 pt line.
    func positioned(at share: Double) -> some View {
        GeometryReader { proxy in
            self.position(x: proxy.size.width * share, y: proxy.size.height / 2)
        }
        .frame(minHeight: 20)
    }
}
