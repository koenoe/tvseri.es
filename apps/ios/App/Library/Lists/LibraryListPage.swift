import Core
import SwiftUI

/// One shelf as a screen of its own (`X-list-*`): its large title and count,
/// the active filter under it, and the shelf's grid. Its two controls sit in
/// the system toolbar as one group, so the Duo moves them to its vertical
/// bar: Filter (one sheet of Find, Status on Watching, and Sort) and ⋯
/// (Select for the bulk bar, Settings). Each tile's ⋯ opens the Remote.
struct LibraryListPage: View {
    let destination: LibraryDestination
    @Bindable var session: ProfileSession

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.kitWide) private var kitWide
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.openLibrarySettings) private var openSettings
    @State private var controls = ProfileLibraryControls()
    @FocusState private var findFocused: Bool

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
                Text(LibraryListSummary.count(library.total))
                    .kitFont(.meta)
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

    /// Plain system items in one group, as Mail's: Filter and ⋯ (Select,
    /// then Settings), so iOS draws one glass group and the Duo moves it,
    /// glyph and label, into its vertical bar. Select mode swaps ⋯ for Done.
    @ToolbarContentBuilder
    private func toolbar(_ library: ProfileLibrary?) -> some ToolbarContent {
        if let library {
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button { presenter.open(.libraryFilter) } label: {
                    Label("Filter", systemImage: "line.3.horizontal.decrease")
                }
                if controls.isSelecting {
                    Button("Done") { controls.isSelecting = false }
                } else {
                    Menu {
                        if library.isOwner, library.bulkAction != nil, !library.items.isEmpty {
                            Section {
                                Button { controls.isSelecting = true } label: {
                                    Label {
                                        Text("Select")
                                    } icon: {
                                        Glyph.complete16.systemImage(bold: legibility == .bold)
                                    }
                                }
                            }
                        }
                        Section {
                            Button(action: openSettings) {
                                Label(.settings, glyph: .settings22, bold: legibility == .bold)
                            }
                        }
                    } label: {
                        Label("More", systemImage: "ellipsis")
                    }
                }
            }
        }
    }
}
