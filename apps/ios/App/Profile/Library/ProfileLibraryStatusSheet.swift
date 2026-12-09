import Core
import SwiftUI

/// Web `WatchingStatusSheet` (`PickSheet` + `PickRows`): native `.sheet` filter
/// picker for `All`, `Waiting to binge`, and `Snoozed` on the Watching shelf.
struct ProfileLibraryStatusSheet: View {
    let filters: ProfileLibrary.WatchingFilters
    let active: ProfileLibrary.WatchingFilter?
    var onPick: (ProfileLibrary.WatchingFilter?) -> Void
    var onClose: () -> Void

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    pickRow(
                        title: "All",
                        count: filters.all,
                        glyph: .eye16,
                        selected: active == nil
                    ) {
                        onPick(nil)
                    }

                    if filters.waiting > 0 {
                        pickRow(
                            title: "Waiting to binge",
                            count: filters.waiting,
                            glyph: .binge13,
                            selected: active == .waitingToBinge
                        ) {
                            onPick(.waitingToBinge)
                        }
                    }

                    if filters.snoozed > 0 {
                        pickRow(
                            title: "Snoozed",
                            count: filters.snoozed,
                            glyph: .pauseCircle16,
                            selected: active == .snoozed
                        ) {
                            onPick(.snoozed)
                        }
                    }
                }
                .padding(.horizontal, Spacing.s16)
                .padding(.vertical, Spacing.s12)
            }
            .scrollIndicators(.hidden)
            .background(Color(.groundDeep))
            .containerBackground(.clear, for: .navigation)
            .navigationTitle("Status")
            .navigationBarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                SheetClose(action: onClose)
            }
        }
        .presentationDetents([.height(260), .medium])
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
    }

    private func pickRow(
        title: String,
        count: Int,
        glyph: Glyph,
        selected: Bool,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                GlyphIcon(glyph: glyph, size: 16)
                    .foregroundStyle(selected ? Color.ink : .white.opacity(0.75))
                    .frame(width: 20)
                    .accessibilityHidden(true)

                Text(title)
                    .kitFont(.body, weight: selected ? .semibold : .regular)
                    .foregroundStyle(selected ? Color.ink : .white)
                    .lineLimit(1)

                Spacer(minLength: 0)

                Text(count.formatted())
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
