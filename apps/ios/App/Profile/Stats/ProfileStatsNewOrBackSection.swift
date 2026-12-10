import Artwork
import Core
import SwiftUI

/// Web `NewOrBack` (`newback/NewOrBack.tsx`, Open Wide `kitWide` only):
/// compares first-time vs returning series with large counts, split bar,
/// and overlapping `44×66` poster stacks.
struct ProfileStatsNewOrBackSection: View {
    let data: ProfileStats.NewOrBack

    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        let total = max(1, data.firstTimeCount + data.backCount)
        let firstFraction = CGFloat(data.firstTimeCount) / CGFloat(total)

        ProfileLaneCard(title: "New, or back for more", dotColor: .white) {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                HStack(alignment: .top, spacing: Spacing.s16) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(data.firstTimeCount.formatted())
                            .kitFont(.title2, weight: .bold)
                            .monospacedDigit()
                            .foregroundStyle(.white)
                        MetaItem(text: "First time", glyph: .sparkle13)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)

                    VStack(alignment: .leading, spacing: 2) {
                        Text(data.backCount.formatted())
                            .kitFont(.title2, weight: .bold)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                        MetaItem(text: "Back for more", glyph: .history13)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }

                // Loading: one ghost track, no split (the web's ghost bar).
                if redaction.drawsStatsGhost {
                    Capsule().fill(StatsGhost.fill).frame(height: 8)
                } else {
                    GeometryReader { proxy in
                        let w = max(1, proxy.size.width - 3)
                        let leftW = max(8, w * firstFraction)
                        let rightW = max(8, w - leftW)
                        HStack(spacing: 3) {
                            Capsule().fill(.white).frame(width: leftW, height: 8)
                                .recordsSnapshotFrame("chart-new")
                            Capsule().fill(.white.opacity(0.25)).frame(width: rightW, height: 8)
                        }
                    }
                    .frame(height: 8)
                }

                HStack(alignment: .top, spacing: Spacing.s16) {
                    posterStack(data.firstTimePosters, label: "New to you")
                        .frame(maxWidth: .infinity, alignment: .leading)

                    posterStack(data.backPosters, label: "Returned")
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(.top, Spacing.s4)
            }
        }
    }

    private func posterStack(_ items: [ProfileStats.Poster], label: String) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: -14) {
                ForEach(Array(items.prefix(4).enumerated()), id: \.element.id) { index, item in
                    Picture(item.poster, .poster, radius: 6, title: item.title)
                        .frame(width: 44, height: 66)
                        .overlay {
                            RoundedRectangle(cornerRadius: 6)
                                .strokeBorder(.white.opacity(0.14), lineWidth: 1)
                        }
                        .posterDropShadow(cornerRadius: 6, opacity: 0.55, radius: 8, x: -6, y: 0)
                        .zIndex(Double(4 - index))
                }
            }

            Text(label)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
        }
    }
}
