import Core
import SwiftUI

/// "Sync since" (the web's `SinceDialog`), inline under How far back as
/// the Date panel is in its host (DESIGN.md), never a sheet or a popover:
/// the Date panel's month, for a day the pass's own quick days above it
/// don't have. A tap applies.
struct ConnectionSincePicker: View {
    let scope: SinceScope
    let selected: Date
    let now: Date
    let onPick: (Date) -> Void
    @State private var displayedMonth: Date

    /// The month at the Date panel's sizes: seven 44 pt slots 4 apart in
    /// its 12 pt padding, never stretched across a wide card, and narrower
    /// where its block is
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
            month
        }
        .sensoryFeedback(.selection, trigger: displayedMonth)
    }

    private var month: some View {
        let calendar = WatchDateCalendar.mondayCalendar()
        return MonthGrid(displayedMonth: $displayedMonth, selected: selected, now: now, calendar: calendar) { day in
            onPick(Calendar.current.startOfDay(for: day))
        }
        .frame(maxWidth: Self.monthWidth)
    }
}
