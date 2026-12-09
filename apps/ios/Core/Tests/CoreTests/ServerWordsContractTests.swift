@testable import Core
import Foundation
import Testing

/// Words and ids the server answers so the app draws them as they come: the
/// Circle's copy, its rows' tags and shared line, and a watch source's id.
struct ServerWordsContractTests {
    private func decode<T: Decodable>(_ type: T.Type, _ path: String) throws -> T {
        try JSONDecoder().decode(type, from: Contract.data(path))
    }

    // MARK: - Circle

    @Test func yourCircleAnswersItsWords() throws {
        let circle = try decode(ProfileCircle.self, "app/profile-circle/owner.json")
        let copy = circle.copy
        #expect(copy.title == "Circle")
        #expect(copy.counts == "8 following · 6 followers")
        #expect(copy.description == "The people you follow, closest taste first. A row opens their profile.")
        #expect(copy.following.title == "You follow")
        #expect(copy.following.count == 8)
        #expect(copy.following.empty?.title == "You don’t follow anyone yet")
        #expect(copy.followers?.title == "Follows you")
        #expect(copy.followers?.empty == nil)
        #expect(copy.matchKey?.title == "How a match is made")
        #expect(copy.capped == nil)
    }

    @Test func aMembersCircleAnswersItsWordsWithoutTheMatchKey() throws {
        let circle = try decode(ProfileCircle.self, "app/profile-circle/visitor.json")
        #expect(circle.copy.title == "juno’s circle")
        #expect(circle.copy.following.title == "juno follows")
        #expect(circle.copy.followers?.title == "Follows juno")
        #expect(circle.copy.following.empty?.line == nil)
        #expect(circle.copy.matchKey == nil)
    }

    @Test func circleRowsCarryTheirTagsAndSharedLine() throws {
        let circle = try decode(ProfileCircle.self, "app/profile-circle/owner.json")
        let first = try #require(circle.ownerFollowing.first)
        #expect(first.tags == ["Follows you"])
        #expect(first.sharedLine == "34 shared series")
        // A follow that isn't mutual carries no tag.
        #expect(circle.ownerFollowing.filter { !$0.followsYou }.allSatisfy { $0.tags.isEmpty })

        let visitor = try decode(ProfileCircle.self, "app/profile-circle/visitor.json")
        let me = try #require(visitor.visitorFollowers?.items.first { $0.isMe })
        #expect(me.tags == ["It’s you"])
    }

    @Test func theSeriesCircleCarriesItsSharedLine() throws {
        let me = try decode(SeriesMe.self, "app/series-me/partway.json")
        let person = try #require(me.circle.first)
        #expect(person.sharedLine == "34 shared series")
    }

    // MARK: - History sources

    @Test func aWatchSourceCarriesItsID() throws {
        let history = try decode(ProfileHistory.self, "app/profile-history/owner.json")
        let rows = history.months.flatMap(\.days).flatMap(\.rows)
        let sources = rows.compactMap(\.source) + rows.flatMap(\.episodes).compactMap(\.source)
        #expect(!sources.isEmpty)
        #expect(sources.allSatisfy { $0.id != .unknown })
        let netflix = try #require(sources.first { $0.label == "Netflix sync" })
        #expect(netflix.id == .netflixSync)
    }
}
