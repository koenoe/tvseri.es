import Core
import SwiftUI

/// Inline date panel (`Show-history-episode.dc.html`, `DESIGN.md` Date panel):
/// opens directly under the season's chips inside the season card (no sheet or
/// dialog over the cover). A single tap on any quick date, "Without a day"
/// chip, or calendar day (including today when undated) applies immediately.
struct InlineDatePanel: View {
    let title: String
    let subtitle: String
    let airDate: String?
    let airDateText: String?
    let isBulk: Bool
    let isWatched: Bool
    let isSkipped: Bool
    let allowSkip: Bool
    let activeChoice: WatchDateChoice?
    let initialDate: Date?
    let wideSplit: Bool
    let onPickWhen: (DatePick) -> Void
    var onToggleSkip: (() -> Void)? = nil
    var onUnmark: (() -> Void)? = nil
    let onCancel: () -> Void

    @State private var displayedMonth: Date
    @State private var pickTick = 0
    @State private var warnTick = 0

    init(
        title: String,
        subtitle: String,
        airDate: String? = nil,
        airDateText: String? = nil,
        isBulk: Bool = false,
        isWatched: Bool = false,
        isSkipped: Bool = false,
        allowSkip: Bool = false,
        activeChoice: WatchDateChoice? = nil,
        initialDate: Date? = nil,
        wideSplit: Bool = false,
        onPickWhen: @escaping (DatePick) -> Void,
        onToggleSkip: (() -> Void)? = nil,
        onUnmark: (() -> Void)? = nil,
        onCancel: @escaping () -> Void
    ) {
        self.title = title
        self.subtitle = subtitle
        self.airDate = airDate
        self.airDateText = airDateText
        self.isBulk = isBulk
        self.isWatched = isWatched
        self.isSkipped = isSkipped
        self.allowSkip = allowSkip
        self.activeChoice = activeChoice
        self.initialDate = initialDate
        self.wideSplit = wideSplit
        self.onPickWhen = onPickWhen
        self.onToggleSkip = onToggleSkip
        self.onUnmark = onUnmark
        self.onCancel = onCancel
        let anchor = initialDate ?? .now
        self._displayedMonth = State(initialValue: WatchDateCalendar.monthStart(for: anchor))
    }

