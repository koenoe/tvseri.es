import Core
import SwiftUI

/// A pass's week, its title for VoiceOver alone: seven days ending today
/// on the phone's calendar (`WeekBars`), a white bar 4 wide for a day with
/// plays, a mark 6 high otherwise, over M T W T F S S, today in white. On
/// an opened pass a day with episodes is a button that shows them in the
/// block below (`PassFlightDriver.press`).
struct PassWeekRow: View {
    let week: PassWeek
    let now: Date
    /// The tallest bar, and a day's press area
    let tallest: Double
    let height: CGFloat

    @Environment(\.passPlace) private var place
    @Environment(\.passFlight) private var flight

    @Environment(\.dynamicTypeSize) private var typeSize

    /// Seven days 24 apart, the last letter ending at the content's edge
    static let width: CGFloat = 7 * 24 - 8

    /// More for larger letters, alone on their line then
    private var day: CGFloat { typeSize.isAccessibilitySize ? 43 : 24 }
    private var letter: CGFloat { max(14, KitFont.overline.lineBox(wide: false, lineHeight: 14, typeSize: typeSize)) }
    private var room: CGFloat { height - 14 + letter }

    var body: some View {
        // Its turn in an opened page's making
        if let place, place.isOpened, let flight, !flight.parts.isMade(.week, of: place.id) {
            Color.clear.frame(width: 7 * day - 8, height: room)
        } else {
            row
        }
    }

    @ViewBuilder
    private var row: some View {
        let days = WeekBars.week(marks: week.marks.map { Date(timeIntervalSince1970: $0 / 1000) }, today: now)
        let shown = bars(days)
        if place?.isOpened != true {
            shown
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(Text(verbatim: week.title))
                .accessibilityValue(Text(verbatim: days.filter { $0.count > 0 }.map { WeekBars.dayName($0) }.joined(separator: ", ")))
        } else {
            shown
                .accessibilityElement(children: .contain)
                .accessibilityLabel(Text(verbatim: week.title))
        }
    }

    private func bars(_ days: [WeekBars.Day]) -> some View {
        let busiest = days.map(\.count).max() ?? 0
        return HStack(alignment: .bottom, spacing: 0) {
            ForEach(days) { one in
                if place?.isOpened == true, one.count > 0 {
                    Button { flight?.press(day: one.key) } label: {
                        bar(one, busiest: busiest)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(Text(verbatim: WeekBars.dayName(one)))
                    .accessibilityAddTraits(pressed == one.key ? .isSelected : [])
                } else {
                    bar(one, busiest: busiest)
                        .accessibilityHidden(place?.isOpened == true)
                }
            }
        }
        // The last letter ends at the content's edge
        .padding(.trailing, -8)
        .animation(PassMotion.easeOut(0.2), value: pressed)
    }

    private var pressed: String? { place.flatMap { flight?.day($0.id) } }

    private func bar(_ one: WeekBars.Day, busiest: Int) -> some View {
        let isPressed = pressed == one.key
        let dimmed = pressed != nil && !isPressed
        return VStack(spacing: Spacing.s4) {
            if one.count > 0 {
                Capsule()
                    .fill(.white.opacity(dimmed ? 0.5 : 1))
                    .frame(width: 4, height: WeekBars.barHeight(count: one.count, busiest: busiest, tallest: tallest, atLeast: 10))
            } else {
                Capsule()
                    .fill(.white.opacity(0.22))
                    .frame(width: 4, height: 6)
            }
            Text(verbatim: one.letter)
                .kitFont(.overline, weight: isPressed ? .bold : .medium, lineHeight: 14, tracking: 0)
                .foregroundStyle(one.isToday || isPressed ? .white : .white.opacity(0.6))
        }
        .frame(width: day, height: room, alignment: .bottom)
        .contentShape(.rect)
    }
}

extension EnvironmentValues {
    /// The pass a zone is on, and whether it's the opened one
    @Entry var passPlace: PassPlace?
}

struct PassPlace: Equatable {
    let id: String
    let isOpened: Bool
}
