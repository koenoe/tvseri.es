import Core
import SwiftUI

/// Profile Library screen (`ShelfPage` + `LibraryView`): horizontal shelf chips,
/// responsive toolbar (`SortMenu`, `FindField`, `Status` sheet, visitor filter chips,
/// owner `Select`), Duo `3 / 4 / 4` poster grid, A–Z jump rail, pagination, and bulk bar.
struct ProfileLibraryView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter
    var onOpenRemote: (ProfileLibrary.Tile, CGRect) -> Void = { _, _ in }

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    @State private var isSelecting = false
    @State private var selectedIDs: Set<Int> = []
    @State private var watchlistOverrides: [Int: Bool] = [:]
    @State private var busyWatchlistIDs: Set<Int> = []
    @State private var isFindOpen = false
    @State private var statusSheetPresented = false
    @State private var queryTask: Task<Void, Never>?

    static func columnCount(for pose: Pose) -> Int {
        switch pose {
        case .closed: 3
        case .tall: 4
        case .wide: 4
        }
    }

    var body: some View {
        if let library = session.library {
            VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : Spacing.s16) {
                ProfileLibraryShelfChips(
                    counts: library.counts,
                    activeShelf: library.shelf
                ) { shelf in
                    isSelecting = false
                    selectedIDs.removeAll()
                    isFindOpen = false
                    Task { await session.selectShelf(shelf, model: model) }
                }

                VStack(alignment: .leading, spacing: kitWide ? 28 : Spacing.s20) {
                    ProfileLibraryToolbar(
                        library: library,
                        query: $session.libraryQuery,
                        isFindOpen: $isFindOpen,
                        isSelecting: $isSelecting,
                        onOpenStatus: { statusSheetPresented = true },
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
                    }

                    if library.nextCursor != nil {
                        DashedFoldPill(
                            title: "Show more",
                            isLoading: session.loadingMoreLibrary
                        ) {
                            Task { await session.loadMoreLibrary(model: model) }
                        }
                    }

                    if isSelecting,
                       let bulk = library.bulkAction,
                       (!selectedIDs.isEmpty || kitWide) {
                        ProfileLibraryBulkBar(
                            selectedCount: selectedIDs.count,
                            action: bulk,
                            isApplying: session.isApplyingBulk,
                            onApply: { applyBulk(bulk) },
                            onCancel: {
                                isSelecting = false
                                selectedIDs.removeAll()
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
            .onChange(of: isSelecting) { _, selecting in
                if !selecting {
                    selectedIDs.removeAll()
                }
            }
            .sheet(isPresented: $statusSheetPresented) {
                if let filters = session.library?.watchingFilters {
                    ProfileLibraryStatusSheet(
                        filters: filters,
                        active: session.library?.filter,
                        onPick: { nextFilter in
                            statusSheetPresented = false
                            Task {
                                await session.loadLibrary(
                                    model: model,
                                    filter: nextFilter,
                                    clearFilter: nextFilter == nil
                                )
                            }
                        },
                        onClose: { statusSheetPresented = false }
                    )
                }
            }
        } else if session.libraryError != nil {
            RetryLine(message: "Library didn’t load.") {
                Task { await session.loadLibrary(model: model) }
            }
            .padding(.horizontal, Spacing.page)
        } else {
            librarySkeleton
                .padding(.horizontal, Spacing.page)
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
                    isSelecting: isSelecting,
                    isSelected: selectedIDs.contains(tile.id),
                    onToggleSelect: {
                        if selectedIDs.contains(tile.id) {
                            selectedIDs.remove(tile.id)
                        } else {
                            selectedIDs.insert(tile.id)
                        }
                    },
                    onToggleWatchlist: { currentlyOn in
                        toggleVisitorWatchlist(tile, currentlyOn: currentlyOn)
                    },
                    onOpenRemote: { frame in
                        onOpenRemote(tile, frame)
                    }
                )
            }
        }
    }

    private func adjustedTile(_ tile: ProfileLibrary.Tile) -> ProfileLibrary.Tile {
        guard var relation = tile.visitorRelation,
              let override = watchlistOverrides[tile.id] else {
            return tile
        }
        relation.onWatchlist = override
        var copy = tile
        copy.visitorRelation = relation
        return copy
    }

    private func toggleVisitorWatchlist(_ tile: ProfileLibrary.Tile, currentlyOn: Bool) {
        guard !busyWatchlistIDs.contains(tile.id) else { return }
        busyWatchlistIDs.insert(tile.id)
        watchlistOverrides[tile.id] = !currentlyOn
        Task {
            defer { busyWatchlistIDs.remove(tile.id) }
            do {
                _ = try await model.applyMutation(
                    tile.id,
                    region: session.region,
                    command: .setInList(list: .watchlist, value: !currentlyOn)
                )
            } catch {
                watchlistOverrides[tile.id] = currentlyOn
                toast.show("Couldn’t update watchlist.", isError: true)
            }
        }
    }

    private func applyBulk(_ bulk: ProfileLibrary.BulkAction) {
        let ids = Array(selectedIDs)
        Task {
            let result = await session.applyBulk(action: bulk.kind, seriesIds: ids, model: model)
            if let result {
                selectedIDs.removeAll()
                isSelecting = false
                toast.show("Updated \(result.updatedCount) series")
            } else {
                toast.show(MarkingCopy.errorMessage, isError: true)
            }
        }
    }

    private var librarySkeleton: some View {
        let count = Self.columnCount(for: pose)
        let columns = Array(
            repeating: GridItem(.flexible(), spacing: kitWide ? Spacing.s16 : Spacing.s12),
            count: count
        )
        return LazyVGrid(columns: columns, spacing: kitWide ? 28 : Spacing.s20) {
            ForEach(0..<8, id: \.self) { _ in
                Ghost(shape: .rect(cornerRadius: 10))
                    .aspectRatio(2 / 3, contentMode: .fit)
            }
        }
        .placeholderState()
    }
}