    var body: some View {
        let now = Date.now
        let calendar = WatchDateCalendar.mondayCalendar()
        let yesterday = calendar.date(byAdding: .day, value: -1, to: now) ?? now
        let weekend = WatchDateCalendar.lastWeekend(before: now, calendar: calendar)
        let quickColumns = [
            GridItem(.flexible(), spacing: Spacing.s8),
            GridItem(.flexible(), spacing: Spacing.s8),
        ]

        VStack(alignment: .leading, spacing: Spacing.s12 + Spacing.s2) {
            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 0.5)

            HStack(alignment: .top, spacing: Spacing.s8) {
                VStack(alignment: .leading, spacing: Spacing.s2) {
                    Text(title)
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                    if !subtitle.isEmpty {
                        Text(subtitle)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.6))
                    }
                }
                Spacer(minLength: 0)
                Button(action: onCancel) {
                    Image(systemName: "xmark")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(.white.opacity(0.7))
                        .frame(width: 28, height: 28)
                        .background(.white.opacity(0.08), in: .circle)
                        .frame(width: 44, height: 44)
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Text(.close))
            }

            let answersColumn = VStack(alignment: .leading, spacing: Spacing.s12 + Spacing.s2) {
                // WHEN (2×2 grid of 56 pt rounded-12 white/5 cards)
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Text("WHEN")
                        .kitFont(.overline)
                        .foregroundStyle(.white.opacity(0.6))

                    LazyVGrid(columns: quickColumns, spacing: Spacing.s8) {
                        quickCard(
                            title: "Just now",
                            detail: "Today, \(Self.shortTime(now))",
                            isOn: activeChoice == .now
                        ) {
                            onPickWhen(.now)
                        }

                        quickCard(
                            title: "Yesterday",
                            detail: shortDay(yesterday),
                            isOn: activeChoice == .yesterday
                        ) {
                            onPickWhen(DatePick(.date(WatchDateCalendar.eveningTimestampMs(for: yesterday, now: now, calendar: calendar)), .yesterday))
                        }

                        quickCard(
                            title: "Last weekend",
                            detail: shortDay(weekend),
                            isOn: activeChoice == .weekend
                        ) {
                            onPickWhen(DatePick(.date(WatchDateCalendar.eveningTimestampMs(for: weekend, now: now, calendar: calendar)), .weekend))
                        }

                        if isBulk || (airDate != nil && !(airDate?.isEmpty ?? true)) {
                            let releaseDetail = isBulk
                                ? "Each air date"
                                : ((airDate.flatMap { WatchDateCalendar.formatAirWeekdayDate($0, now: now) }) ?? airDateText ?? airDate ?? "")
                            quickCard(
                                title: "On release day",
                                detail: releaseDetail,
                                isOn: activeChoice == .release
                            ) {
                                onPickWhen(.release())
                            }
                        }
                    }
                }

                // WITHOUT A DAY (44 pt rounded-12 white/5 chips)
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Text("WITHOUT A DAY")
                        .kitFont(.overline)
                        .foregroundStyle(.white.opacity(0.6))

                    FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                        altPill("I don’t remember", isOn: activeChoice == .unknown, isNew: true) {
                            onPickWhen(.unknown)
                        }
                        if allowSkip, let onToggleSkip {
                            altPill("Skipped", isOn: activeChoice == .skipped || isSkipped, isNew: true) {
                                onToggleSkip()
                            }
                        }
                        if isWatched || isSkipped, let onUnmark {
                            altPill("Not watched", destructive: true) {
                                warnTick += 1
                                onUnmark()
                            }
                        }
                    }
                }
            }

            let calendarColumn = VStack(alignment: .leading, spacing: Spacing.s8) {
                Text("OR PICK A DAY")
                    .kitFont(.overline)
                    .foregroundStyle(.white.opacity(0.6))

                monthGrid(now: now, calendar: calendar)
            }

            if wideSplit {
                FoldPanes(stackSpacing: Spacing.s16) {
                    answersColumn
                } trailing: {
                    calendarColumn
                }
            } else {
                answersColumn
                calendarColumn
            }
        }
        .padding(.top, Spacing.s8)
        .sensoryFeedback(.selection, trigger: displayedMonth)
        .sensoryFeedback(.selection, trigger: pickTick)
        .sensoryFeedback(.warning, trigger: warnTick)
    }

    // MARK: - Custom 7-column Monday-first Month Grid

    private func monthGrid(now: Date, calendar: Calendar) -> some View {
        let currentMonthStart = WatchDateCalendar.monthStart(for: now, calendar: calendar)
        let canGoNext = displayedMonth < currentMonthStart
        let weekdays = ["M", "T", "W", "T", "F", "S", "S"]
        let days = WatchDateCalendar.monthGridDays(for: displayedMonth, calendar: calendar)
        let columns = Array(repeating: GridItem(.flexible(), spacing: Spacing.s4), count: 7)

        return VStack(alignment: .leading, spacing: Spacing.s8) {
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
                        let isSelected = initialDate.map { calendar.isDate(day, inSameDayAs: $0) } ?? false
                        let number = calendar.component(.day, from: day)
                        Button {
                            pickTick += 1
                            onPickWhen(DatePick(.date(WatchDateCalendar.eveningTimestampMs(for: day, now: now, calendar: calendar)), .day))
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

    private func quickCard(
        title: String,
        detail: String,
        isOn: Bool = false,
        action: @escaping () -> Void
    ) -> some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        return Button(action: action) {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(title)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Text(detail)
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity, minHeight: 56, alignment: .leading)
            .padding(.horizontal, Spacing.s12)
            .padding(.vertical, Spacing.s8)
            .background(isOn ? .white.opacity(0.14) : .white.opacity(0.05), in: shape)
            .overlay {
                if isOn {
                    shape.strokeBorder(.white.opacity(0.5), lineWidth: 1)
                }
            }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }

    private func altPill(
        _ title: String,
        isOn: Bool = false,
        destructive: Bool = false,
        isNew: Bool = false,
        action: @escaping () -> Void
    ) -> some View {
        let danger = Color(.sRGB, red: 255 / 255, green: 143 / 255, blue: 143 / 255)
        let shape = RoundedRectangle(cornerRadius: 12)
        return Button(action: action) {
            HStack(spacing: Spacing.s6) {
                Text(title)
                    .kitFont(.meta, weight: .medium)
                    .foregroundStyle(destructive ? danger : .white)
                if isNew {
                    Text("New")
                        .kitFont(.overline)
                        .foregroundStyle(.white.opacity(0.8))
                        .padding(.horizontal, Spacing.s6)
                        .frame(height: 18)
                        .background(.white.opacity(0.12), in: .capsule)
                }
            }
            .padding(.horizontal, Spacing.s12)
            .frame(minHeight: 44)
            .background(isOn ? .white.opacity(0.14) : .white.opacity(0.05), in: shape)
            .overlay {
                if isOn {
                    shape.strokeBorder(.white.opacity(0.5), lineWidth: 1)
                }
            }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }

    private static let shortDayFormatter: DateFormatter = {
        let fmt = DateFormatter()
        fmt.locale = Locale(identifier: "en_US_POSIX")
        fmt.timeZone = .autoupdatingCurrent
        fmt.dateFormat = "EEE, MMM d"
        return fmt
    }()

    private static let shortTimeFormatter: DateFormatter = {
        let fmt = DateFormatter()
        fmt.locale = Locale(identifier: "en_US_POSIX")
        fmt.timeZone = .autoupdatingCurrent
        fmt.dateFormat = "HH:mm"
        return fmt
    }()

    private static let monthYearFormatter: DateFormatter = {
        let fmt = DateFormatter()
        fmt.locale = Locale(identifier: "en_US_POSIX")
        fmt.timeZone = .autoupdatingCurrent
        fmt.dateFormat = "MMMM yyyy"
        return fmt
    }()

    private func shortDay(_ date: Date) -> String {
        Self.shortDayFormatter.string(from: date)
    }

    private static func shortTime(_ date: Date) -> String {
        shortTimeFormatter.string(from: date)
    }

    private static func monthYear(_ date: Date) -> String {
        monthYearFormatter.string(from: date)
    }
}
