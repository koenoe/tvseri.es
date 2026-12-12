import Core
import SwiftUI

/// Closed, your menu sliding over the page: the same card as held tall and
/// open wide, with a bar of its own holding the menu button and Settings
/// (owner, 11 Dec: one look in every pose). The shell draws it over the tab
/// view (`ShellView`), not inside the Library's tab: there the tab bar's
/// trailing inset (84 pt for the Duo's vertical bar) reached the stack
/// whole, though the card is clear of the bar, and its bar and rows ended
/// 84 pt short of the card (owner on the Duo, 11 Dec). The page's dim stays
/// with the page (`OwnerLibrary`).
struct LibraryClosedMenu: View {
    let navigation: LibraryNavigation

    @Environment(AppModel.self) private var model

    var body: some View {
        let session = model.ownerProfile
        NavigationStack {
            LibraryMenu(session: session, facts: LibraryMenuFacts(counts: session.library?.counts))
                .navigationTitle(Text(.tabLibrary))
                .toolbarTitleDisplayMode(.inline)
                .toolbar(removing: .title)
                .tabToolbar {
                    LibraryPanelButton.item()
                    LibrarySettingsItem()
                }
                .containerBackground(.clear, for: .navigation)
                .scrollEdgeEffectHidden(true, for: .top)
                .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
        }
        .environment(navigation)
        .environment(\.libraryIsOwner, true)
        .environment(\.horizontalSizeClass, .compact)
    }
}

extension EnvironmentValues {
    /// Whether the shell draws your closed menu over its tab view; the
    /// Library shown alone (a window test, a preview) draws it itself.
    @Entry var libraryClosedMenuInShell = false
}

extension View {
    /// The layer for your closed menu (`LibraryClosedMenu`) while the
    /// Library is on show, signed in and closed: the shell's over its tab
    /// view, or the Library's own when it is shown alone.
    func libraryClosedMenu(_ navigation: LibraryNavigation, onShow: Bool) -> some View {
        modifier(LibraryClosedMenuLayer(navigation: navigation, onShow: onShow))
    }
}

private struct LibraryClosedMenuLayer: ViewModifier {
    let navigation: LibraryNavigation
    let onShow: Bool

    @Environment(AppModel.self) private var model

    func body(content: Content) -> some View {
        let isOpen = Binding(
            get: { onShow && model.phase == .signedIn && navigation.isClosedMenuOverPage },
            set: { navigation.isClosedMenuOverPage = $0 }
        )
        content.libraryMenuPanel(isOpen: isOpen, width: LibrarySidebarSurface.systemSidebarWidth) {
            LibraryClosedMenu(navigation: navigation)
        }
    }
}
