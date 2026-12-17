import Core
import SwiftUI

/// The week's bars (the web's `WeekBars`): seven days ending today, each a
/// bar scaled to the busiest day over its letter. Pressing a day lists its
/// marks; pressing it again lets go. A day without marks can't be pressed.
/// Drawn at full height (no grow inside the overlay, DESIGN.md); a bar
/// whose count changes moves to its new height.
struct ConnectionWeek: View {
    let days: [WeekBars.Day]
    let label: String
    /// Open wide: the 56 pt week beside the spotlight; else 40 pt, the
    /// panel's width
    let wide: Bool
    @Binding var selected: String?

    /// The tallest bar: 56 open wide, 40 on the phone's width
    static func tallest(wide: Bool) -> Double { wide ? 56 : 40 }

    /// A day's column: the tallest bar, 6, the letter's 20 pt line
    static func height(wide: Bool) -> CGFloat { tallest(wide: wide) + 26 }

    var body: some View {
        let busiest = days.map(\.count).max() ?? 0
        let tallest = Self.tallest(wide: wide)
        WeekRow(dayWidth: wide ? 32 : 28) {
            ForEach(days) { day in
                WeekDayButton(
                    day: day,
                    height: WeekBars.barHeight(count: day.count, busiest: busiest, tallest: tallest),
                    selected: selected == day.key,
                    dimmed: selected != nil && selected != day.key
                ) {
                    selected = selected == day.key ? nil : day.key
                }
            }
        }
        .frame(width: wide ? 7 * 32 : nil, height: Self.height(wide: wide))
        .frame(maxWidth: wide ? nil : .infinity)
        .animation(.snappy(duration: 0.24), value: days)
        .animation(.easeOut(duration: 0.15), value: selected)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: label))
    }
}

private struct WeekDayButton: View {
    let day: WeekBars.Day
    let height: Double
    let selected: Bool
    let dimmed: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: Spacing.s6) {
                RoundedRectangle(cornerRadius: 4)
                    .fill(fill)
                    .frame(width: 22, height: height)
                Text(verbatim: day.letter)
                    .kitFont(.overline, lineHeight: 20)
                    .foregroundStyle(day.isToday || selected ? .white : .white.opacity(0.6))
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .disabled(day.count == 0)
        .opacity(dimmed ? 0.4 : 1)
        .accessibilityLabel(Text(verbatim: WeekBars.dayName(day)))
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    private var fill: Color {
        if day.isToday { return Color.cyan }
        return selected ? .white : .white.opacity(0.28)
    }
}

/// Seven days spread edge to edge (the web's `justify-between`), each
/// day's target reaching half the gap to its neighbours, so a tap between
/// two bars lands on the nearer day and neighbours never overlap
private struct WeekRow: Layout {
    let dayWidth: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        CGSize(width: proposal.width ?? dayWidth * CGFloat(subviews.count), height: proposal.height ?? 66)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard subviews.count > 1 else { return }
        let pitch = (bounds.width - dayWidth) / CGFloat(subviews.count - 1)
        let reach = max(dayWidth, pitch)
        for (index, subview) in subviews.enumerated() {
            let centre = bounds.minX + dayWidth / 2 + CGFloat(index) * pitch
            subview.place(
                at: CGPoint(x: centre, y: bounds.minY),
                anchor: .top,
                proposal: ProposedViewSize(width: reach, height: bounds.height)
            )
        }
    }
}
