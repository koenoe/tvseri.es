import Foundation
import Observation

/// Cross-screen reactive state for Profile views (`liveFollow`, owner's live
/// `watchesOn` services, and mutation revision counters), owned by `AppModel`.
/// Individual tabs hold their own `ProfileSession` so separate windows on iPhone
/// Duo never fight over the active shelf, calendar day, or scroll filter.
@MainActor
@Observable
public final class ProfileStore {
    public private(set) var liveFollow: [String: ProfileFollowResult] = [:]
    /// A follow press's value while its write is in flight: what every row
    /// and the header show at once, before the server answers.
    public private(set) var pendingFollow: [String: Bool] = [:]
    public private(set) var liveWatchesOn: ProfileWatchProvidersResult?
    public private(set) var mutationGeneration = 0

    public init() {}

    /// Records the latest follow status after toggling follow from a profile header or circle row.
    public func recordFollow(_ result: ProfileFollowResult, username: String) {
        liveFollow[Self.key(username)] = result
    }

    /// Reads the latest follow state for `username`, if mutated during this session.
    public func followState(for username: String) -> ProfileFollowResult? {
        liveFollow[Self.key(username)]
    }

    /// Whether the viewer follows `username`: a press in flight, then the
    /// last confirmed answer this session, then the row's own (`fallback`).
    public func isFollowing(_ username: String, fallback: Bool) -> Bool {
        let key = Self.key(username)
        return pendingFollow[key] ?? liveFollow[key]?.following ?? fallback
    }

    /// A follow write for `username` is in flight.
    public func isFollowPending(_ username: String) -> Bool {
        pendingFollow[Self.key(username)] != nil
    }

    func beginFollow(_ username: String, following: Bool) {
        pendingFollow[Self.key(username)] = following
    }

    func endFollow(_ username: String) {
        pendingFollow[Self.key(username)] = nil
    }

    /// Records updated streaming providers saved from the Get Started or Settings pickers.
    public func recordWatchesOn(_ result: ProfileWatchProvidersResult) {
        liveWatchesOn = result
    }

    /// Bumps the revision counter when a series mark or bulk action commits so
    /// active profile tabs know to revalidate quietly on next appear or refresh.
    public func handleMutation(_ event: AppModel.SeriesMutation) {
        switch event.stage {
        case .committed:
            mutationGeneration &+= 1
        case .optimistic, .reverted:
            break
        }
    }

    public func notifyLibraryChanged() {
        mutationGeneration &+= 1
    }

    public func reset() {
        liveFollow.removeAll()
        pendingFollow.removeAll()
        liveWatchesOn = nil
        mutationGeneration = 0
    }

    private static func key(_ username: String) -> String {
        username.trimmingCharacters(in: CharacterSet(charactersIn: "@ ")).lowercased()
    }
}
