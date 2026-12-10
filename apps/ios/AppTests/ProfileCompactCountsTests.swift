import Core
import Testing
@testable import tvseries

/// The compact identity's counts line is drawn whole, as the web's
/// `CompactIdentityMeta`: both counts come in one read, and which parts show
/// never follows the width (mid-push on the Duo, 10 Dec, "· 134 finished"
/// popped in after the episodes).
@MainActor
struct ProfileCompactCountsTests {
    private func identity(episodes: Int, finished: Int) -> ProfileIdentity {
        ProfileIdentity(
            createdAt: "", episodesCount: episodes, finishedCount: finished, followersCount: 0,
            following: nil, followingCount: 0, followsYou: false, id: "", isDayZero: false,
            isOwner: false, username: "edw1n", watchesOn: [], watchesOnExtra: 0
        )
    }

    @Test func theLineIsWhole() {
        #expect(identity(episodes: 9151, finished: 134).compactCounts(wholeLine: true) == "9,151 episodes · 134 finished")
        #expect(identity(episodes: 1, finished: 0).compactCounts(wholeLine: true) == "1 episode · 0 finished")
    }

    @Test func onlyTheLargestTypeLeavesFinishedOut() {
        #expect(identity(episodes: 9151, finished: 134).compactCounts(wholeLine: false) == "9,151 episodes")
    }
}
