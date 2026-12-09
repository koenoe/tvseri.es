import Core
import SwiftUI

/// A ticket's stub (`TicketStub` / `Ticket.tsx`):
/// - `premiere`: pink/7 fill, pink count (dot for Tonight on Premieres; plain
///   "TODAY" / "AIRED" on This week)
/// - `finale`: cyan/5 fill, cyan count
/// - `episode`: clear fill, white count
/// Right edge carries web's 2 pt dashed white/14 perforation divider.
struct TicketStub: View {
    enum Kind {
        case episode
        case finale
        case premiere
    }

    let countdown: RelativeDate.Countdown?
    var kind: Kind = .premiere
    /// True on This week tickets: "TODAY" (no dot) and "AIRED" when past.
    var isThisWeek = false
    var isPast = false

    @Environment(\.redactionReasons) private var redactionReasons

    init(countdown: RelativeDate.Countdown?, finale: Bool = false) {
        self.countdown = countdown
        self.kind = finale ? .finale : .premiere
        self.isThisWeek = false
        self.isPast = false
    }

    init(countdown: RelativeDate.Countdown?, kind: Kind, isThisWeek: Bool = true, isPast: Bool = false) {
        self.countdown = countdown
        self.kind = kind
        self.isThisWeek = isThisWeek
        self.isPast = isPast
    }

    var body: some View {
        let isPlaceholder = redactionReasons.contains(.placeholder)
        let accent: Color = switch kind {
        case .premiere: .pinkLight
        case .finale: .cyan
        case .episode: .white
        }
        let fill: Color = if isPlaceholder {
            .clear
        } else {
            switch kind {
            case .premiere: Color.pink.opacity(0.07)
            case .finale: Color.cyan.opacity(0.05)
            case .episode: .clear
            }
        }
        VStack(spacing: Spacing.s4) {
            if isPlaceholder {
                Capsule()
                    .fill(.white.opacity(0.08))
                    .frame(width: 20, height: 18)
                Capsule()
                    .fill(.white.opacity(0.06))
                    .frame(width: 32, height: 10)
            } else if isThisWeek && isPast {
                Text("AIRED")
                    .kitFont(.overline)
                    .foregroundStyle(.white.opacity(0.6))
            } else if let countdown {
                if countdown.unit == .today {
                    if !isThisWeek {
                        Circle()
                            .fill(accent)
                            .frame(width: Spacing.s8, height: Spacing.s8)
                    }
                    (isThisWeek ? Text("TODAY") : Text(.countdownTonight))
                        .kitFont(.overline)
                        .textCase(.uppercase)
                        .foregroundStyle(.white.opacity(0.6))
                } else {
                    Text(verbatim: "\(countdown.count)")
                        .kitFont(isThisWeek ? .title3 : .title2)
                        .monospacedDigit()
                        .foregroundStyle(accent)
                    Text(unit(countdown))
                        .kitFont(.overline)
                        .textCase(.uppercase)
                        .foregroundStyle(.white.opacity(0.6))
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(fill)
        .overlay(alignment: .trailing) {
            DashedVerticalRule()
                .stroke(.white.opacity(0.14), style: StrokeStyle(lineWidth: 2, dash: [4, 4]))
                .frame(width: 2)
        }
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

nonisolated struct DashedVerticalRule: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.midX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.midX, y: rect.maxY))
        return path
    }
}
