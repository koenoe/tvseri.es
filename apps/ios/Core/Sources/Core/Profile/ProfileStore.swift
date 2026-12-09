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
        liveWatchesOn = nil
        mutationGeneration = 0
    }

    private static func key(_ username: String) -> String {
        username.trimmingCharacters(in: CharacterSet(charactersIn: "@ ")).lowercased()
    }
}
