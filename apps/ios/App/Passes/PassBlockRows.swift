import SwiftUI

/// The rows in one block, a hairline between each two
struct PassBlockRows<Content: View>: View {
    @ViewBuilder let content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Group(subviews: content()) { rows in
                ForEach(rows) { row in
                    row.overlay(alignment: .top) {
                        if row.id != rows.first?.id {
                            Color.white.opacity(0.08).frame(height: 1).accessibilityHidden(true)
                        }
                    }
                }
            }
        }
    }
}

/// A block's row that folds its rest open under it, in place
struct PassFoldRow<Content: View>: View {
    let title: String
    let line: String
    /// What it says aloud in place of its title and line
    var spoken: String?
    @Binding var open: Bool
    @ViewBuilder let content: () -> Content

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button { open.toggle() } label: {
                HStack(spacing: Spacing.s16) {
                    PassPageRow(title: title, line: line)
                    PassFoldChevron(open: open)
                }
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(verbatim: spoken ?? "\(title), \(line)"))
            .accessibilityValue(Text(verbatim: open ? "Expanded" : "Collapsed"))
            FoldAway(shown: open) {
                content().padding(.bottom, Spacing.s12)
            }
        }
        .animation(reduceMotion ? nil : PassMotion.block, value: open)
    }
}

/// Down; up while what it opens is open
struct PassFoldChevron: View {
    let open: Bool

    var body: some View {
        GlyphIcon(glyph: .chevronDown16, size: 16)
            .rotationEffect(.degrees(open ? 180 : 0))
            .foregroundStyle(.white.opacity(0.8))
            .accessibilityHidden(true)
    }
}

/// Disconnect, its block's last row: the label in danger over what it
/// means; its confirmation asks before anything goes
struct PassDisconnectRow: View {
    let label: String
    let message: String
    let action: () -> Void

    var body: some View {
        Button(role: .destructive, action: action) {
            PassPageRow(title: label, line: message, titleColour: Color(.danger))
                .contentShape(.rect)
        }
        .buttonStyle(PassPress(scale: 0.98))
        .accessibilityLabel(Text(verbatim: label))
        .accessibilityHint(Text(verbatim: message))
    }
}

/// "Show more" at a block's foot, its whole width
struct PassShowMore: View {
    let label: String
    var waiting = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(verbatim: label)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity, minHeight: 44)
                .background(.white.opacity(0.1), in: .capsule)
                .contentShape(.capsule)
        }
        .buttonStyle(PassPress(scale: 0.98))
        .disabled(waiting)
        .opacity(waiting ? 0.5 : 1)
    }
}
