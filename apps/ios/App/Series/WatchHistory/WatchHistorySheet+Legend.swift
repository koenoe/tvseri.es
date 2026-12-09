import Artwork
import Core
import SwiftUI

/// The chip legend and the never-ask note.
extension WatchHistorySheet {
    func legendBox(ground: Color) -> some View {
        let items: [(code: String, state: MarkChip.State, label: String, isNew: Bool)] = [
            ("E04", .open, "Not watched", false),
            ("E01", .watched, "Watched", false),
            ("E03", .undated, "Watched · don’t remember when", true),
            ("E05", .next, "Next up", false),
            ("E06", .skipped, "Skipped", true),
        ]
        let columns = pose == .closed
            ? [GridItem(.flexible(), alignment: .leading)]
            : [GridItem(.flexible(), alignment: .leading), GridItem(.flexible(), alignment: .leading)]

        return LazyVGrid(columns: columns, alignment: .leading, spacing: 10) {
            ForEach(items, id: \.code) { item in
                HStack(spacing: Spacing.s8) {
                    MarkChip(label: item.code, state: item.state, groundColor: ground, compact: true)
                        .frame(width: 56)
                    HStack(spacing: Spacing.s6) {
                        Text(item.label)
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                        if item.isNew {
                            Text("New")
                                .kitFont(.overline)
                                .foregroundStyle(.white.opacity(0.8))
                                .padding(.horizontal, Spacing.s6)
                                .frame(height: 18)
                                .background(.white.opacity(0.12), in: .capsule)
                        }
                    }
                }
            }
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12 + Spacing.s2)
        .background(.black.opacity(0.2), in: RoundedRectangle(cornerRadius: 14))
    }

    var neverAskNote: some View {
        HStack(spacing: Spacing.s8) {
            Text("Not asking about earlier episodes of \(spokenTitle)")
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
            Spacer(minLength: 0)
            Button("Ask again") {
                Task {
                    let plan = MarkPlan(commands: [.prefs(.init(neverAskBefore: false))])
                    guard await page.press(plan, toast: toast) else { return }
                    await loadHistory(force: true)
                }
            }
            .kitFont(.caption, weight: .medium)
            .foregroundStyle(.white.opacity(0.85))
            .padding(.horizontal, Spacing.s8)
            .frame(minWidth: 44, minHeight: 44)
            .contentShape(.rect)
            .buttonStyle(.plain)
        }
        .padding(.horizontal, Spacing.s20)
        .padding(.vertical, Spacing.s12 + Spacing.s2)
        .background(.white.opacity(0.03), in: RoundedRectangle(cornerRadius: 16))
    }
}
