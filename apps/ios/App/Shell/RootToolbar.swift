import Core
import SwiftUI

/// The Search and Account circles on every tab's root: system items, so the
/// Duo's vertical bar takes them, split by a fixed spacer so each keeps its
/// own glass circle instead of merging into one capsule. Held tall they read
/// [Search] [Account], as the web's header; in the vertical bar Account comes
/// first, above Search (TOKENS.md §7). The bar lays items out leading first
/// in both, so the order flips with the bar.
struct RootToolbar: ToolbarContent {
    @Binding var sheet: ShellSheet?
    let transitions: Namespace.ID

    @Environment(\.toolbarVerticalEdge) private var verticalEdge
    @Environment(\.legibilityWeight) private var legibility

    var body: some ToolbarContent {
        if verticalEdge == nil {
            search
            ToolbarSpacer(.fixed, placement: .topBarTrailing)
            account
        } else {
            account
            ToolbarSpacer(.fixed, placement: .topBarTrailing)
            search
        }
    }

    private var search: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            Button { sheet = .search } label: {
                Label(.search, glyph: .search22, bold: legibility == .bold)
            }
        }
        // The search sheet zooms out of this circle, as the web's overlay
        // grows from its icon.
        .matchedTransitionSource(id: ShellSheet.search, in: transitions)
    }

    private var account: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            AccountCircle(sheet: $sheet)
        }
    }
}
