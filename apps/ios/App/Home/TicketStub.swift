import Core
import SwiftUI

/// A premiere ticket's stub (the boards' `k-stub`, the web's `TicketStub`):
/// pink/7, the count in title2 pink (a pink dot for tonight), its unit under
/// it in overline white/60, 4 apart, centred. The count is the app's own, by
/// the web's rule, from the air day.
struct TicketStub: View {
    let countdown: RelativeDate.Countdown?

    var body: some View {
        VStack(spacing: Spacing.s4) {
            if let countdown {
                if countdown.unit == .today {
                    Circle()
                        .fill(Color.pink)
                        .frame(width: Spacing.s8, height: Spacing.s8)
                } else {
                    Text(verbatim: "\(countdown.count)")
                        .kitFont(.title2)
                        .monospacedDigit()
                        .foregroundStyle(Color.pink)
                }
                Text(unit(countdown))
                    .kitFont(.overline)
                    .textCase(.uppercase)
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.pink.opacity(0.07))
        .accessibilityHidden(true)
    }

    private func unit(_ countdown: RelativeDate.Countdown) -> LocalizedStringResource {
        switch countdown.unit {
        case .today: .countdownTonight
        case .day where countdown.count == 1: .countdownDay
        case .day: .countdownDays
        case .week: .countdownWeeks
        case .month: .countdownMonths
        }
    }
}
