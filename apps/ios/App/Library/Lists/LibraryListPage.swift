import Core
import SwiftUI

/// One shelf as a screen of its own (`X-list-*`): its large title and count,
/// the active filter under it, and the shelf's grid. Its controls are plain
/// system toolbar items, so the Duo moves them to its vertical bar: Filter
/// (one sheet of Find, Status on Watching, and Sort), Select, and in select
/// mode Done (`LibraryShelfToolbar`); the bulk bar is pinned at the page's
/// foot. Each tile's ⋯ opens the Remote. On a member's Library the shelf
/// is theirs: no Select or bulk bar from the first frame (the web's visitor
/// shelf has none), the Filter sheet adds their New to you / You both lens,
/// and each tile keeps the viewer's own marks (the relation and its +).
struct LibraryListPage: View {
    let destination: LibraryDestination
    @Bindable var session: ProfileSession

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.kitWide) private var kitWide
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.libraryIsOwner) private var isOwner
    @State private var controls: ProfileLibraryControls

    /// `controls`: a test's own, to draw the page in select mode.
    init(destination: LibraryDestination, session: ProfileSession, controls: ProfileLibraryControls = ProfileLibraryControls()) {
        self.destination = destination
        self.session = session
        _controls = State(initialValue: controls)
    }

    var body: some View {
        let shelf = destination.shelf ?? .watching
        // The session holds one shelf: until this one's answer lands, the
        // last shelf's tiles mustn't show under this title.
        let current = session.library.flatMap { $0.shelf == shelf ? $0 : nil }

        LibraryPageHost(session: session, section: .library, shelf: shelf) {
            VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : Spacing.s16) {
                LibraryPageTitle(
                    title: destination.title(isOwner: isOwner),
                    summary: current.map { LibraryListSummary.count($0.total) },
                    ghostWidth: 80
                ) {
                    details(current)
                }

                ProfileLibraryView(
                    session: session,
                    controls: controls,
                    shelf: shelf,
                    toast: presenter.toast,
                    onOpenRemote: { tile, frame in
                        presenter.openRemote(SeriesMenuTile(id: tile.id, title: tile.title, poster: tile.poster), frame: frame, model: model)
                    }
                )
            }
        }
        .libraryBulkBar(library: current, session: session, controls: controls, toast: presenter.toast)
        // Search's keyboard comes up over the page and its bulk bar, never
        // into them (DESIGN.md).
        .ignoresSafeArea(.keyboard)
        .scrollDismissesKeyboard(.interactively)
        .libraryNavigationTitle(destination.title(isOwner: isOwner))
        .tabToolbar { toolbar(current) }
        .refreshable { await session.loadLibrary(model: model, joining: false) }
    }

    /// Under the count: the shelf's own line open wide, where there's room
    /// for it (the web's header), and what the list shows. Until the answer
    /// lands each holds its own line box, so the grid never moves.
    @ViewBuilder
    private func details(_ library: ProfileLibrary?) -> some View {
        if let library {
            if kitWide, !library.description.isEmpty {
                Text(library.description)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.top, Spacing.s4)
            }
            summary(library)
        } else {
            if kitWide {
                GhostLine(.meta, width: .fraction(0.6))
                    .padding(.top, Spacing.s4)
            }
            GhostLine(.meta, weight: .medium, width: .points(140))
                .padding(.top, Spacing.s8)
        }
    }

    /// What the list shows (a member's lens, status on Watching, sort,
    /// Find), as the prototype's "All · Last watched": a read-out only, the
    /// toolbar's Filter being the one way to change it (owner, 10 Dec: no
    /// doubled sort or filter controls).
    private func summary(_ library: ProfileLibrary) -> some View {
        let text = LibraryListSummary.text(
            library,
            status: session.libraryFilter ?? library.filter,
            query: session.libraryQuery
        )
        return Text(text)
            .lineLimit(1)
            .kitFont(.meta, weight: .medium)
            .foregroundStyle(.white.opacity(0.6))
            .padding(.top, Spacing.s8)
            .accessibilityLabel("Showing \(text)")
    }

    /// Filter, Select and Done, each its own plain item with a glyph and a
    /// title, as Mail's, so iOS draws them as glass and the Duo moves them
    /// into its vertical bar by role (audit 10 Dec). All are there from the
    /// first frame: loading only disables them, and select mode swaps Select
    /// for Done with `.hidden()`, so nothing pops in when the shelf lands.
    /// Settings stays the menu's own bar item.
    @ToolbarContentBuilder
    private func toolbar(_ library: ProfileLibrary?) -> some ToolbarContent {
        let bar = LibraryShelfToolbar(
            isLoading: library == nil,
            isSelecting: controls.isSelecting,
            // Known before the answer, so a member's first frame has no Select.
            isOwner: library?.isOwner ?? isOwner,
            canSelect: library.map { $0.bulkAction != nil && !$0.items.isEmpty } ?? false
        )
        let bold = legibility == .bold

        LibraryFilterToolbarItem(isEnabled: bar.filter.isEnabled, isHidden: bar.filter.isHidden) {
            presenter.open(.libraryFilter)
        }

        ToolbarItem(placement: bar.select.role.placement) {
            Button { controls.isSelecting = true } label: {
                Label("Select", glyph: .complete22, bold: bold)
            }
            .disabled(!bar.select.isEnabled)
        }
        .visibilityPriority(bar.select.priority)
        .tabHidden(bar.select.isHidden)

        ToolbarItem(placement: bar.done.role.placement) {
            Button { controls.isSelecting = false } label: {
                Label("Done", glyph: .check22, bold: bold)
            }
        }
        .visibilityPriority(bar.done.priority)
        .tabHidden(bar.done.isHidden)
    }
}
