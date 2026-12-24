import Core
import SwiftUI

/// A shelf's grid (`ShelfPage` + `LibraryView`): the Duo `3 / 4 / 4`
/// poster grid, the A–Z jump rail and pagination. Its controls (Filter with
/// Find, a member's lens, Status and Sort; Select) are the list screen's
/// system toolbar items, never in the page (owner, 10 Dec: no doubled sort
/// or filter controls); its bulk bar is pinned by the page that hosts it
/// (`libraryBulkBar`).
struct ProfileLibraryView: View {
    let session: ProfileSession
    let controls: ProfileLibraryControls
    let shelf: ProfileLibrary.Shelf
    /// This shelf's answer. Until it lands another shelf's tiles never show;
    /// the ghost grid takes this shelf's last-known size.
    let current: ProfileLibrary?
    let toast: ToastCenter
    var onOpenRemote: (ProfileLibrary.Tile, CGRect) -> Void = { _, _ in }

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide

    private var placeholder: ProfileLibrary {
        // The counts the last answer carried (any shelf's answer has them all).
        .placeholder(owner: session.isOwnProfile(model: model), shelf: shelf, lastKnownCount: session.library?.counts?.count(for: shelf))
    }

    /// Closed two across, held tall three, open wide three beside the
    /// sidebar and four with it put away (owner, 10 Dec: four made the
    /// titles and their lines too tight for the column).
    static func columnCount(for pose: Pose, sidebarBeside: Bool) -> Int {
        switch pose {
        case .closed: 2
        case .tall: 3
        case .wide: sidebarBeside ? 3 : 4
        }
    }

    var body: some View {
        if current == nil, session.libraryError != nil {
            RetryLine(message: "Library didn’t load.") {
                await session.retry(.library, model: model)
            }
            .recordsSnapshotFrame("library-failed")
            .padding(.horizontal, Spacing.page)
        } else {
            // One tree: the real tiles on a placeholder
            // answer until the library lands. Each block pulses itself.
            let loading = current == nil
            let library = current ?? placeholder
            content(library, loading: loading)
                .placeholderPage(loading)
                .snapshotFramePrefix(loading ? "placeholder-" : "")
        }
    }

    private func content(_ library: ProfileLibrary, loading: Bool) -> some View {
        VStack(alignment: .leading, spacing: kitWide ? 28 : Spacing.s20) {
            if library.before > 0, let earlier = library.earlierLabel {
                FoldPill(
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
                    hasActiveFilter: hasFilter,
                    upNext: session.overview?.owner?.upNext,
                    toast: toast
                ) {
                    Task { await session.resetLibraryFilters(model: model) }
                }
            } else {
                tilesGrid(library)
                    .ghostPulse(loading)
                    .recordsSnapshotFrame("library-tiles")
            }

            if library.nextCursor != nil {
                FoldPill(
                    title: "Show more",
                    isLoading: session.loadingMoreLibrary
                ) {
                    Task { await session.loadMoreLibrary(model: model) }
                }
            }
        }
        .padding(.horizontal, Spacing.page)
    }

    private func tilesGrid(_ library: ProfileLibrary) -> some View {
        ShelfGrid {
            ForEach(library.items) { tile in
                ProfileLibraryTile(
                    tile: tile,
                    isOwner: library.isOwner,
                    showHeart: library.shelf != .favourites,
                    isSelecting: controls.isSelecting,
                    isSelected: controls.selection.contains(tile.id),
                    onToggleSelect: {
                        if controls.selection.toggle(tile.id) == .capped {
                            toast.show(LibrarySelection.cappedMessage, isError: true)
                        }
                    },
                    onOpenRemote: { frame in
                        onOpenRemote(tile, frame)
                    },
                    shelf: library.shelf
                )
                .recordsSnapshotFrame(tile.id == library.items.first?.id ? "library-tile" : "")
            }
        }
    }
}
