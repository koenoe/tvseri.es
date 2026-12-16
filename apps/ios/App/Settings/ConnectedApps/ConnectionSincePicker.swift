import Core
import SwiftUI

/// "Sync since" (the web's `SinceDialog`): the quick days, then the month
/// to pick any day up to today. A tap applies.
struct ConnectionSincePicker: View {
    let scope: SinceScope
    let selected: Date
    let now: Date
    let onPick: (Date) -> Void
    /// The month's day, handed on at its start when the member picks one
    @State private var day: Date

    init(scope: SinceScope, selected: Date, now: Date, onPick: @escaping (Date) -> Void) {
        self.scope = scope
        self.selected = selected
        self.now = now
        self.onPick = onPick
        _day = State(initialValue: selected)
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
            }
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
            DatePicker(selection: $day, in: ...now, displayedComponents: .date) {
                Text(verbatim: scope.words.picker.title)
            }
            .datePickerStyle(.graphical)
            .tint(.white)
        }
        .padding(Spacing.s16)
        .frame(width: 340)
        .environment(\.colorScheme, .dark)
        .onChange(of: day) { _, picked in
            onPick(Calendar.current.startOfDay(for: picked))
        }
    }
}
