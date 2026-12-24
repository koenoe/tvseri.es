@testable import Core
import Foundation
import Pulse
import Synchronization
import Testing

/// One `endSession()` for sign-out, deletion, `AccountGone` and
/// `invalid_grant`: it leaves no token, snapshot, cached body, pending
/// notification or console log behind.
@MainActor
struct SessionEndTests {
    private let request = URLRequest(url: URL(string: "https://\(FakeServer.apiHost)/api/app/me")!)

    private static let memberDefaults = [
        HomeSlotHint.defaultsKey, CircleRowHint.defaultsKey, ProfileLanesHint.defaultsKey, SearchSession.signedInRecentKey,
    ]

    /// A signed-in device with something in every place a session leaves a trace.
    private func lived(_ h: Harness) async throws -> AppModel {
        try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh() // stores the /me snapshot
        h.urlCache.storeCachedResponse(
            CachedURLResponse(
                response: HTTPURLResponse(url: request.url!, statusCode: 200, httpVersion: nil, headerFields: nil)!,
                data: Data(#"{"id":"1"}"#.utf8)
            ),
            for: request
        )
        h.notifications.schedule("premiere-1399")
        h.console.storeMessage(label: "auth", level: .info, message: "signed in")
        HomeSlotHint(topSlot: .continueWatching, trackedIds: [136315]).save(to: h.defaults)
        let search = SearchSession(defaults: h.defaults)
        search.syncAuthScope(signedIn: true)
        search.recordRecent(id: 136315, title: "The Bear", poster: "", year: "2022")
        CircleRowHint(member: "member").save(to: h.defaults)
        ProfileLanesHint(member: "member").save(to: h.defaults)
        #expect(h.snapshots.read("me") != nil)
        for key in Self.memberDefaults { #expect(h.defaults.data(forKey: key) != nil, "\(key)") }
        return model
    }

    private func expectNothingLeft(_ h: Harness, _ model: AppModel) throws {
        #expect(try h.store.read() == nil)
        #expect(h.snapshots.read("me") == nil)
        #expect(h.urlCache.cachedResponse(for: request) == nil)
        #expect(h.notifications.identifiers.isEmpty)
        #expect(try h.console.messages().isEmpty)
        for key in Self.memberDefaults { #expect(h.defaults.data(forKey: key) == nil, "\(key)") }
        #expect(model.phase == .signedOut)
        #expect(model.me == nil)
    }

    @Test func endSessionLeavesNothingOfTheSessionOnTheDevice() async throws {
        let h = Harness()
        let model = try await lived(h)

        await model.endSession()

        try expectNothingLeft(h, model)
    }

    @Test func invalidGrantEndsTheSessionTheSameWay() async throws {
        let h = Harness()
        let model = try await lived(h)
        h.clock.advance(by: 3600)
        await h.server.answerToken(with: .invalidGrant)

        await model.refresh()

        try expectNothingLeft(h, model)
    }

    @Test func accountGoneEndsTheSessionTheSameWay() async throws {
        let h = Harness()
        let model = try await lived(h)
        await h.server.answerAPI { _ in (401, [:], Data(#"{"error":"AccountGone"}"#.utf8)) }

        await model.refresh()

        try expectNothingLeft(h, model)
    }

    enum ServerEnd: CaseIterable, Sendable {
        case invalidGrant, accountGone
    }

    @Test(arguments: ServerEnd.allCases)
    func aSessionEndedByAnotherScreensRequestEndsEverywhere(_ end: ServerEnd) async throws {
        let h = Harness()
        let model = try await lived(h)
        switch end {
        case .invalidGrant:
            h.clock.advance(by: 3600)
            await h.server.answerToken(with: .invalidGrant)
        case .accountGone:
            await h.server.answerAPI { _ in (401, [:], Data(#"{"error":"AccountGone"}"#.utf8)) }
        }

        // Not through the model: another screen's request.
        await #expect(throws: APIError.signedOut) {
            try await h.client.get("/api/app/me")
        }
        for _ in 0..<100 where model.phase != .signedOut {
            await Task.yield()
        }

        try expectNothingLeft(h, model)
    }

    @Test(arguments: [FakeServer.TokenAnswer.network, .timeout, .json500])
    func noVerdictKeepsTheSessionAndEverythingItLeft(_ answer: FakeServer.TokenAnswer) async throws {
        let h = Harness()
        let model = try await lived(h)
        h.clock.advance(by: 3600)
        await h.server.answerToken(with: answer)

        await model.refresh()

        #expect(model.phase == .signedIn)
        #expect(model.me != nil)
        #expect(try h.store.read() != nil)
        #expect(h.snapshots.read("me") != nil)
        #expect(h.notifications.identifiers == ["premiere-1399"])
    }

    @Test func aNewerPairSavedMeanwhileKeepsTheSessionWithoutEndingIt() async throws {
        // The dashboard's "another tab rotated the refresh token meanwhile":
        // here another holder of the Keychain item (a later widget).
        let h = Harness()
        let model = try await lived(h)
        let newer = await h.server.issuePair()
        h.clock.advance(by: 3600)
        try h.store.write(Tokens(accessToken: newer.access, refreshToken: newer.refresh, expiresAt: h.clock.now + 3600))
        await h.server.answerToken(with: .invalidGrant)

        await model.refresh()

        #expect(model.phase == .signedIn)
        #expect(try h.store.read()?.accessToken == newer.access)
        #expect(h.snapshots.read("me") != nil)
        #expect(await h.server.apiCalls.last == newer.access)
    }

    /// A screen that reads the device's copy while the session is ending:
    /// Home's key names no member, so what it brought back into memory would
    /// be the next member's first frame.
    @Test func aScreenReadWhileTheSessionEndsLeavesNothingBehind() async throws {
        let home = Screen<HomeMe>.homeMe(region: "GB")
        let loader = Mutex<ScreenLoader?>(nil)
        let h = Harness(tokens: EndingTokenStore {
            #expect(loader.withLock { $0 }?.stored(home) != nil, "read before the wipe")
        })
        let screens = h.services.screens
        screens.save(APIResponse(status: 200, body: try Contract.data("app/home-me/member.json")), for: home)
        loader.withLock { $0 = screens }

        await h.services.endSession()

        #expect(screens.cached(home) == nil)
        #expect(screens.stored(home) == nil)
    }

    @Test func endingTheSessionKeepsTheInstallsAppAttestKey() async throws {
        let h = Harness()
        let key = IntegrityKey(keyId: "this-install", attested: true)
        h.integrityKeys.write(key)
        try await h.signIn()

        await h.services.endSession()

        #expect(try h.integrityKeys.read() == key)
    }
}

/// Runs `onClear` as the session's pair goes: the moment between the
/// session's end and the wipe of what it left.
private final class EndingTokenStore: TokenStore {
    private let onClear: @Sendable () -> Void

    init(onClear: @escaping @Sendable () -> Void) {
        self.onClear = onClear
    }

    func read() -> Tokens? { nil }
    func write(_: Tokens) {}
    func clear() { onClear() }
    func revocations() -> [String] { [] }
    func writeRevocations(_: [String]) {}
}
