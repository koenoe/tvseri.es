import Foundation

extension ProfileSession {
    // MARK: - Library

    public func loadLibrary(
        model: AppModel,
        shelf: ProfileLibrary.Shelf? = nil,
        filter: ProfileLibrary.WatchingFilter? = nil,
        sort: String? = nil,
        q: String? = nil,
        fromLetter: String? = nil,
        withFilter: ProfileLibrary.WithFilter? = nil,
        clearFilter: Bool = false,
        clearLetter: Bool = false,
        clearWithFilter: Bool = false,
        joining: Bool = true
    ) async {
        guard !isUnnamed, !memberGone else { return }
        boundModel = model
        if let shelf { libraryShelf = shelf }
        if clearFilter {
            libraryFilter = nil
            if sort == nil { librarySort = nil }
        } else if let filter {
            libraryFilter = filter
            if sort == nil { librarySort = nil }
        } else if shelf != nil {
            libraryFilter = nil
        }
        if let sort { librarySort = sort }
        if let q { libraryQuery = q }
        if clearLetter {
            libraryFromLetter = nil
        } else if let fromLetter {
            libraryFromLetter = fromLetter
        } else if shelf != nil {
            libraryFromLetter = nil
        }
        if clearWithFilter {
            libraryWith = nil
        } else if let withFilter {
            libraryWith = withFilter
        } else if shelf != nil {
            libraryWith = nil
        }
        libraryBeforeCount = 0

        let screen = currentLibraryScreen(cursor: nil, before: nil)
        if library == nil || library?.shelf != libraryShelf || library?.filter != libraryFilter,
           let cached = model.stored(screen) {
            library = cached
        }
        libraryRequestID += 1
        let requestID = libraryRequestID
        let generation = model.profileStore.mutationGeneration
        // A page still loading for the old query lands nowhere (its id is
        // stale), so it mustn't hold back the new query's first page.
        loadingMoreLibrary = false
        loadingLibrary = true
        clearFailure(.library) { libraryError = nil }
        defer {
            if requestID == libraryRequestID {
                loadingLibrary = false
            }
        }
        do throws(LoadError) {
            let page = try await model.load(screen, joining: joining)
            guard requestID == libraryRequestID else { return }
            library = page
            libraryError = nil
            syncLibraryQuery(from: page)
            noteSeen(.library, generation: generation, model: model)
        } catch {
            if error.isCancellation { return }
            guard requestID == libraryRequestID else { return }
            if noteGone(error) { return }
            // Nothing shown, or another shelf's tiles: this shelf's grid
            // says it didn't load (the web's grid fails, the page stays).
            if library == nil || library?.shelf != libraryShelf {
                libraryError = error
            }
        }
    }

    /// The Filter sheet's Reset: the shelf as it opens (no status, its
    /// first sort, nothing found, no letter, a member's shelf with no lens),
    /// kept on the same shelf.
    public func resetLibraryFilters(model: AppModel) async {
        libraryFilter = nil
        libraryQuery = ""
        librarySort = nil
        await loadLibrary(model: model, q: "", clearFilter: true, clearLetter: true, clearWithFilter: true)
    }

    /// A shelf opened afresh: no filter, sort, find or letter carried over
    /// from the last one; `withFilter` is a member's New / Shared lens.
    public func selectShelf(
        _ shelf: ProfileLibrary.Shelf,
        withFilter: ProfileLibrary.WithFilter? = nil,
        model: AppModel
    ) async {
        libraryShelf = shelf
        libraryFilter = nil
        libraryFromLetter = nil
        libraryQuery = ""
        librarySort = nil
        libraryWith = withFilter
        libraryBeforeCount = 0
        await loadLibrary(model: model, shelf: shelf, filter: nil, fromLetter: nil, withFilter: withFilter)
    }

