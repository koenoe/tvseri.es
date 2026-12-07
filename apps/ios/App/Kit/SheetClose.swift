import SwiftUI

/// Every sheet's Close (DESIGN.md, Sheets): a 30 pt glass circle with a 13
/// pt semibold xmark, a 44 pt target, its own item so the system never
/// merges it into a shared capsule. Placed by the system as the
/// `.cancellationAction` (owner, 7 Dec): Apple's HIG, Sheets, puts a
/// single-view sheet's dismiss on the leading edge of the top toolbar.
struct SheetClose: ToolbarContent {
    let action: () -> Void

    var body: some ToolbarContent {
        ToolbarItem(placement: .cancellationAction) {
            Button(action: action) {
                Image(systemName: "xmark")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(.primary)
            }
            .buttonStyle(.glassCircle(30))
            .accessibilityLabel(Text(.close))
        }
        .sharedBackgroundVisibility(.hidden)
    }
}
