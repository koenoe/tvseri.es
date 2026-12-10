import Core
import SwiftUI

/// Came from at the top of History's panel, as the web's desktop sidebar has
/// it over Jump to (`CameFromFold`): one row with the source shown and its
/// count that opens the list; filtered and shut it's white with ink, like a
/// picked month, with × to show everything.
struct LibraryHistoryCameFrom: View {
    let cameFrom: ProfileHistory.CameFrom
    let onPick: (ProfileWatchSource?) -> Void

    @State private var open = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let choices = cameFrom.choices
        let shown = choices.first(where: \.isActive) ?? choices[0]
        let filtered = shown.source != nil

        VStack(alignment: .leading, spacing: LibraryPanelRow.spacing) {
            LibraryHistoryPanelHeading(title: "Came from")
                .padding(.bottom, Spacing.s6)

            fold(shown: shown, filtered: filtered)

            if open {
                ForEach(choices) { choice in
                    LibraryPanelRow(title: choice.label, count: choice.count, selected: choice.isActive) {
                        open = false
                        onPick(choice.source)
                    }
                }
                if let unknownLine = cameFrom.unknownLine, !unknownLine.isEmpty {
                    Text(unknownLine)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .padding(.horizontal, Spacing.s12)
                }
            }
        }
        .animation(reduceMotion ? nil : .snappy(duration: 0.24), value: open)
        .recordsSnapshotFrame("history-panel-came-from")
    }

    private func fold(shown: ProfileHistory.CameFrom.Choice, filtered: Bool) -> some View {
        let picked = filtered && !open
        let shape = RoundedRectangle(cornerRadius: 14)
        return HStack(spacing: 0) {
            Button {
                open.toggle()
            } label: {
                HStack(spacing: 14) {
                    Text(shown.label)
                        .kitFont(.bodySm, weight: .medium)
                        .foregroundStyle(picked ? Color.ink : .white)
                        .lineLimit(1)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Text(shown.count.formatted())
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(picked ? Color.ink.opacity(0.6) : .white.opacity(0.6))
                    if !picked {
                        GlyphIcon(glyph: .chevronDown16, size: 14, weight: .medium)
                            .foregroundStyle(.white.opacity(0.6))
                            .rotationEffect(.degrees(open ? 180 : 0))
                            .accessibilityHidden(true)
                    }
                }
                .padding(Spacing.s12)
                .frame(minHeight: MenuRow.minHeight)
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Came from: \(shown.label)")
            .accessibilityValue(open ? "Expanded" : "Collapsed")

            if picked {
                Button {
                    onPick(nil)
                } label: {
                    GlyphIcon(glyph: .close16, size: 14)
                        .foregroundStyle(Color.ink.opacity(0.7))
                        .frame(width: 44, height: 44)
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Show everything")
            }
        }
        .background(picked ? Color.white : Color.white.opacity(0.05), in: shape)
    }
}
