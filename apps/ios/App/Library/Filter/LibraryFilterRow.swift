import Core
import SwiftUI

/// One choice in a filter sheet (the web's `PickRows`): a glyph, the name,
/// a count, white when picked.
struct LibraryFilterRow: View {
    let title: String
    var count: Int?
    var glyph: Glyph?
    let selected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Group {
                    if let glyph {
                        GlyphIcon(glyph: glyph, size: 16)
                    }
                }
                .foregroundStyle(selected ? Color.ink : .white.opacity(0.75))
                .frame(width: 20)
                .accessibilityHidden(true)

                Text(title)
                    .kitFont(.body, weight: selected ? .semibold : .regular)
                    .foregroundStyle(selected ? Color.ink : .white)
                    .lineLimit(1)

                Spacer(minLength: 0)

                if let count {
                    Text(count.grouped)
                        .kitFont(.bodySm)
                        .monospacedDigit()
                        .foregroundStyle(selected ? Color.ink.opacity(0.6) : .white.opacity(0.6))
                }
            }
            .padding(.horizontal, Spacing.s12)
            .frame(minHeight: 44)
            .background(selected ? Color.white : .clear, in: .rect(cornerRadius: 10))
            .contentShape(.rect(cornerRadius: 10))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}