    public func loadMoreLibrary(model: AppModel) async {
        boundModel = model
        guard let current = library, let nextCursor = current.nextCursor, !loadingMoreLibrary else { return }
        let requestID = libraryRequestID
        loadingMoreLibrary = true
        defer {
            if requestID == libraryRequestID { loadingMoreLibrary = false }
        }
        // The next page of the shelf shown, with its own query: never one
        // asked for whose read is out or failed.
        let screen = libraryPage(of: current, cursor: nextCursor)
        do throws(LoadError) {
            let page = try await model.load(screen)
            // Another shelf, filter or query loaded meanwhile: this page is its predecessor's.
            guard requestID == libraryRequestID, let current = library else { return }
            var merged = current
            let seen = Set(merged.items.map(\.id))
            merged.items.append(contentsOf: page.items.filter { !seen.contains($0.id) })
            merged.nextCursor = page.nextCursor
            library = merged
        } catch {
            // Keep loaded items on transient pagination error.
        }
    }

    /// Another page of the shelf shown, with its own query.
    private func libraryPage(of current: ProfileLibrary, cursor: String? = nil, before: Int? = nil) -> Screen<ProfileLibrary> {
        .profileLibrary(
            username: username,
            shelf: current.shelf,
            filter: current.filter,
            sort: current.sort,
            q: current.q.isEmpty ? nil : current.q,
            fromLetter: current.fromLetter,
            withFilter: current.withFilter,
            cursor: cursor,
            before: before
        )
    }

    public func loadEarlierLibrary(model: AppModel) async {
        boundModel = model
        guard let current = library, current.before > 0, !loadingMoreLibrary else { return }
        let requestID = libraryRequestID
        loadingMoreLibrary = true
        defer {
            if requestID == libraryRequestID { loadingMoreLibrary = false }
        }
        let screen = libraryPage(of: current, before: current.before)
        do throws(LoadError) {
            let page = try await model.load(screen)
            guard requestID == libraryRequestID, let current = library else { return }
            var merged = current
            let existing = Set(merged.items.map(\.id))
            let prepended = page.items.filter { !existing.contains($0.id) }
            merged.items = prepended + merged.items
            merged.before = page.before
            merged.earlierLabel = page.earlierLabel
            library = merged
        } catch {
            // Keep existing items on transient failure.
        }
    }

    @discardableResult
    public func applyBulk(
        action: ProfileLibrary.BulkActionKind,
        seriesIds: [Int],
        addedAt: [Int: Int] = [:],
        model: AppModel
    ) async -> ProfileBulkResult? {
        boundModel = model
        // The route takes 1 to `LibrarySelection.max` series: a selection never holds more.
        guard !seriesIds.isEmpty, seriesIds.count <= LibrarySelection.max, !isApplyingBulk else { return nil }
        isApplyingBulk = true
        defer { isApplyingBulk = false }
        do {
            // The shell reloads whichever page shows (Library or Overview) on
            // its bump (`ProfileStore.bulkGeneration`).
            return try await model.applyBulkLibrary(action: action, seriesIds: seriesIds, addedAt: addedAt)
        } catch {
            return nil
        }
    }

    private func currentLibraryScreen(cursor: String?, before: Int?) -> Screen<ProfileLibrary> {
        .profileLibrary(
            username: username,
            shelf: libraryShelf,
            filter: libraryFilter,
            sort: librarySort,
            q: libraryQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? nil : libraryQuery,
            fromLetter: libraryFromLetter,
            withFilter: libraryWith,
            cursor: cursor,
            before: before
        )
    }

    /// The answer's own shelf and picks. Never its query: the Find field
    /// is ahead of it while someone types, and the answer's is trimmed.
    func syncLibraryQuery(from page: ProfileLibrary) {
        libraryShelf = page.shelf
        libraryFilter = page.filter
        librarySort = page.sort
        libraryFromLetter = page.fromLetter
        libraryWith = page.withFilter
    }
}

