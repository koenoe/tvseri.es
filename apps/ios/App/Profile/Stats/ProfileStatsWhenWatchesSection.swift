import Core
import SwiftUI

/// Web `WhenWatches` (`when/WhenWatches.tsx`): `ProfileLaneCard` showing peak
/// headline, `kitWide` night/daytime meta, 24-hour bars (`h: 72` `< md` / `88` `>= md`),
/// `00 06 12 18 23` axis, plus `kitWide` 7-weekday bars (`h: 48`, `M..S`) and bulk note.
struct ProfileStatsWhenWatchesSection: View {
    let when: ProfileStats.When
    let username: String

    @Environment(\.kitWide) private var kitWide
    @Environment(\.redactionReasons) private var redaction

    private static let weekdayLetters = ["M", "T", "W", "T", "F", "S", "S"]

    var body: some View {
        ProfileLaneCard(title: "When \(username) watches", dotColor: .white) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                if let headline = when.headline, !headline.isEmpty {
                    // `WhenWatches`' peak: `text-title-2`.
                    Text(headline)
                        .kitFont(.title2)
                        .foregroundStyle(.white)
                }

                if kitWide, (when.nightShareText != nil || when.daytimeText != nil) {
                    HStack(spacing: Spacing.s16) {
                        if let night = when.nightShareText, !night.isEmpty {
                            MetaItem(text: night, glyph: .clock13)
                        }
                        if let day = when.daytimeText, !day.isEmpty {
                            MetaItem(text: day, glyph: .onAir13)
                        }
                    }
                }

                columns(
                    when.hours.padded(to: 24),
                    height: kitWide ? 88 : 72,
                    spacing: kitWide ? Spacing.s4 : 3,
                    frameName: "chart-hours"
                )

                HStack {
                    ForEach(["00", "06", "12", "18", "23"], id: \.self) { label in
                        Text(label)
                            .kitFont(.caption)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                        if label != "23" {
                            Spacer(minLength: 0)
                        }
                    }
                }

                if kitWide {
                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        columns(when.weekdays.padded(to: 7), height: 48, spacing: Spacing.s8, frameName: "chart-weekdays")

                        HStack(spacing: Spacing.s8) {
                            ForEach(Array(Self.weekdayLetters.enumerated()), id: \.offset) { _, letter in
                                Text(letter)
                                    .kitFont(.caption)
                                    .foregroundStyle(.white.opacity(0.6))
                                    .frame(maxWidth: .infinity)
                            }
                        }
                    }
                    .padding(.top, Spacing.s4)

                    if let note = when.bulkNote, !note.isEmpty {
                        Text(note)
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                    }
                }
            }
        }
    }

    /// One column a value, the highest lit.
    private func columns(_ values: [Int], height: CGFloat, spacing: CGFloat, frameName: String) -> some View {
        let peak = values.indices.max { values[$0] < values[$1] }
        let highest = max(1, values.max() ?? 1)
        let ghost = redaction.isGhost

        return HStack(alignment: .bottom, spacing: spacing) {
            ForEach(Array(values.enumerated()), id: \.offset) { index, value in
                let barHeight = ghost
                    ? height * StatsGhost.barShare
                    : value > 0 ? max(3, CGFloat(value) / CGFloat(highest) * height) : 2
                RoundedRectangle(cornerRadius: 2)
                    .fill(ghost ? StatsGhost.fill : index == peak && value > 0 ? Color.white : .white.opacity(0.22))
                    .frame(maxWidth: .infinity)
                    .frame(height: barHeight)
                    .recordsSnapshotFrame("\(frameName)-\(index)")
            }
        }
        .frame(height: height, alignment: .bottom)
    }
}
