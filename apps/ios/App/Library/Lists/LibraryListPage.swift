import Core
import SwiftUI

/// One shelf as a screen of its own (`X-list-*`): its large title and count,
/// the active filter under it, and the shelf's grid. Its controls are plain
/// system toolbar items, so the Duo moves them to its vertical bar: Filter
/// (one sheet of Find, Status on Watching, and Sort), Select, and in select
/// mode Done (`LibraryShelfToolbar`); the bulk bar is pinned at the page's
/// foot. Each tile's ⋯ opens the Remote.
struct LibraryListPage: View {
    let destination: LibraryDestination
    @Bindable var session: ProfileSession

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.kitWide) private var kitWide
    @Environment(\.legibilityWeight) private var legibility
    @State private var controls: ProfileLibraryControls
    @FocusState private var findFocused: Bool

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

        ScrollView {
            VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : Spacing.s16) {
                header(current)
                    .padding(.horizontal, Spacing.page)

                ProfileLibraryView(
                    session: session,
                    controls: controls,
                    chrome: .systemToolbar,
                    shelf: shelf,
                    toast: presenter.toast,
                    onOpenStatus: { presenter.open(.libraryFilter) },
                    onOpenRemote: { tile, frame in
                        presenter.openRemote(
                            seriesID: tile.id,
                            title: tile.title,
                            poster: tile.poster,
                            frame: frame,
                            model: model
                        )
                    },
                    findFocus: $findFocused
                )
            }
            .padding(.top, Spacing.s16)
            .padding(.bottom, Spacing.s64)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .scrollIndicators(.hidden)
        .libraryBulkBar(library: current, session: session, controls: controls, toast: presenter.toast)
        // Search's keyboard comes up over the page, never into it (DESIGN.md).
        .ignoresSafeArea(.keyboard)
        .scrollDismissesKeyboard(.interactively)
        .background(Color(.ground))
        .navigationTitle(destination.title)
        .toolbarTitleDisplayMode(.inline)
        .toolbar(removing: .title)
        .toolbar { toolbar(current) }
        .task(id: "\(session.username)/\(shelf)") {
            // Before the member is known the page draws its placeholders.
            guard !session.username.isEmpty else { return }
            if session.library?.shelf != shelf || session.libraryShelf != shelf {
                await session.selectShelf(shelf, model: model)
            } else if session.isStale(.library, model: model) {
                await session.loadLibrary(model: model)
            }
        }
        .refreshable { await session.loadLibrary(model: model, joining: false) }
    }

    private func header(_ library: ProfileLibrary?) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(destination.title)
                .kitFont(.display)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)

            if let library {
                // The web's sub-page count: `text-[14px] leading-5 text-white/60`.
                Text(LibraryListSummary.count(library.total))
                    .kitFont(.bodySm, lineHeight: 20)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))

                // Open wide has the room for the shelf's line, as the web's header.
                if kitWide, !library.description.isEmpty {
                    Text(library.description)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .padding(.top, Spacing.s4)
                }

                summary(library)
            } else {
                GhostLine(.meta, width: .points(80))
            }
        }
    }

    /// What the list shows (status on Watching, sort, Find), as the
    /// prototype's "All · Last watched"; it reopens the Filter sheet.
    private func summary(_ library: ProfileLibrary) -> some View {
        let text = LibraryListSummary.text(
            library,
            status: session.libraryFilter ?? library.filter,
            query: session.libraryQuery
        )
        return Button { presenter.open(.libraryFilter) } label: {
            HStack(spacing: Spacing.s4) {
                Text(text)
                    .lineLimit(1)
                GlyphIcon(glyph: .chevronDown15, size: 12)
                    .accessibilityHidden(true)
            }
            .kitFont(.meta, weight: .medium)
            .foregroundStyle(.white.opacity(0.6))
            .frame(minHeight: 44)
            .contentShape(.rect)
            .padding(.vertical, -Spacing.s12)
        }
        .buttonStyle(.plain)
        .padding(.top, Spacing.s8)
        .accessibilityLabel("Filter: \(text)")
    }

    /// Filter, Select and Done, each its own plain item with a glyph and a
    /// title, as Mail's, so iOS draws them as glass and the Duo moves them
    /// into its vertical bar by role (audit 10 Dec). All are there from the
    /// first frame: loading only disables them, and select mode swaps Select
    /// for Done with `.hidden()`, so nothing pops in when the shelf lands.
    /// Settings stays the menu column's gear.
    @ToolbarContentBuilder
    private func toolbar(_ library: ProfileLibrary?) -> some ToolbarContent {
        let bar = LibraryShelfToolbar(
            isLoading: library == nil,
            isSelecting: controls.isSelecting,
            isOwner: library?.isOwner ?? true,
            canSelect: library.map { $0.bulkAction != nil && !$0.items.isEmpty } ?? false
        )
        let bold = legibility == .bold

        ToolbarItem(placement: bar.filter.role.placement) {
            LibraryFilterButton { presenter.open(.libraryFilter) }
                .disabled(!bar.filter.isEnabled)
        }
        .visibilityPriority(bar.filter.priority)
        .hidden(bar.filter.isHidden)

        ToolbarItem(placement: bar.select.role.placement) {
            Button { controls.isSelecting = true } label: {
                Label("Select", glyph: .complete22, bold: bold)
            }
            .disabled(!bar.select.isEnabled)
        }
        .visibilityPriority(bar.select.priority)
        .hidden(bar.select.isHidden)

        ToolbarItem(placement: bar.done.role.placement) {
            Button { controls.isSelecting = false } label: {
                Label("Done", glyph: .check22, bold: bold)
            }
        }
        .visibilityPriority(bar.done.priority)
        .hidden(bar.done.isHidden)
    }
}
