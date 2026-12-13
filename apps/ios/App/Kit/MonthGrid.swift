import Core
import SwiftUI

/// A month grid to pick a past day by (`DESIGN.md` Date panel): Monday
/// first, the day numbers 14 tabular in 38 pt cells on 44 pt slots, future
/// days off. The host keeps the month on show and is told the day picked.
/// The watch-date picker's calendar, and a first sync's "Sync since".
struct MonthGrid: View {
    /// The month on show: the host's, so the grid never resets its own.
    @Binding var displayedMonth: Date
    /// The day marked, when one is
    var selected: Date?
    let now: Date
    let calendar: Calendar
    let onPick: (Date) -> Void

    var body: some View {
        let currentMonthStart = WatchDateCalendar.monthStart(for: now, calendar: calendar)
        let canGoNext = displayedMonth < currentMonthStart
        let weekdays = ["M", "T", "W", "T", "F", "S", "S"]
        let days = WatchDateCalendar.monthGridDays(for: displayedMonth, calendar: calendar)
        let columns = Array(repeating: GridItem(.flexible(), spacing: Spacing.s4), count: 7)

        VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack {
                Text(Self.monthYear(displayedMonth))
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                Spacer(minLength: 0)
                HStack(spacing: Spacing.s4) {
                    Button {
                        if let prev = calendar.date(byAdding: .month, value: -1, to: displayedMonth) {
                            displayedMonth = prev
                        }
                    } label: {
                        Image(systemName: "chevron.left")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(.white.opacity(0.8))
                            .frame(width: 44, height: 44)
                            .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Previous month")

                    Button {
                        if canGoNext, let next = calendar.date(byAdding: .month, value: 1, to: displayedMonth) {
                            displayedMonth = next
                        }
                    } label: {
                        Image(systemName: "chevron.right")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(.white.opacity(canGoNext ? 0.8 : 0.25))
                            .frame(width: 44, height: 44)
                            .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .disabled(!canGoNext)
                    .accessibilityLabel("Next month")
                }
            }

            LazyVGrid(columns: columns, spacing: 2) {
                ForEach(Array(weekdays.enumerated()), id: \.offset) { _, label in
                    Text(label)
                        .kitFont(.caption, weight: .medium)
                        .foregroundStyle(.white.opacity(0.45))
                        .frame(maxWidth: .infinity, minHeight: 24)
                }

                ForEach(Array(days.enumerated()), id: \.offset) { _, day in
                    if let day {
                        let isFuture = calendar.startOfDay(for: day) > calendar.startOfDay(for: now)
                        let isToday = calendar.isDate(day, inSameDayAs: now)
                        let isSelected = selected.map { calendar.isDate(day, inSameDayAs: $0) } ?? false
                        let number = calendar.component(.day, from: day)
                        Button {
                            onPick(day)
                        } label: {
                            Text("\(number)")
                                .kitFont(.bodySm, weight: isSelected || isToday ? .semibold : .regular)
                                .monospacedDigit()
                                .foregroundStyle(
                                    isSelected ? Color.ink :
                                    isFuture ? .white.opacity(0.22) : .white
                                )
                                .frame(width: 38, height: 38)
                                .background {
                                    if isSelected {
                                        Circle().fill(.white)
                                    } else if isToday {
                                        Circle().strokeBorder(.white.opacity(0.4), lineWidth: 1)
                                    }
                                }
                                .frame(maxWidth: .infinity, minHeight: 44)
                                .contentShape(.rect)
                        }
                        .buttonStyle(.plain)
                        .disabled(isFuture)
                        .accessibilityLabel(WatchDateCalendar.spokenDayLabel(day))
                        .accessibilityAddTraits(isSelected ? .isSelected : [])
                    } else {
                        Color.clear.frame(height: 44)
                    }
                }
            }
        }
        .padding(Spacing.s12)
        .background(.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 12))
    }

    private static let monthYearFormatter: DateFormatter = {
        let fmt = DateFormatter()
        fmt.locale = Locale(identifier: "en_US_POSIX")
        fmt.timeZone = .autoupdatingCurrent
        fmt.dateFormat = "MMMM yyyy"
        return fmt
    }()

    private static func monthYear(_ date: Date) -> String {
        monthYearFormatter.string(from: date)
    }
}
