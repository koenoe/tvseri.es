import Core
import SwiftUI

/// Web `TasteSplit` (`visitor/TasteSplit.tsx`): white dot (no count pill, no
/// header link), up to 2 genre rows showing monochrome `white/80` lead vs
/// `white/35` trail `4 pt` comparison bars with right-aligned tabular counts.
struct ProfileTasteSplitLane: View {
    let tasteSplit: ProfileOverview.TasteSplit

    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        let items = Array(tasteSplit.items.prefix(2))

        ProfileLaneCard(
            title: "Where your tastes split",
            dotColor: .white,
            hollow: items.isEmpty,
            content: {
                if items.isEmpty {
                    ProfileEmptyState(
                        glyph: .users16,
                        title: "No split yet",
                        subtitle: "Your genres line up so far."
                    )
                } else {
                    VStack(alignment: .leading, spacing: 10) {
                        ForEach(items) { item in
                            splitRow(item)
                        }
                    }
                }
            }
        )
    }

    private func splitRow(_ item: ProfileOverview.TasteSplitItem) -> some View {
        let ownerLeads = item.theirCount >= item.yourCount

        return ProfileLaneRow {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(item.genreName)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)

                VStack(spacing: Spacing.s8) {
                    comparisonBar(
                        label: item.ownerLabel,
                        fraction: item.theirFraction,
                        count: item.theirCount,
                        leads: ownerLeads
                    )
                    comparisonBar(
                        label: "You",
                        fraction: item.yourFraction,
                        count: item.yourCount,
                        leads: !ownerLeads
                    )
                }
            }
        }
    }

    private func comparisonBar(
        label: String,
        fraction: Double,
        count: Int,
        leads: Bool
    ) -> some View {
        let clamped = max(0, min(1, fraction))

        return HStack(spacing: 10) {
            Text(label)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .lineLimit(1)
                .frame(width: 80, alignment: .leading)

            GeometryReader { proxy in
                let trackWidth = proxy.size.width
                let fillWidth = count > 0 ? max(4, trackWidth * clamped) : 0

                ZStack(alignment: .leading) {
                    Capsule().fill(.white.opacity(0.10))
                    // A ghost shows no share: the track alone (owner, 9 Dec).
                    if count > 0, !redaction.contains(.placeholder) {
                        Capsule()
                            .fill(.white.opacity(leads ? 0.80 : 0.35))
                            .frame(width: fillWidth)
                    }
                }
            }
            .frame(height: 4)

            Text(count.formatted())
                .kitFont(.meta)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.8))
                .frame(minWidth: 40, alignment: .trailing)
        }
        .frame(height: 20)
    }
}
