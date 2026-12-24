import Core
import SwiftUI

/// What tears off a ticket (the web's `TicketStub`): how long until it airs,
/// with a dashed tear line on the edge it tears along.
/// - `premiere`: pink/7 fill, pink count
/// - `finale`: cyan/5 fill, cyan count
/// - `episode`: clear fill, white count
struct TicketStub: View {
    enum Kind {
        case episode
        case finale
        case premiere
    }

    /// `lane` lies beside its poster. `upright` is Premieres' (an override):
    /// its stub is 60, so its words are half a step smaller and closer.
    nonisolated enum Look {
        case lane
        case upright

        var count: KitFont { .title3 }
        var countSize: CGFloat? { self == .lane ? nil : 17 }
        var countLine: CGFloat? { self == .lane ? nil : 24 }
        var unit: KitFont { .overline }
        var unitSize: CGFloat? { self == .lane ? nil : 10.5 }
        var unitLine: CGFloat? { self == .lane ? nil : 19 }
        var gap: CGFloat { self == .lane ? Spacing.s4 : 0 }
    }

    let countdown: RelativeDate.Countdown?
    let kind: Kind
    var isPast = false
    var look = Look.lane
    /// The line it tears along: down its trailing edge, or across its foot.
    var tear = Axis.vertical

    @Environment(\.redactionReasons) private var redactionReasons

    var body: some View {
        let isPlaceholder = redactionReasons.isGhost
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
        VStack(spacing: look.gap) {
            if isPlaceholder {
                // The count and its unit in their own line boxes (`TicketGhost`).
                GhostLine(look.count, width: .points(20))
                GhostLine(look.unit, width: .points(32))
            } else if isPast {
                unit("AIRED")
            } else if let countdown {
                if countdown.unit != .today {
                    Text(verbatim: "\(countdown.count)")
                        .kitFont(look.count, size: look.countSize, lineHeight: look.countLine)
                        .monospacedDigit()
                        .foregroundStyle(.ghostless(accent))
                }
                unit(word(countdown))
            }
        }
        // The web's tear line is the stub's border: its words keep clear of it.
        .padding(look == .upright ? (tear == .vertical ? .trailing : .bottom) : [], 2)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(fill)
        .overlay(alignment: tear == .vertical ? .trailing : .bottom) {
            switch look {
            case .lane:
                DashedVerticalRule()
                    .stroke(.white.opacity(0.14), style: StrokeStyle(lineWidth: 2, dash: [4, 4]))
                    .frame(width: 2)
            case .upright:
                TearLine(axis: tear)
                    .fill(.white.opacity(0.14))
                    .frame(width: tear == .vertical ? 2 : nil, height: tear == .vertical ? nil : 2)
            }
        }
        .accessibilityHidden(true)
    }

    private func unit(_ word: LocalizedStringResource) -> some View {
        Text(word)
            .kitFont(look.unit, size: look.unitSize, lineHeight: look.unitLine)
            .textCase(.uppercase)
            .foregroundStyle(.white.opacity(0.6))
    }

    private func word(_ countdown: RelativeDate.Countdown) -> LocalizedStringResource {
        switch countdown.unit {
        case .today: "TODAY"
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

/// A dashed border as a browser draws it, two thick: dashes of 6, the gaps
/// about 4 so that it ends on a dash.
private nonisolated struct TearLine: Shape {
    let axis: Axis

    func path(in rect: CGRect) -> Path {
        let dash: CGFloat = 6
        let length = axis == .vertical ? rect.height : rect.width
        let gaps = max(1, ((length - dash) / (dash + 4)).rounded())
        let step = (length - dash) / gaps
        var path = Path()
        for index in 0...Int(gaps) {
            let start = CGFloat(index) * step
            path.addRect(axis == .vertical
                ? CGRect(x: rect.minX, y: rect.minY + start, width: rect.width, height: dash)
                : CGRect(x: rect.minX + start, y: rect.minY, width: dash, height: rect.height))
        }
        return path
    }
}
