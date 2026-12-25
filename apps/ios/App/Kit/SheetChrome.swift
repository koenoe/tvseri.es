import SwiftUI

extension View {
    /// Every sheet's bar (DESIGN.md, Sheets): what scrolls under it blurs
    /// away, as under the Library's (left to the system, a bar with a title
    /// gets a solid band with a line under it), the inline title centred, as
    /// the boards draw it (iOS 27.2 leads it otherwise), and the bar kept
    /// across the top in every pose: on the outer display the system turns a
    /// sheet's bar vertical by default, which a Close-only sheet shouldn't be
    /// (Follows: Apple, Preparing your app for iPhone Duo, "Sheets").
    ///
    /// `fullScreen`: a cover over the whole outer display (Connect's
    /// sign-in) leaves the vertical bar to the system there. Turned off, its
    /// bar packed Close, the title and Done at the leading side and cut the
    /// title off; the system's own puts the bottom bar's items in the
    /// display's vertical bar and centres the title beside it. A sheet
    /// placed at the leading edge keeps it off: on, its title moved off
    /// centre and it grew 41 pt (measured 17 Dec). Its bar keeps the band:
    /// what scrolls under it is a website, in colours of its own.
    func sheetChrome(fullScreen: Bool = false) -> some View {
        modifier(SheetChrome(fullScreen: fullScreen))
    }

    /// The bar of a sheet with a title and Close alone.
    func sheetChrome(_ title: Text, onClose: @escaping () -> Void) -> some View {
        navigationTitle(title)
            .toolbarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar { SheetClose(action: onClose) }
    }

    /// A partial sheet: its grabber, and its place on the leading edge when
    /// the Duo is closed so the right vertical tab bar remains clear, matching
    /// `Overlays · Panels`; an iPhone with its bar at the foot keeps the
    /// system's place.
    func duoSheetPlacement() -> some View {
        modifier(DuoSheetPlacement())
    }
}

private struct DuoSheetPlacement: ViewModifier {
    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop

    private var besideBar: Bool {
        pose == .closed && !pose.tabBarAtFoot(windowSafeTop: windowSafeTop)
    }

    func body(content: Content) -> some View {
        content
            .presentationDragIndicator(.visible)
            .presentationPlacement(besideBar ? .leading : .automatic)
    }
}

private struct SheetChrome: ViewModifier {
    let fullScreen: Bool

    @Environment(\.pose) private var pose

    func body(content: Content) -> some View {
        if #available(iOS 27.2, *) {
            verticalBar(content.toolbarTitleAlignment(.center))
        } else {
            verticalBar(content)
        }
    }

    @ViewBuilder
    private func verticalBar(_ content: some View) -> some View {
        let content = content.scrollEdgeEffectStyle(fullScreen ? .automatic : .soft, for: .top)
        if fullScreen, pose == .closed {
            content
        } else {
            content.toolbarVerticalBehavior(.disabled)
        }
    }
}
