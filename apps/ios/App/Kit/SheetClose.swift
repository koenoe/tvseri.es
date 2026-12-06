import SwiftUI

/// Every sheet's Close (TOKENS.md §7, Sheets): a 30 pt glass circle with a
/// 13 pt semibold xmark at the trailing top corner, a 44 pt target, its own
/// item so the system never merges it into a shared capsule.
struct SheetClose: ToolbarContent {
    let action: () -> Void

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            Button(action: action) {
                Image(systemName: "xmark")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(.primary)
                    .frame(width: 30, height: 30)
                    .glassEffect(.regular.interactive(), in: .circle)
                    .frame(width: 44, height: 44)
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(.close))
        }
        .sharedBackgroundVisibility(.hidden)
    }
}
