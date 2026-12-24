import Foundation

extension ProfileSession {
    // MARK: - Circle & Social

    public func loadCircle(model: AppModel, force: Bool = false, joining: Bool = true) async {
        guard !isUnnamed, !memberGone else { return }
        boundModel = model
        if circle == nil, let cached = model.stored(.profileCircle(username: username)) {
            circle = cached
        }
        if !force, circle != nil, !isStale(.circle, model: model) {
            return
        }
        let generation = model.profileStore.mutationGeneration
        let read = leaves(.circle)
        loadingCircle = true
        clearFailure(.circle) { circleError = nil }
        defer { loadingCircle = false }
        do throws(LoadError) {
            let fresh = try await model.load(.profileCircle(username: username), joining: joining)
            guard shows(.circle, read: read) else { return }
            circle = fresh
            circleError = nil
            if fresh.isOwner {
                model.recordFollowing(count: fresh.followingCount)
            }
            noteSeen(.circle, generation: generation, model: model)
            if let followers = fresh.visitorFollowers {
                socialPages[.followers] = followers
            }
            if let following = fresh.visitorFollowing {
                socialPages[.following] = following
            }
        } catch {
            if error.isCancellation { return }
            if noteGone(error) { return }
            if circle == nil {
                circleError = error
            }
        }
    }

    /// The Circle's next page of a visitor's following or followers; the
    /// first rides with the Circle's own answer.
    public func loadMoreSocial(kind: ProfileSocialKind, model: AppModel) async {
        boundModel = model
        guard var current = socialPages[kind], let cursor = current.nextCursor else { return }
        loadingSocialKind = kind
        defer { loadingSocialKind = nil }
        do throws(LoadError) {
            let page = try await model.loadSocialPage(username: username, kind: kind, cursor: cursor)
            let seen = Set(current.items.map(\.id))
            current.items.append(contentsOf: page.items.filter { !seen.contains($0.id) })
            current.nextCursor = page.nextCursor
            socialPages[kind] = current
            if socialMoreFailed == kind { socialMoreFailed = nil }
        } catch {
            // The list stays; the page says the next part didn't load.
            if !error.isCancellation { socialMoreFailed = kind }
        }
    }
}
