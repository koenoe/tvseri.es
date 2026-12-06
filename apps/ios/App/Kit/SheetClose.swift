import Foundation
import SwiftUI

/// Every sheet's Close (TOKENS.md §7, Sheets): a 30 pt glass circle with a
/// 13 pt semibold xmark at the trailing top corner, a 44 pt target, its own
/// item so the system never merges it into a shared capsule.
struct SheetClose: ToolbarContent {
    let action: () -> Void

    /// Trailing, as the boards draw it (owner, 6 Dec). Apple's custom Close
    /// is a `.cancellationAction` item, which the system places itself: the
    /// one line to change if the owner picks Apple's placement.
    static var placement: ToolbarItemPlacement {
        #if DEBUG
        // `-TVSCloseCancellation`: Apple's placement, for the owner to compare.
        if ProcessInfo.processInfo.arguments.contains("-TVSCloseCancellation") { return .cancellationAction }
        #endif
        return .topBarTrailing
    }

    var body: some ToolbarContent {
        ToolbarItem(placement: Self.placement) {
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
