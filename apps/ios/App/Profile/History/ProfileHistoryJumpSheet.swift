import Core
import SwiftUI

/// Web `JumpSheet` + `JumpList`: native `.sheet` with cyan `"This week"` row
/// (`h: 56 r-14`), expandable Year accordions, and indented Month jump links.
struct ProfileHistoryJumpSheet: View {
    let jump: ProfileHistory.Jump
    let activeMonth: String?
    let isOwner: Bool
    var onJumpLatest: () -> Void
    var onSelectMonth: (String) -> Void
    var onClose: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var openYear: Int?

    init(
        jump: ProfileHistory.Jump,
        activeMonth: String?,
        isOwner: Bool,
        onJumpLatest: @escaping () -> Void,
        onSelectMonth: @escaping (String) -> Void,
        onClose: @escaping () -> Void
    ) {
        self.jump = jump
        self.activeMonth = activeMonth
        self.isOwner = isOwner
        self.onJumpLatest = onJumpLatest
        self.onSelectMonth = onSelectMonth
        self.onClose = onClose
        let initialYear = activeMonth.flatMap { Int($0.prefix(4)) } ?? jump.years.first?.year
        self._openYear = State(initialValue: initialYear)
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    if isOwner, let thisWeek = jump.thisWeek, thisWeek.count > 0 {
                        thisWeekButton(thisWeek)
                            .padding(.bottom, Spacing.s12)
                    }

                    ForEach(jump.years) { yearGroup in
                        yearSection(yearGroup)
                    }
                }
                .padding(.horizontal, Spacing.s16)
                .padding(.vertical, Spacing.s12)
            }
            .scrollIndicators(.hidden)
            .background(Color(.groundDeep))
            .containerBackground(.clear, for: .navigation)
            .navigationTitle("Jump to")
            .navigationBarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                SheetClose(action: onClose)
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
    }

    private func thisWeekButton(_ thisWeek: ProfileHistory.ThisWeek) -> some View {
        let shape = RoundedRectangle(cornerRadius: 14)
        return Button(action: onJumpLatest) {
            HStack(spacing: Spacing.s12) {
                GlyphIcon(glyph: .calendar22, size: 16)
                    .foregroundStyle(Color.cyan)
                    .accessibilityHidden(true)

                Text("This week")
                    .kitFont(.body, weight: .semibold)
                    .foregroundStyle(.white)

                Spacer(minLength: 0)

                Text(thisWeek.count.formatted())
                    .kitFont(.bodySm, weight: .medium)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
            }
            .padding(.horizontal, Spacing.s16)
            .frame(height: 56)
            .background(Color.cyan.opacity(0.07), in: shape)
            .overlay {
                shape.strokeBorder(Color.cyan.opacity(0.18), lineWidth: 1)
            }
            .contentShape(shape)
        }
        .buttonStyle(.plain)
    }

    private func yearSection(_ yearGroup: ProfileHistory.JumpYear) -> some View {
        let expanded = openYear == yearGroup.year

        return VStack(alignment: .leading, spacing: 2) {
            Button {
                withAnimation(reduceMotion ? nil : .snappy(duration: 0.22)) {
                    openYear = expanded ? nil : yearGroup.year
                }
            } label: {
                HStack(spacing: 10) {
                    GlyphIcon(glyph: .chevronRight16, size: 16)
                        .foregroundStyle(.white.opacity(0.5))
                        .rotationEffect(.degrees(expanded ? 90 : 0))
                        .accessibilityHidden(true)

                    Text(String(yearGroup.year))
                        .kitFont(.body, weight: expanded ? .semibold : .medium)
                        .foregroundStyle(expanded ? .white : .white.opacity(0.8))

                    Spacer(minLength: 0)

                    Text(yearGroup.count.formatted())
                        .kitFont(.bodySm)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                }
                .padding(.horizontal, Spacing.s12)
                .frame(minHeight: 44)
                .contentShape(.rect(cornerRadius: 8))
            }
            .buttonStyle(.plain)

            if expanded {
                VStack(alignment: .leading, spacing: 2) {
                    ForEach(yearGroup.months) { month in
                        let selected = activeMonth == month.key
                        Button {
                            onSelectMonth(month.key)
                        } label: {
                            HStack(spacing: Spacing.s8) {
                                Text(month.shortLabel.isEmpty ? month.label : month.shortLabel)
                                    .kitFont(.body, weight: selected ? .semibold : .regular)
                                    .foregroundStyle(selected ? Color.ink : .white.opacity(0.8))

                                Spacer(minLength: 0)

                                Text(month.count.formatted())
                                    .kitFont(.bodySm)
                                    .monospacedDigit()
                                    .foregroundStyle(selected ? Color.ink.opacity(0.6) : .white.opacity(0.6))
                            }
                            .padding(.horizontal, Spacing.s12)
                            .frame(minHeight: 44)
                            .background(selected ? Color.white : .clear, in: .rect(cornerRadius: 8))
                            .contentShape(.rect(cornerRadius: 8))
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.leading, Spacing.s24)
            }
        }
    }
}
