import Core
import SwiftUI

/// A live pass's zone (spec §1.1, Live): the last episode it marked (an
/// 88 × 132 poster, its overline, title, code chip and episode, the time)
/// and its week (the title, then seven days ending today: a 4 wide bar for
/// a day with plays, a dot otherwise). Under 500 wide stacked, the week 22
/// below; at 500 or more in one row, the week a column at the right.
struct PassLiveZone: View {
    let lastWatched: PassLastWatched?
    let week: PassWeek?
    let now: Date

    @State private var wide = false

    var body: some View {
        Group {
            if wide {
                HStack(alignment: .bottom, spacing: Spacing.s24) {
                    last
                    Spacer(minLength: 0)
                    if let week { PassWeekRow(week: week, now: now, column: true) }
                }
            } else {
                VStack(alignment: .leading, spacing: 22) {
                    last
                    if let week { PassWeekRow(week: week, now: now, column: false) }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onGeometryChange(for: Bool.self) { $0.size.width >= 500 - 2 * Spacing.s16 } action: { wide = $0 }
    }

    @ViewBuilder
    private var last: some View {
        if let lastWatched {
            HStack(alignment: .center, spacing: 14) {
                Picture(lastWatched.poster ?? "", .poster, radius: 10, title: lastWatched.title)
                    .frame(width: 88, height: 132)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: Spacing.s6) {
                    IconLine(.eye16, size: 16, font: .overline, gap: Spacing.s6) {
                        Text(verbatim: lastWatched.heading.uppercased()).kitFont(.overline)
                    }
                    .foregroundStyle(.white.opacity(0.8))
                    Text(verbatim: lastWatched.title)
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                        .lineLimit(2)
                    if lastWatched.code != nil || lastWatched.episodeTitle != nil {
                        HStack(spacing: Spacing.s8) {
                            if let code = lastWatched.code { PassCodeChip(code: code) }
                            if let name = lastWatched.episodeTitle {
                                Text(verbatim: name)
                                    .kitFont(.meta)
                                    .foregroundStyle(.white.opacity(0.85))
                                    .lineLimit(1)
                            }
                        }
                    }
                    Text(verbatim: lastWatched.at.line(now: now))
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.8))
                }
            }
            .accessibilityElement(children: .combine)
        }
    }
}

/// An episode's code on a pass: `caption` 600 on white/14, 22 tall, r6
struct PassCodeChip: View {
    let code: String

    var body: some View {
        Text(verbatim: code)
            .kitFont(.caption, weight: .semibold)
            .monospacedDigit()
            .foregroundStyle(.white)
            .padding(.horizontal, Spacing.s8)
            .frame(height: 22)
            .background(.white.opacity(0.14), in: .rect(cornerRadius: 6))
    }
}

/// A pass's week: the title (`meta`, white/80) and seven days ending
/// today on the phone's calendar (`WeekBars`), a white bar 4 wide for a
/// day with plays, a dot otherwise, over M T W T F S S, today in white.
/// Beside each other stacked; a column aligned right in a wide pass.
struct PassWeekRow: View {
    let week: PassWeek
    let now: Date
    let column: Bool

    static let tallest: Double = 40

    var body: some View {
        let days = WeekBars.week(marks: week.marks.map { Date(timeIntervalSince1970: $0 / 1000) }, today: now)
        let label = Text(verbatim: week.title)
            .kitFont(.meta)
            .foregroundStyle(.white.opacity(0.8))
        Group {
            if column {
                VStack(alignment: .trailing, spacing: Spacing.s6) {
                    label
                    bars(days)
                }
            } else {
                // The words keep one line: a narrow pass closes the days'
                // 24 columns up to 20 first
                HStack(alignment: .bottom, spacing: 0) {
                    label.lineLimit(1).fixedSize().padding(.bottom, 20)
                    Spacer(minLength: Spacing.s8)
                    bars(days)
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: week.title))
        .accessibilityValue(Text(verbatim: days.filter { $0.count > 0 }.map { WeekBars.dayName($0) }.joined(separator: ", ")))
    }

    private func bars(_ days: [WeekBars.Day]) -> some View {
        let busiest = days.map(\.count).max() ?? 0
        return HStack(alignment: .bottom, spacing: 0) {
            ForEach(days) { day in
                VStack(spacing: Spacing.s6) {
                    if day.count > 0 {
                        Capsule()
                            .fill(.white)
                            .frame(width: 4, height: WeekBars.barHeight(count: day.count, busiest: busiest, tallest: Self.tallest))
                    } else {
                        Circle()
                            .fill(.white.opacity(0.4))
                            .frame(width: 6, height: 6)
                    }
                    Text(verbatim: day.letter)
                        .kitFont(.meta, lineHeight: 20)
                        .foregroundStyle(day.isToday ? .white : .white.opacity(0.6))
                }
                .frame(minWidth: 20, idealWidth: 24, maxWidth: 24, minHeight: Self.tallest + 26, maxHeight: Self.tallest + 26, alignment: .bottom)
            }
        }
    }
}
