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
        #expect(circle.ownerGroups.map(\.title) == ["You follow each other", "You follow", "Follows you"])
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

    /// Nobody is on your Circle twice (owner, 23 Dec): the people who follow
    /// you back came again under Follows you.
    @Test func yourCircleHasEachPersonOnce() throws {
        let circle = try decode(ProfileCircle.self, "app/profile-circle/owner.json")
        let people = circle.ownerGroups.flatMap(\.rows).map(\.id)
        #expect(people.count == 10)
        #expect(Set(people).count == people.count)
    }

    @Test func circleRowsCarryTheirTagsAndSharedLine() throws {
        let circle = try decode(ProfileCircle.self, "app/profile-circle/owner.json")
        let first = try #require(circle.ownerGroups.first?.rows.first)
        #expect(first.sharedLine == "34 shared series")

        let visitor = try decode(ProfileCircle.self, "app/profile-circle/visitor.json")
        let me = try #require(visitor.visitorFollowers?.items.first { $0.isMe })
        #expect(me.tags == ["It’s you"])
    }

    @Test func theSeriesCircleCarriesItsSharedLine() throws {
        let me = try decode(SeriesMe.self, "app/series-me/partway.json")
        let person = try #require(me.circle.first)
        #expect(person.sharedLine == "34 shared series")
    }
}
