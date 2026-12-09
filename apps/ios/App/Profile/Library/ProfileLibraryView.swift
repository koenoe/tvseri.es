import AuthenticationServices
import Core
import SwiftUI

/// Profile Library screen (`ShelfPage` + `LibraryView`): horizontal shelf chips,
/// responsive toolbar (`SortMenu`, `FindField`, `Status` sheet, visitor filter chips,
/// owner `Select`), Duo `3 / 4 / 4` poster grid, A–Z jump rail, pagination, and bulk bar.
struct ProfileLibraryView: View {
    /// Where the shelf's controls live: the member's profile draws the chips
    /// and its own toolbar; the Library's list screens put them in the system
    /// toolbar, so the grid starts at once.
    enum Chrome {
        case inPage
        case systemToolbar
    }

    @Bindable var session: ProfileSession
    @Bindable var controls: ProfileLibraryControls
    var chrome = Chrome.inPage
    /// The Library's list screens: the shelf this screen shows. Until its
    /// answer lands another shelf's tiles never show; the ghost grid takes
    /// this shelf's last-known size instead.
    var shelf: ProfileLibrary.Shelf?
    let toast: ToastCenter
    var onOpenStatus: () -> Void = {}
    var onOpenRemote: (ProfileLibrary.Tile, CGRect) -> Void = { _, _ in }
    var findFocus: FocusState<Bool>.Binding

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    @State private var queryTask: Task<Void, Never>?

    private var placeholder: ProfileLibrary {
        let owner = session.isOwnProfile(model: model)
        guard let shelf else { return .placeholder(owner: owner) }
        // The counts the last answer carried (any shelf's answer has them all).
        return .placeholder(owner: owner, shelf: shelf, lastKnownCount: session.library?.counts?.count(for: shelf))
    }

    static func columnCount(for pose: Pose) -> Int {
        switch pose {
        case .closed: 3
        case .tall: 4
        case .wide: 4
        }
    }

    var body: some View {
        let current = session.library.flatMap { shelf == nil || $0.shelf == shelf ? $0 : nil }
        if current == nil, session.libraryError != nil, !session.loadingLibrary {
            RetryLine(message: "Library didn’t load.") {
                Task { await session.loadLibrary(model: model) }
            }
            .padding(.horizontal, Spacing.page)
        } else {
            // One tree: the real chips, toolbar and tiles on a placeholder
            // answer until the library lands. Each block pulses itself.
            let loading = current == nil
            let library = current ?? placeholder
            content(library, loading: loading)
                .placeholderPage(loading)
                .snapshotFramePrefix(loading ? "placeholder-" : "")
        }
    }

