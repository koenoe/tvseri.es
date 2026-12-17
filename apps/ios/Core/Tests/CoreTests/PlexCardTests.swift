import Core
import Foundation
import Testing

/// Plex's card: the server's answers as the contract holds them, and the
/// writes as the API reads them, above all that the URL is never kept.
@MainActor
struct PlexCardTests {
    private static let decoder = JSONDecoder()

    @Test func everyPlexAnswerDecodes() throws {
        for folder in ["plex", "plex-write"] {
            for file in try Contract.files("app", folder) {
                let data = try Data(contentsOf: file)
                #expect(throws: Never.self, "\(folder)/\(file.lastPathComponent)") {
                    if folder == "plex" {
                        _ = try Self.decoder.decode(PlexDetail.self, from: data)
                    } else {
                        _ = try Self.decoder.decode(PlexReply.self, from: data)
                    }
                }
            }
        }
    }

    @Test func eachStateCarriesWhatItsCardDraws() throws {
        func plex(_ name: String) throws -> PlexCard {
            try #require(try Self.decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/\(name).json")).plex)
        }
        let none = try plex("none")
        #expect(none.create != nil && none.url == nil && none.options == nil && none.actions == nil)
        #expect(none.steps.count == 3)
        let wait = try plex("plex-wait")
        #expect(wait.create == nil && wait.url != nil && !wait.steps.isEmpty)
        let live = try plex("plex-receiving")
        #expect(live.surface == .connected && live.steps.isEmpty && live.status.at != nil)
        #expect(live.options?.who.me.accountId == nil)
        #expect(live.detailVersion != wait.detailVersion)
        let page = try Self.decoder.decode(ConnectedApps.self, from: Contract.data("app/connections/none.json"))
        #expect(page.groups.mediaServer.note == "Needs Plex Pass")
    }

    @Test func aWriteThatCouldntReadTheCardAgainSaysSo() throws {
        let unread = try Self.decoder.decode(PlexReply.self, from: Contract.data("app/plex-write/unread.json"))
        #expect(unread.plex == nil)
    }

    /// Everyone is an explicit null (the API's "nobody limits it"), never a
    /// missing key; only what changed is sent
    @Test func whosePlaysCountSendsNullForEveryone() async throws {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        let written = try Contract.data("app/plex-write/paused.json")
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/me/plex" ? (200, [:], written) : (204, [:], Data())
        }
        _ = try await model.updatePlex(onlyAccountId: .some(nil))
        _ = try await model.updatePlex(paused: true)
        let sent = await h.server.requests.filter { $0.httpMethod == "PATCH" }
        #expect(sent.count == 2)
        #expect(String(decoding: sent[0].httpBody ?? Data(), as: UTF8.self) == #"{"onlyAccountId":null}"#)
        #expect(String(decoding: sent[1].httpBody ?? Data(), as: UTF8.self) == #"{"paused":true}"#)
    }

    /// The URL is a secret: read fresh each time it's asked for, kept in no
    /// screen cache
    @Test func theURLIsReadFreshAndNeverKept() async throws {
        let h = Harness()
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        let answer = try Contract.data("app/plex-url/url.json")
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/me/plex/url" ? (200, [:], answer) : (204, [:], Data())
        }
        let first = try await model.plexURL()
        let second = try await model.plexURL()
        #expect(first == second && first.hasPrefix("https://"))
        let reads = await h.server.requests.filter { $0.url?.path() == "/api/app/me/plex/url" }
        #expect(reads.count == 2)
        #expect(reads.allSatisfy { $0.httpMethod == "POST" })
    }
}