/// One bulk write: an Undo (the reverse write) or a Try again (the series
/// that failed), with each series' date on its list for a re-add.
public struct BulkWrite: Equatable, Sendable {
    public let action: ProfileLibrary.BulkActionKind
    public let seriesIds: [Int]
    /// Each series' date on its list (ms), by id: a re-add puts it back there.
    public var addedAt: [Int: Int] = [:]

    public init(action: ProfileLibrary.BulkActionKind, seriesIds: [Int], addedAt: [Int: Int] = [:]) {
        self.action = action
        self.seriesIds = seriesIds
        self.addedAt = addedAt.filter { seriesIds.contains($0.key) }
    }
}

/// What a bulk write did, for its toast (the web's `bulk.ts`): done, with
/// Undo; partly failed, with Try again for the series that failed; or failed.
public struct BulkOutcome: Equatable, Sendable {
    public let message: String
    public let isError: Bool
    /// The reverse write, after a write that changed every series.
    public let undo: BulkWrite?
    /// The series a partial write couldn't change, when the answer says which.
    public var retry: BulkWrite? = nil
    /// The series the write didn't change, for a caller that took them away
    /// at once (Overview's Stop all) to bring back; every series when the
    /// write was refused or the answer doesn't say which.
    public var failed: [Int] = []
}

extension ProfileSession {
    /// A shelf's bulk action, as the web's `bulk.ts`: one write, then what it
    /// did in the web's words. An add leaves out `alreadyOn`, the series
    /// already on its list, so it never restamps their dates and its Undo
    /// never takes them off. `addedAt` carries each series' date on its list
    /// into the Undo and a Try again. nil when nothing was sent and there's
    /// nothing to say (another write is running, or too many series).
    public func runBulk(
        _ action: ProfileLibrary.BulkActionKind,
        seriesIds: [Int],
        addedAt: [Int: Int] = [:],
        alreadyOn: Set<Int> = [],
        model: AppModel
    ) async -> BulkOutcome? {
        let ids = seriesIds.filter { !alreadyOn.contains($0) }
        guard !ids.isEmpty else {
            return MarkingCopy.bulkAlready(action).map { BulkOutcome(message: $0, isError: false, undo: nil) }
        }
        guard ids.count <= LibrarySelection.max, !isApplyingBulk else { return nil }
        let write = BulkWrite(action: action, seriesIds: ids, addedAt: addedAt)
        guard let result = await applyBulk(action: action, seriesIds: ids, addedAt: write.addedAt, model: model) else {
            return BulkOutcome(message: MarkingCopy.errorMessage, isError: true, undo: nil, failed: ids)
        }
        if result.updatedCount < ids.count {
            let done = result.done(of: ids).map(Set.init)
            let failed = done.map { done in ids.filter { !done.contains($0) } }
            return BulkOutcome(
                message: MarkingCopy.bulkFailed(action, count: ids.count - result.updatedCount),
                isError: true,
                undo: nil,
                // The web's toast: Try again for what failed, no Undo.
                retry: failed.map { BulkWrite(action: action, seriesIds: $0, addedAt: write.addedAt) },
                failed: failed ?? ids
            )
        }
        return BulkOutcome(
            message: MarkingCopy.bulkDone(action, count: ids.count),
            isError: false,
            undo: action.undo.map { BulkWrite(action: $0, seriesIds: ids, addedAt: write.addedAt) }
        )
    }

    /// A Try again: the same write again.
    public func runBulk(_ write: BulkWrite, model: AppModel) async -> BulkOutcome? {
        await runBulk(write.action, seriesIds: write.seriesIds, addedAt: write.addedAt, model: model)
    }

    /// Puts a bulk write back; whether every series came back.
    public func undoBulk(_ undo: BulkWrite, model: AppModel) async -> Bool {
        let result = await applyBulk(action: undo.action, seriesIds: undo.seriesIds, addedAt: undo.addedAt, model: model)
        return result?.updatedCount == undo.seriesIds.count
    }
}
