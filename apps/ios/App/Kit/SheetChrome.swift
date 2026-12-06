import SwiftUI

extension View {
    /// Every sheet's bar (DESIGN.md, Sheets): the inline title centred, as
    /// the boards draw it (iOS 27.2 leads it otherwise), and the bar kept
    /// across the top in every pose, never moved into the Duo's vertical
    /// toolbar open wide (the boards' Close and ‹ › sit top right and left).
    func sheetChrome() -> some View {
        modifier(SheetChrome())
    }
}

private struct SheetChrome: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 27.2, *) {
            content
                .toolbarTitleAlignment(.center)
                .toolbarVerticalBehavior(.disabled)
        } else {
            content
                .toolbarVerticalBehavior(.disabled)
        }
    }
}