    private func content(_ library: ProfileLibrary, loading: Bool) -> some View {
        VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : Spacing.s16) {
            if chrome == .inPage {
                ProfileLibraryShelfChips(
                    counts: library.counts,
                    activeShelf: session.libraryShelf ?? library.shelf
                ) { shelf in
                    controls.reset()
                    session.libraryShelf = shelf
                    Task { await session.selectShelf(shelf, model: model) }
                }
                .ghostPulse(loading)
                .recordsSnapshotFrame("library-shelves")
            }

            VStack(alignment: .leading, spacing: kitWide ? 28 : Spacing.s20) {
                if chrome == .inPage {
                    ProfileLibraryToolbar(
                        library: library,
                        activeFilter: session.libraryFilter ?? library.filter,
                        query: $session.libraryQuery,
                        isFindOpen: $controls.isFindOpen,
                        isSelecting: $controls.isSelecting,
                        findFocus: findFocus,
                        onOpenStatus: onOpenStatus,
                        onSelectSort: { sort in
                            Task { await session.loadLibrary(model: model, sort: sort) }
                        },
                        onToggleWithFilter: { tapped in
                            let clearing = library.withFilter == tapped
                            Task {
                                await session.loadLibrary(
                                    model: model,
                                    withFilter: clearing ? nil : tapped,
                                    clearWithFilter: clearing
                                )
                            }
                        },
                        onSubmitQuery: { next in
                            queryTask?.cancel()
                            Task { await session.loadLibrary(model: model, q: next) }
                        }
                    )
                    .ghostPulse(loading)
                    .recordsSnapshotFrame("library-toolbar")
                }

                if library.sort == "az", !library.letters.isEmpty {
                    azRail(letters: library.letters, active: library.fromLetter)
                }

                if library.before > 0, let earlier = library.earlierLabel {
                    DashedFoldPill(
                        title: earlier,
                        isLoading: session.loadingMoreLibrary
                    ) {
                        Task { await session.loadEarlierLibrary(model: model) }
                    }
                }

                if library.items.isEmpty {
                    let hasFilter = !library.q.isEmpty || library.filter != nil || library.withFilter != nil || library.fromLetter != nil
                    ProfileLibraryEmptyView(
                        empty: library.empty,
                        hasActiveFilter: hasFilter
                    ) {
                        session.libraryQuery = ""
                        session.libraryFilter = nil
                        Task {
                            await session.loadLibrary(
                                model: model,
                                q: "",
                                clearFilter: true,
                                clearLetter: true,
                                clearWithFilter: true
                            )
                        }
                    }
                } else {
                    tilesGrid(library)
                        .ghostPulse(loading)
                        .recordsSnapshotFrame("library-tiles")
                }

                if library.nextCursor != nil {
                    DashedFoldPill(
                        title: "Show more",
                        isLoading: session.loadingMoreLibrary
                    ) {
                        Task { await session.loadMoreLibrary(model: model) }
                    }
                }

                if controls.isSelecting,
                   let bulk = library.bulkAction,
                   (!controls.selection.isEmpty || kitWide) {
                    ProfileLibraryBulkBar(
                        selectedCount: controls.selection.count,
                        action: bulk,
                        isApplying: session.isApplyingBulk,
                        onApply: { applyBulk(bulk) },
                        onCancel: {
                            controls.isSelecting = false
                        }
                    )
                }
            }
        }
        .padding(.horizontal, Spacing.page)
        .onChange(of: session.libraryQuery) { _, next in
            queryTask?.cancel()
            queryTask = Task {
                try? await Task.sleep(for: .milliseconds(250))
                guard !Task.isCancelled else { return }
                await session.loadLibrary(model: model, q: next)
            }
        }
    }

    private func azRail(letters: [String], active: String?) -> some View {
        ScrollView(.horizontal) {
            HStack(spacing: Spacing.s6) {
                if let active {
                    Button {
                        Task { await session.loadLibrary(model: model, clearLetter: true) }
                    } label: {
                        Text("All")
                            .kitFont(.caption, weight: .semibold)
                            .foregroundStyle(.white.opacity(0.8))
                            .padding(.horizontal, Spacing.s8)
                            .frame(minHeight: 28)
                            .background(.white.opacity(0.08), in: .capsule)
                            .frame(minHeight: 44)
                            .contentShape(.rect)
                            .padding(.vertical, -Spacing.s8)
                    }
                    .buttonStyle(.plain)
                    .accessibilityHidden(active.isEmpty)
                }

                ForEach(letters, id: \.self) { letter in
                    let isSelected = active?.lowercased() == letter.lowercased()
                    Button {
                        Task {
                            await session.loadLibrary(
                                model: model,
                                fromLetter: isSelected ? nil : letter,
                                clearLetter: isSelected
                            )
                        }
                    } label: {
                        Text(letter.uppercased())
                            .kitFont(.caption, weight: .semibold)
                            .foregroundStyle(isSelected ? Color.ink : .white.opacity(0.75))
                            .frame(minWidth: 28, minHeight: 28)
                            .background(isSelected ? Color.white : .white.opacity(0.06), in: .rect(cornerRadius: 6))
                            .frame(minWidth: 32, minHeight: 44)
                            .contentShape(.rect)
                            .padding(.vertical, -Spacing.s8)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.vertical, Spacing.s8)
            .padding(.horizontal, Spacing.page)
        }
        .scrollIndicators(.hidden)
        .padding(.horizontal, -Spacing.page)
    }

    private func tilesGrid(_ library: ProfileLibrary) -> some View {
        let count = Self.columnCount(for: pose)
        let columns = Array(
            repeating: GridItem(.flexible(), spacing: kitWide ? Spacing.s16 : Spacing.s12, alignment: .top),
            count: count
        )
        let showHearts = library.shelf != .favourites

        return LazyVGrid(columns: columns, spacing: kitWide ? 28 : Spacing.s20) {
            ForEach(library.items) { tile in
                let adjusted = adjustedTile(tile)
                ProfileLibraryTile(
                    tile: adjusted,
                    isOwner: library.isOwner,
                    showHeart: showHearts,
                    isSelecting: controls.isSelecting,
                    isSelected: controls.selection.contains(tile.id),
                    onToggleSelect: {
                        if controls.selection.toggle(tile.id) == .capped {
                            toast.show(LibrarySelection.cappedMessage, isError: true)
                        }
                    },
                    onToggleWatchlist: { _ in
                        model.press(
                            .watchlist,
                            seriesID: tile.id,
                            fallback: tile.visitorRelation?.onWatchlist,
                            toast: toast,
                            signIn: webAuthenticationSession
                        )
                    },
                    onOpenRemote: { frame in
                        onOpenRemote(tile, frame)
                    }
                )
                .recordsSnapshotFrame(tile.id == library.items.first?.id ? "library-tile" : "")
            }
        }
    }

    /// The tile with the viewer's live watchlist state (`AppModel.listState`).
    private func adjustedTile(_ tile: ProfileLibrary.Tile) -> ProfileLibrary.Tile {
        guard var relation = tile.visitorRelation else { return tile }
        let live = model.listState(.watchlist, seriesID: tile.id, fallback: relation.onWatchlist).isOn
        guard let live, live != relation.onWatchlist else { return tile }
        relation.onWatchlist = live
        var copy = tile
        copy.visitorRelation = relation
        return copy
    }

    private func applyBulk(_ bulk: ProfileLibrary.BulkAction) {
        let ids = Array(controls.selection.ids)
        Task {
            let result = await session.applyBulk(action: bulk.kind, seriesIds: ids, model: model)
            if let result {
                controls.isSelecting = false
                toast.show("Updated \(result.updatedCount) series")
            } else {
                toast.show(MarkingCopy.errorMessage, isError: true)
            }
        }
    }
}
