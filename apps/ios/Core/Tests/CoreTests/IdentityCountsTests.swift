import Core
import Testing

/// Settings' hero and profile preview card (the web's `IdentityMeta`):
/// counts that failed to read say so, never "No episodes yet".
struct IdentityCountsTests {
    private func identity(episodes: Int, countsFailed: Bool = false) -> ProfileIdentity {
        ProfileIdentity(
            countsFailed: countsFailed, createdAt: "2024-11-03T10:00:00.000Z", episodesCount: episodes,
            finishedCount: 0, followersCount: 0, following: nil, followingCount: 0, followsYou: false,
            id: "1", isDayZero: false, isOwner: true, username: "alex", watchesOn: [], watchesOnExtra: 0
        )
    }

    @Test func failedCountsAreUnavailableNotZero() {
        #expect(identity(episodes: 0, countsFailed: true).episodesFact == "Counts unavailable right now")
        #expect(identity(episodes: 0, countsFailed: true).countsShown == false)
    }

    @Test func readCountsSayTheirNumber() {
        #expect(identity(episodes: 0).episodesFact == "No episodes yet")
        #expect(identity(episodes: 1).episodesFact == "1 episode")
        #expect(identity(episodes: 12).episodesFact == "12 episodes")
        #expect(identity(episodes: 12).countsShown)
    }
}
