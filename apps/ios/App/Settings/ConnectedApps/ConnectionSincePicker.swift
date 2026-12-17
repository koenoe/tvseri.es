import Core
import SwiftUI

/// "Sync since" (the web's `SinceDialog`), inline under How far back as
/// the Date panel is in its host (DESIGN.md), never a sheet or a popover:
/// the quick days, then the Date panel's month to pick any day up to
/// today. Beside each other where they fit (the web's 216 pt column and
/// its grid), else one above the other. A tap applies.
struct ConnectionSincePicker: View {
    let scope: SinceScope
    let selected: Date
    let now: Date
    let onPick: (Date) -> Void
    @State private var displayedMonth: Date

    /// The web's `PICKER_BODY` column for the quick days
    private static let quickWidth: CGFloat = 216
    /// The month at the Date panel's sizes: seven 44 pt slots 4 apart in
    /// its 12 pt padding, never stretched across a wide card
    private static let monthWidth: CGFloat = 7 * 44 + 6 * Spacing.s4 + 2 * Spacing.s12

    init(scope: SinceScope, selected: Date, now: Date, onPick: @escaping (Date) -> Void) {
        self.scope = scope
        self.selected = selected
        self.now = now
        self.onPick = onPick
        _displayedMonth = State(initialValue: WatchDateCalendar.monthStart(for: selected))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(verbatim: scope.words.picker.title)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                Text(verbatim: scope.words.picker.message)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: false, vertical: true)
            }
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: Spacing.s20) {
                    quickDays.frame(width: Self.quickWidth, alignment: .leading)
                    month
                }
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    quickDays
                    month
                }
            }
        }
        .sensoryFeedback(.selection, trigger: displayedMonth)
    }

    private var quickDays: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            Text(verbatim: scope.words.picker.from.uppercased())
                .kitFont(.overline)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityHidden(true)
            FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                ForEach(SyncScope.choices(scope, now: now), id: \.choice.id) { quick in
                    Button {
                        onPick(quick.day)
                    } label: {
                        Text(verbatim: quick.choice.label)
                    }
                    .buttonStyle(BorderedCapsule(size: .xs, leadingIcon: false, active: quick.day == selected))
                    .accessibilityValue(Text(verbatim: SyncScope.dayWords(quick.day)))
                    .accessibilityAddTraits(quick.day == selected ? .isSelected : [])
                }
            }
        }
    }

    private var month: some View {
        let calendar = WatchDateCalendar.mondayCalendar()
        return MonthGrid(displayedMonth: $displayedMonth, selected: selected, now: now, calendar: calendar) { day in
            onPick(Calendar.current.startOfDay(for: day))
        }
        .frame(width: Self.monthWidth)
    }
}
