import Core
import SwiftUI

/// Web `Genres` (`genres/Genres.tsx`): `ProfileLaneCard` showing top 6 genres `< md`
/// or up to 10 `>= md` with horizontal proportion bars and tabular counts.
struct ProfileStatsGenresSection: View {
    let genres: [ProfileStats.GenreRow]

    @Environment(\.kitWide) private var kitWide
    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        let shown = Array(genres.prefix(kitWide ? 10 : 6))

        ProfileLaneCard(title: "Genres", dotColor: .white) {
            VStack(spacing: Spacing.s4) {
                ForEach(Array(shown.enumerated()), id: \.element.id) { index, row in
                    HStack(spacing: 14) {
                        Text(row.name)
                            .kitFont(.bodySm)
                            .foregroundStyle(.white.opacity(0.8))
                            .lineLimit(1)
                            .frame(width: kitWide ? 136 : 124, alignment: .leading)

                        GeometryReader { proxy in
                            // Loading: the track alone, no share (the web's ghost track).
                            ZStack(alignment: .leading) {
                                Capsule().fill(redaction.drawsStatsGhost ? StatsGhost.fill : .white.opacity(0.06))
                                if !redaction.drawsStatsGhost {
                                    Capsule()
                                        .fill(index == 0 ? Color.white : .white.opacity(0.4))
                                        .frame(width: max(4, proxy.size.width * min(1, max(0, row.fraction))))
                                        .recordsSnapshotFrame("chart-genres-\(index)")
                                }
                            }
                        }
                        .frame(height: 4)

                        Text(row.count.formatted())
                            .kitFont(.caption)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                            .frame(width: kitWide ? 60 : 48, alignment: .trailing)
                    }
                    .padding(.horizontal, Spacing.s6)
                    .frame(height: 34)
                }
            }
        }
    }
}
