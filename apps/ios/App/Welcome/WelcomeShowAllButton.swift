import SwiftUI

/// The services card's quiet centred `Show all N ⌄` / `Show fewer ⌃` link.
struct WelcomeShowAllButton: View {
    let showingAll: Bool
    let total: Int
    let onToggle: () -> Void

    var body: some View {
        Button(action: onToggle) {
            HStack(spacing: Spacing.s4) {
                Text(verbatim: showingAll ? String(localized: .showFewer) : String(localized: .showAllCount(total)))
                    .kitFont(.bodySm, weight: .medium)
                GlyphIcon(glyph: .chevronDown15, size: 13)
                    .rotationEffect(.degrees(showingAll ? 180 : 0))
                    .accessibilityHidden(true)
            }
            .foregroundStyle(.white.opacity(0.8))
            .padding(.vertical, Spacing.s4)
            .contentShape(Rectangle().inset(by: -Spacing.s12))
        }
        .buttonStyle(.plain)
        .frame(maxWidth: .infinity, alignment: .center)
        .padding(.top, Spacing.s4)
    }
}
