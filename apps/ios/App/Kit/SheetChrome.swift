import SwiftUI

extension View {
    /// Every sheet's bar (DESIGN.md, Sheets): the inline title centred, as
    /// the boards draw it (iOS 27.2 leads it otherwise), and the bar kept
    /// across the top in every pose: on the outer display the system turns a
    /// sheet's bar vertical by default, which a Close-only sheet shouldn't be
    /// (Follows: Apple, Preparing your app for iPhone Duo, "Sheets").
    func sheetChrome() -> some View {
        modifier(SheetChrome())
    }

    /// Places partial sheets on the leading edge when the Duo is closed so the
    /// right vertical tab bar remains clear, matching `Overlays · Panels`.
    func duoSheetPlacement() -> some View {
        modifier(DuoSheetPlacement())
    }
}

private struct DuoSheetPlacement: ViewModifier {
    @Environment(\.pose) private var pose

    func body(content: Content) -> some View {
        if #available(iOS 27.0, *) {
            content.presentationPlacement(pose == .closed ? .leading : .automatic)
        } else {
            content
        }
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
