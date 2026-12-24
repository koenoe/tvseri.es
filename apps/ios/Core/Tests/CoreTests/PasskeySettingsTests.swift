@testable import Core
import Foundation
import Testing

/// Settings' Passkeys: the list as the API answers it, and the add, rename
/// and remove, each answering the whole list, which the screen then keeps.
@MainActor
struct PasskeySettingsTests {
    private static let decoder = JSONDecoder()

    /// The list the contract's member has: a passkey used, one never.
    nonisolated static let listed = String(decoding: (try? Contract.data("app/passkeys/listed.json")) ?? Data(), as: UTF8.self)

    nonisolated static let creation = #"""
    {"challenge":"Y2hhbGxlbmdl","excludeCredentialIds":["c3R1Yi1wYXNza2V5LWFsZXgtbWFj"],"rpId":"tvseri.es","userId":"MDFTVFVCQUxFWA","userName":"alex@example.com"}
    """#

    nonisolated private static let registration = PasskeyRegistration(
        credentialID: Data("new passkey".utf8),
        clientDataJSON: Data(#"{"type":"webauthn.create"}"#.utf8),
        attestationObject: Data([0xa3, 0x63, 0x66, 0x6d])
    )

    // MARK: Contract

    @Test func theContractsListIsTheMembersTwoAndTheOfferIsANewAccountsEmptyOne() throws {
        let listed = try Self.decoder.decode(Passkeys.self, from: Contract.data("app/passkeys/listed.json"))
        #expect(listed.passkeys == [
            Passkey(id: "c3R1Yi1wYXNza2V5LWFsZXgtbWFj", name: "Mac", createdAt: "2026-11-03T09:00:00.000Z", lastUsedAt: nil),
            Passkey(id: "c3R1Yi1wYXNza2V5LWFsZXgtaXBob25l", name: "iPhone", createdAt: "2026-10-03T18:20:00.000Z", lastUsedAt: "2026-11-11T08:15:00.000Z"),
        ])
        let offer = try Self.decoder.decode(Passkeys.self, from: Contract.data("app/passkeys/offer.json"))
        #expect(offer.offer)
        #expect(offer.passkeys.isEmpty)
    }

    /// The page's words come with every list, the web's own.
    @Test func everyListCarriesTheWebsWords() throws {
        for file in try Contract.files("app", "passkeys") {
            let words = try Self.decoder.decode(Passkeys.self, from: Data(contentsOf: file)).words
            #expect(words.errors.reauth == "For your security, adding a passkey needs a recent sign-in.")
            #expect(words.reauthAction == "Sign in again")
            #expect(words.dates == PasskeyWords.Dates.fallback)
        }
    }

    @Test func everyCreationAnswerDecodes() throws {
        let files = try Contract.files("app", "passkey-creation")
        #expect(!files.isEmpty)
        for file in files {
            let creation = try Self.decoder.decode(PasskeyCreation.self, from: Data(contentsOf: file))
            #expect(!creation.challenge.isEmpty)
            #expect(creation.excludedIDs.count == 2)
        }
    }

    @Test(arguments: [
        ("passkey-not-verified.json", AppErrorCode.passkeyNotVerified),
        ("passkey-already-added.json", .passkeyAlreadyAdded),
        ("passkey-limit.json", .passkeyLimit),
        ("reauth-required.json", .reauthRequired),
    ])
    func everyPasskeyRefusalIsOneTheAppTellsApart(_ file: String, _ code: AppErrorCode) throws {
        let body = try Self.decoder.decode(AppErrorBody.self, from: Contract.data("app/error/\(file)"))
        #expect(body.error == code)
        #expect(code.isRefusal)
    }

    // MARK: Answers

    @Test func theListReadsNewestFirstWithItsInstants() throws {
        let list = try Self.decoder.decode(Passkeys.self, from: Data(Self.listed.utf8))

        #expect(list.canAdd)
        #expect(!list.offer)
        #expect(list.passkeys.map(\.name) == ["Mac", "iPhone"])
        #expect(list.passkeys[0].lastUsedAt == nil)
        #expect(list.passkeys[1].lastUsedAt == "2026-11-11T08:15:00.000Z")
    }

    @Test func theCreationOptionsReadAsBytes() throws {
        let creation = try Self.decoder.decode(PasskeyCreation.self, from: Data(Self.creation.utf8))

        #expect(creation.challenge == Data("challenge".utf8))
        #expect(creation.excludedIDs == [Data("stub-passkey-alex-mac".utf8)])
        #expect(creation.relyingParty == "tvseri.es")
        #expect(creation.userID == Data("01STUBALEX".utf8))
        #expect(creation.userName == "alex@example.com")
    }

    @Test func creationOptionsWithBytesThatArentBase64URLDontRead() {
        let bad = Self.creation.replacing("Y2hhbGxlbmdl", with: "Y2hh+GxlbmdlA==")
        #expect(throws: DecodingError.self) {
            try Self.decoder.decode(PasskeyCreation.self, from: Data(bad.utf8))
        }
    }

    // MARK: Add

    @Test func addingAsksForOptionsThenSendsThePlatformsAnswerAndKeepsTheList() async throws {
        let (h, model) = try await Harness.signedIn()
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/me/passkeys/options"
                ? (200, [:], Data(Self.creation.utf8))
                : (200, [:], Data(Self.listed.utf8))
        }
        var handed: PasskeyCreation?

        let outcome = await model.addPasskey(name: "iPhone") { creation in
            handed = creation
            return Self.registration
        }

        let list = try Self.decoder.decode(Passkeys.self, from: Data(Self.listed.utf8))
        #expect(outcome == .added(list))
        #expect(handed?.relyingParty == "tvseri.es")
        let options = try #require(await h.server.requests.first { $0.url?.path() == "/api/app/me/passkeys/options" })
        #expect(options.httpMethod == "POST")
        let sent = try #require(await h.server.requests.last { $0.url?.path() == "/api/app/me/passkeys" })
        #expect(sent.httpMethod == "POST")
        #expect(try Self.decoder.decode([String: String].self, from: sent.httpBody ?? Data()) == [
            "attestationObject": Self.registration.attestationObject.base64URLEncodedString(),
            "clientDataJSON": Self.registration.clientDataJSON.base64URLEncodedString(),
            "credentialId": Self.registration.credentialID.base64URLEncodedString(),
            "name": "iPhone",
        ])
        #expect(model.stored(.passkeys) == list)
    }

    /// The device's model names a passkey; the API takes 50 at most.
    @Test func theNameIsTrimmedAndCutToTheAPIsLimit() async throws {
        let (h, model) = try await Harness.signedIn()
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/me/passkeys/options"
                ? (200, [:], Data(Self.creation.utf8))
                : (200, [:], Data(Self.listed.utf8))
        }

        _ = await model.addPasskey(name: "  " + String(repeating: "x", count: 60) + " ") { _ in Self.registration }

        let sent = try #require(await h.server.requests.last { $0.url?.path() == "/api/app/me/passkeys" })
        let body = try Self.decoder.decode([String: String].self, from: sent.httpBody ?? Data())
        #expect(body["name"] == String(repeating: "x", count: 50))
    }

    @Test func closingThePlatformsSheetSendsNothing() async throws {
        let (h, model) = try await Harness.signedIn()
        await h.server.answerAPI { _ in (200, [:], Data(Self.creation.utf8)) }

        let outcome = await model.addPasskey(name: "iPhone") { _ in nil }

        #expect(outcome == .cancelled)
        #expect(await h.server.requests.contains { $0.url?.path() == "/api/app/me/passkeys" } == false)
    }

    /// The device already holds one of the account's passkeys (its
    /// `excludedCredentials`): the same as the server's 409.
    @Test func aPasskeyAlreadyOnTheDeviceIsAlreadyAdded() async throws {
        let (h, model) = try await Harness.signedIn()
        await h.server.answerAPI { _ in (200, [:], Data(Self.creation.utf8)) }

        #expect(await model.addPasskey(name: "iPhone") { _ in throw PasskeyPlatformFailure.alreadyOnDevice } == .alreadyAdded)
        #expect(await model.addPasskey(name: "iPhone") { _ in throw PasskeyPlatformFailure.failed } == .failed)
    }

    @Test(arguments: [
        (400, "PasskeyNotVerified", PasskeyAddOutcome.notVerified),
        (409, "PasskeyAlreadyAdded", .alreadyAdded),
        (409, "PasskeyLimit", .limit),
        (403, "ReauthRequired", .reauthRequired),
        (400, "InvalidRequest", .failed),
        (502, "Failed", .failed),
    ])
    func theServersRefusalSaysWhy(_ status: Int, _ code: String, _ expected: PasskeyAddOutcome) async throws {
        let (h, model) = try await Harness.signedIn()
        await h.server.answerAPI { request in
            request.url?.path() == "/api/app/me/passkeys/options"
                ? (200, [:], Data(Self.creation.utf8))
                : (status, [:], Data(#"{"error":"\#(code)"}"#.utf8))
        }

        #expect(await model.addPasskey(name: "iPhone") { _ in Self.registration } == expected)
        #expect(model.phase == .signedIn)
    }

    // MARK: Signing in again (403 ReauthRequired)

    @Test func signingInAgainKeepsTheMemberAndRevokesTheReplacedSession() async throws {
        let h = Harness()
        let old = try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()

        let outcome = await model.signInAgain { try await h.server.authorize($0) }

        #expect(outcome == .signedInAgain)
        #expect(model.phase == .signedIn)
        #expect(await h.server.revoked == [old.refreshToken])
        #expect(try h.store.read()?.refreshToken != old.refreshToken)
    }

    @Test func closingTheSheetChangesNothing() async throws {
        let (h, model) = try await Harness.signedIn()

        #expect(await model.signInAgain { _ in nil } == .cancelled)
        #expect(model.phase == .signedIn)
        #expect(await h.server.revoked.isEmpty)
    }

    /// The toast says so; the sign-in card never shows it later.
    @Test func aSignInAgainThatFailsKeepsTheSessionAndLeavesNoCardError() async throws {
        let (h, model) = try await Harness.signedIn()

        #expect(await model.signInAgain { _ in throw URLError(.notConnectedToInternet) } == .failed(.unavailable))
        #expect(model.phase == .signedIn)
        #expect(model.signInError == nil)
        #expect(await h.server.revoked.isEmpty)
    }

    @Test func anotherAccountAtTheSheetSignsOutRatherThanMixingTwoMembers() async throws {
        let (h, model) = try await Harness.signedIn()
        let other = Data(#"{"createdAt":"2024-11-03T10:00:00.000Z","email":null,"id":"01STUBOTHER000000000000000","name":null,"region":"US","username":"sam","welcomeSeen":true}"#.utf8)
        await h.server.answerAPI { _ in (200, [:], other) }

        #expect(await model.signInAgain { try await h.server.authorize($0) } == .otherAccount)
        #expect(model.phase == .signedOut)
        #expect(try h.store.read() == nil)
        #expect(await h.server.revoked.count == 2)
    }

    /// Who signed in is unknown when `/me` doesn't answer: the member kept
    /// from before proves nothing, so nobody's passkey is added.
    @Test func aSignInWhoseMemberCantBeReadSignsOut() async throws {
        let (h, model) = try await Harness.signedIn()
        await h.server.answerAPI { _ in (503, [:], Data()) }

        #expect(await model.signInAgain { try await h.server.authorize($0) } == .failed(.unavailable))
        #expect(model.phase == .signedOut)
        #expect(try h.store.read() == nil)
    }

    /// A `/me` still out from before the sheet carries the old member: the
    /// new session reads its own instead of joining it.
    @Test func aReadFromBeforeTheSheetNeverSpeaksForTheNewSession() async throws {
        let (h, model) = try await Harness.signedIn()
        let alex = try Contract.data("app/me/member.json")
        let sam = try Fixture.data("app/me/member.json") { object in
            object["id"] = "01STUBOTHER000000000000000"
            object["username"] = "sam"
        }
        let gate = ManualGate()
        let asked = CallCounter()
        await h.server.onAPIPath { path in
            if path == "/api/app/me", asked.next() == 1 { await gate.wait() }
        }
        let old = try #require(try h.store.read()).accessToken
        await h.server.answerAPI { request in
            (200, [:], request.value(forHTTPHeaderField: "Authorization") == "Bearer \(old)" ? alex : sam)
        }
        let before = Task { await model.refresh() }
        await gate.waitUntilEntered()

        let again = Task { await model.signInAgain { try await h.server.authorize($0) } }
        try await waitUntil { await h.server.requests(to: "/api/app/me").count > 2 }
        await gate.release()

        #expect(await again.value == .otherAccount)
        await before.value
        #expect(model.phase == .signedOut)
    }

    /// At the limit the options are refused before the platform is asked.
    @Test func atTheLimitThePlatformIsNeverAsked() async throws {
        let (h, model) = try await Harness.signedIn()
        await h.server.answerAPI { _ in (409, [:], Data(#"{"error":"PasskeyLimit"}"#.utf8)) }
        var asked = false

        let outcome = await model.addPasskey(name: "iPhone") { _ in
            asked = true
            return Self.registration
        }

        #expect(outcome == .limit)
        #expect(!asked)
    }

    // MARK: Rename and remove

    @Test func renamingSendsTheTrimmedNameToThePasskeysPath() async throws {
        let (h, model) = try await Harness.signedIn()
        await h.server.answerAPI { _ in (200, [:], Data(Self.listed.utf8)) }

        let outcome = await model.renamePasskey("c3R1Yi1wYXNza2V5LWFsZXgtbWFj", to: "  Work Mac ")

        #expect(outcome == .changed(try Self.decoder.decode(Passkeys.self, from: Data(Self.listed.utf8))))
        let sent = try #require(await h.server.requests.last { $0.httpMethod == "PATCH" })
        #expect(sent.url?.path() == "/api/app/me/passkeys/c3R1Yi1wYXNza2V5LWFsZXgtbWFj")
        #expect(try Self.decoder.decode([String: String].self, from: sent.httpBody ?? Data()) == ["name": "Work Mac"])
        #expect(model.stored(.passkeys) != nil)
    }

    @Test func removingDeletesThePasskeysPath() async throws {
        let (h, model) = try await Harness.signedIn()
        await h.server.answerAPI { _ in (200, [:], Data(Self.listed.utf8)) }

        let outcome = await model.removePasskey("c3R1Yi1wYXNza2V5LWFsZXgtbWFj")

        #expect(outcome == .changed(try Self.decoder.decode(Passkeys.self, from: Data(Self.listed.utf8))))
        let sent = try #require(await h.server.requests.last { $0.httpMethod == "DELETE" })
        #expect(sent.url?.path() == "/api/app/me/passkeys/c3R1Yi1wYXNza2V5LWFsZXgtbWFj")
    }

    /// An id is a credential id, base64url: anything else is never sent,
    /// so it can't reach past its own path segment.
    @Test(arguments: ["../me", "a/b", "a b", "a%2Fb", ""])
    func anIdThatIsntBase64URLIsNeverSent(_ id: String) async throws {
        let (h, model) = try await Harness.signedIn()
        await h.server.answerAPI { _ in (200, [:], Data(Self.listed.utf8)) }

        #expect(await model.removePasskey(id) == .failed)
        #expect(await model.renamePasskey(id, to: "Mac") == .failed)
        #expect(await h.server.requests.contains { $0.httpMethod == "DELETE" || $0.httpMethod == "PATCH" } == false)
    }

    @Test(arguments: [(404, PasskeyChangeOutcome.gone), (502, .failed), (400, .failed)])
    func aRefusedChangeSaysSo(_ status: Int, _ expected: PasskeyChangeOutcome) async throws {
        let (h, model) = try await Harness.signedIn()
        await h.server.answerAPI { _ in (status, [:], Data(#"{"error":"Failed"}"#.utf8)) }

        #expect(await model.renamePasskey("id", to: "Mac") == expected)
        #expect(await model.removePasskey("id") == expected)
        #expect(model.phase == .signedIn)
    }

    @Test func anEmptyNameIsNeverSent() async throws {
        let (h, model) = try await Harness.signedIn()

        #expect(await model.renamePasskey("id", to: "   ") == .failed)
        #expect(await h.server.requests.contains { $0.httpMethod == "PATCH" } == false)
    }
}

/// How Settings words a passkey (the web's `PasskeyDates`): when it was
/// added and last used, in the web's relative days, in the viewer's zone.
struct PasskeyWordsTests {
    /// 2026-12-04 12:00 UTC.
    private let now = Date(timeIntervalSince1970: 1_796_385_600)

    @Test func aPasskeyNeverUsedSaysWhenItWasAdded() {
        let passkey = Passkey(id: "a", name: "Mac", createdAt: "2026-11-03T09:00:00.000Z", lastUsedAt: nil)
        #expect(passkey.line(now: now, timeZone: .gmt) == "Added Nov 3 · Not used yet")
    }

    @Test func aPasskeyUsedSaysWhenToo() {
        let passkey = Passkey(id: "a", name: "iPhone", createdAt: "2025-10-03T18:20:00Z", lastUsedAt: "2026-12-03T08:15:00.000Z")
        #expect(passkey.line(now: now, timeZone: .gmt) == "Added Oct 3, 2025 · Last used yesterday")
    }

    @Test func addedTodayAndUsedToday() {
        let passkey = Passkey(id: "a", name: "iPhone", createdAt: "2026-12-04T09:00:00.000Z", lastUsedAt: "2026-12-04T11:00:00.000Z")
        #expect(passkey.line(now: now, timeZone: .gmt) == "Added today · Last used today")
    }

    /// Late on Dec 3 in UTC is already Dec 4 in Amsterdam, and Dec 3 in
    /// Los Angeles is two days back on the clock but yesterday there.
    @Test func theDaysAreTheViewersOwn() throws {
        let lateUTC = Passkey(id: "a", name: "iPhone", createdAt: "2026-12-03T23:30:00.000Z", lastUsedAt: nil)
        #expect(lateUTC.line(now: now, timeZone: .gmt) == "Added yesterday · Not used yet")
        #expect(lateUTC.line(now: now, timeZone: try #require(TimeZone(identifier: "Europe/Amsterdam"))) == "Added today · Not used yet")
        let early = Passkey(id: "a", name: "iPhone", createdAt: "2026-12-02T05:00:00.000Z", lastUsedAt: nil)
        // Dec 1, 21:00 in Los Angeles, with now Dec 4, 04:00 there: Tue.
        #expect(early.line(now: now, timeZone: try #require(TimeZone(identifier: "America/Los_Angeles"))) == "Added Tue · Not used yet")
    }

    @Test func theAnswersWordsComeBeforeTheDays() {
        let passkey = Passkey(id: "a", name: "Mac", createdAt: "2026-11-03T09:00:00.000Z", lastUsedAt: nil)
        let words = PasskeyWords.Dates(added: "Made", lastUsed: "Used", unused: "Never used")
        #expect(passkey.line(now: now, words: words, timeZone: .gmt) == "Made Nov 3 · Never used")
    }

    /// An instant this build can't read leaves its words out, never a wrong date.
    @Test func anUnreadableInstantIsLeftOut() {
        let passkey = Passkey(id: "a", name: "iPhone", createdAt: "soon", lastUsedAt: "later")
        #expect(passkey.line(now: now, timeZone: .gmt) == "")
    }
}
