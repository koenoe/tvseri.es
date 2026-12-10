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
        let hourValues = normalized(when.hours, count: 24)
        let peakHour = hourValues.indices.max(by: { hourValues[$0] < hourValues[$1] })
        let peakHourVal = max(1, hourValues.max() ?? 1)
        let barHeight: CGFloat = kitWide ? 88 : 72
        let ghost = redaction.drawsStatsGhost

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

                HStack(alignment: .bottom, spacing: kitWide ? Spacing.s4 : 3) {
                    ForEach(Array(hourValues.enumerated()), id: \.offset) { index, value in
                        let height = ghost
                            ? barHeight * StatsGhost.barShare
                            : value > 0 ? max(3, CGFloat(value) / CGFloat(peakHourVal) * barHeight) : 2
                        RoundedRectangle(cornerRadius: 2)
                            .fill(ghost ? StatsGhost.fill : index == peakHour && value > 0 ? Color.white : .white.opacity(0.22))
                            .frame(maxWidth: .infinity)
                            .frame(height: height)
                            .recordsSnapshotFrame("chart-hours-\(index)")
                    }
                }
                .frame(height: barHeight, alignment: .bottom)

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
                    let days = normalized(when.weekdays, count: 7)
                    let peakDay = days.indices.max(by: { days[$0] < days[$1] })
                    let peakDayVal = max(1, days.max() ?? 1)

                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        HStack(alignment: .bottom, spacing: Spacing.s8) {
                            ForEach(Array(days.enumerated()), id: \.offset) { index, value in
                                let height = ghost
                                    ? 48 * StatsGhost.barShare
                                    : value > 0 ? max(3, CGFloat(value) / CGFloat(peakDayVal) * 48) : 2
                                RoundedRectangle(cornerRadius: 2)
                                    .fill(ghost ? StatsGhost.fill : index == peakDay && value > 0 ? Color.white : .white.opacity(0.22))
                                    .frame(maxWidth: .infinity)
                                    .frame(height: height)
                                    .recordsSnapshotFrame("chart-weekdays-\(index)")
                            }
                        }
                        .frame(height: 48, alignment: .bottom)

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

    private func normalized(_ values: [Int], count: Int) -> [Int] {
        if values.count >= count { return Array(values.prefix(count)) }
        return values + Array(repeating: 0, count: max(0, count - values.count))
    }
}
