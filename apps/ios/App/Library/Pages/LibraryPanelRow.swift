import SwiftUI

/// A row of a page's side panel, in the hub sidebar's row style: the name,
/// a count, the picked one marked.
struct LibraryPanelRow: View {
    /// The hub menu's gap between rows.
    static let spacing: CGFloat = 6

    let title: String
    var count: Int?
    let selected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {
                Text(title)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .frame(maxWidth: .infinity, alignment: .leading)
                if let count {
                    Text(count.formatted())
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(count == 0 ? 0.4 : 0.6))
                }
            }
            .padding(.horizontal, Spacing.s12)
            .frame(minHeight: 44)
            .background(Color.white.opacity(selected ? 0.1 : 0), in: .rect(cornerRadius: 14))
            .contentShape(.rect(cornerRadius: 14))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

/// A group's heading in a side panel ("2026 · 412"), as the Filter sheet heads its sections.
struct LibraryPanelHeading: View {
    let title: String
    var count: Int?

    var body: some View {
        HStack {
            Text(title)
            Spacer(minLength: 0)
            if let count {
                Text(count.formatted())
                    .monospacedDigit()
            }
        }
        .kitFont(.overline)
        .foregroundStyle(.white.opacity(0.6))
        .padding(.horizontal, Spacing.s12)
        .padding(.top, Spacing.s12)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}
