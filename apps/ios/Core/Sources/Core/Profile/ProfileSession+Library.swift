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
        guard !isUnnamed else { return }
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
        libraryError = nil
        defer {
            if requestID == libraryRequestID {
                loadingLibrary = false
            }
        }
        do throws(LoadError) {
            let page = try await model.load(screen, joining: joining)
            guard requestID == libraryRequestID else { return }
            library = page
            syncLibraryQuery(from: page)
            seenGeneration[.library] = generation
        } catch {
            if error.isCancellation { return }
            guard requestID == libraryRequestID else { return }
            if library == nil {
                libraryError = error
            }
        }
    }

    /// The Filter sheet's Reset: the shelf as it opens (no status, its
    /// first sort, nothing found, no letter), kept on the same shelf.
    public func resetLibraryFilters(model: AppModel) async {
        libraryFilter = nil
        libraryQuery = ""
        librarySort = nil
        await loadLibrary(model: model, q: "", clearFilter: true, clearLetter: true)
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
        let screen = currentLibraryScreen(cursor: nextCursor, before: nil)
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

    public func loadEarlierLibrary(model: AppModel) async {
        boundModel = model
        guard let current = library, current.before > 0, !loadingMoreLibrary else { return }
        let requestID = libraryRequestID
        loadingMoreLibrary = true
        defer {
            if requestID == libraryRequestID { loadingMoreLibrary = false }
        }
        let nextBefore = current.before
        let screen = Screen<ProfileLibrary>.profileLibrary(
            username: username,
            shelf: current.shelf,
            filter: current.filter,
            sort: current.sort,
            q: current.q.isEmpty ? nil : current.q,
            fromLetter: current.fromLetter,
            withFilter: current.withFilter,
            before: nextBefore
        )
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
            return try await model.applyBulkLibrary(action: action, seriesIds: seriesIds)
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

    func syncLibraryQuery(from page: ProfileLibrary) {
        libraryShelf = page.shelf
        libraryFilter = page.filter
        librarySort = page.sort
        libraryQuery = page.q
        libraryFromLetter = page.fromLetter
        libraryWith = page.withFilter
    }
}
