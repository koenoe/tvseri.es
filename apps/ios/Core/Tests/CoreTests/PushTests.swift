@testable import Core
import Foundation
import Testing

/// Messages on this phone: who it is registered for, from iOS's answer to
/// the end of the session.
@MainActor
struct PushTests {
    private static let address = Data([0x0a, 0xff, 0x10])
    private static let devices = "/api/app/me/devices"
    private static let remove = "/api/app/me/devices/remove"

    private struct Sent: Equatable {
        let path: String
        let bearer: String?
        let body: [String: String]
    }

    /// What the server was told of the phone, in order
    private func sent(_ h: Harness) async -> [Sent] {
        await h.server.requests.compactMap { request in
            guard let path = request.url?.path(), path.hasPrefix(Self.devices) else { return nil }
            let body = request.httpBody.flatMap { try? JSONDecoder().decode([String: String].self, from: $0) } ?? [:]
            return Sent(path: path, bearer: request.value(forHTTPHeaderField: "Authorization"), body: body)
        }
    }

    private func signedIn(_ push: RecordingPush) async throws -> (Harness, AppModel, Tokens) {
        let h = Harness(push: push)
        let tokens = try await h.signIn()
        try await h.answerMe()
        let model = h.model()
        await model.refresh()
        return (h, model, tokens)
    }

    @Test func nothingIsAskedOrSentUntilTheMemberPresses() async throws {
        let push = RecordingPush()
        let (h, model, _) = try await signedIn(push)

        #expect(model.pushPermission == .unasked)
        #expect(push.log.isEmpty)
        #expect(await sent(h).isEmpty)
    }

    @Test func aYesRegistersThePhoneWithTheMembersHours() async throws {
        let push = RecordingPush()
        let (h, model, tokens) = try await signedIn(push)

        await model.askForNotifications()
        await model.registerPhone(Self.address)

        #expect(model.pushPermission == .on)
        #expect(push.log == ["ask", "register"])
        #expect(await sent(h) == [
            Sent(path: Self.devices, bearer: "Bearer \(tokens.accessToken)", body: ["environment": "sandbox", "timeZone": TimeZone.current.identifier, "token": "0aff10"]),
        ])
    }

    @Test func aNoIsKeptAndNeverAskedAgain() async throws {
        let push = RecordingPush(answer: .denied)
        let (_, model, _) = try await signedIn(push)

        await model.askForNotifications()
        await model.askForNotifications()

        #expect(model.pushPermission == .denied)
        #expect(push.log.count(where: { $0 == "ask" }) == 1)
        #expect(!push.log.contains("register"))
    }

    @Test func everyLaunchAsksAppleForTheAddressAgainAndSendsItOnceADay() async throws {
        let push = RecordingPush(.on)
        let (h, model, _) = try await signedIn(push)
        await model.registerPhone(Self.address)

        await model.refresh()
        await model.registerPhone(Self.address)
        #expect(push.log == ["register", "register"])
        #expect(await sent(h).count == 1)

        h.clock.advance(by: 24 * 60 * 60)
        await model.registerPhone(Self.address)
        #expect(await sent(h).count == 2)

        await model.registerPhone(Data([0x01]))
        #expect(await sent(h).last?.body["token"] == "01")
    }

    @Test func anAddressTheServerDidntGetIsSentAgain() async throws {
        let (h, model, _) = try await signedIn(RecordingPush(.on))
        await h.server.answerAPI { _ in (503, [:], Data()) }
        await model.registerPhone(Self.address)

        try await h.answerMe()
        await model.registerPhone(Self.address)

        #expect(await sent(h).count == 2)
    }

    @Test func turnedOffInIOSThePhoneIsUnregisteredAndForgotten() async throws {
        let push = RecordingPush(.on)
        let (h, model, _) = try await signedIn(push)
        await model.registerPhone(Self.address)

        push.change(to: .denied)
        await model.refresh()

        #expect(model.pushPermission == .denied)
        #expect(push.log.last == "unregister")
        #expect(await sent(h).last?.path == Self.remove)
    }

    @Test func signingOutTakesThePhoneBackOnceTheSessionHasEnded() async throws {
        let push = RecordingPush(.on)
        let (h, model, tokens) = try await signedIn(push)
        await model.registerPhone(Self.address)
        let store = h.store
        await h.server.onAPIRequest { #expect((try? store.read()) == .some(nil), "signed out first") }

        await model.signOut()

        #expect(await sent(h).last == Sent(path: Self.remove, bearer: "Bearer \(tokens.accessToken)", body: ["token": "0aff10"]))
        for _ in 0..<100 where push.log.last != "unregister" { await Task.yield() }
        #expect(push.log.last == "unregister")
    }

    @Test func anEndWithoutASessionStillUnregistersThePhone() async throws {
        let push = RecordingPush(.on)
        let (h, model, _) = try await signedIn(push)
        await h.server.answerAPI { _ in (401, [:], Data(#"{"error":"AccountGone"}"#.utf8)) }

        await model.refresh()

        #expect(model.phase == .signedOut)
        for _ in 0..<100 where push.log.last != "unregister" { await Task.yield() }
        #expect(push.log.last == "unregister")
    }

    @Test func anAddressThatComesAfterTheSignOutGoesNowhere() async throws {
        let (h, model, _) = try await signedIn(RecordingPush(.on))
        await model.signOut()

        await model.registerPhone(Self.address)

        #expect(await sent(h).isEmpty)
    }

    @Test func aTapWaitsForTheShellAndGoesWithTheSession() async throws {
        let (_, model, _) = try await signedIn(RecordingPush(.on))
        let message = try #require(PushMessage(userInfo: ["message": ["open": ["screen": "circle"]]]))

        model.tapped(message)
        #expect(model.tappedPlace == .circle)
        model.openedTappedPlace()
        #expect(model.tappedPlace == nil)

        model.tapped(message)
        await model.endSession()
        #expect(model.tappedPlace == nil)
    }

    @Test func connectedAppsClearTheOneOnTheIconOnceNoneNeedsTheMember() async throws {
        let push = RecordingPush(.on)
        let (h, model, _) = try await signedIn(push)

        await h.server.answerAPI { _ in (200, [:], (try? Contract.data("app/connections/signed-out.json")) ?? Data()) }
        _ = try await model.loadConnectedApps(joining: false)
        #expect(!push.log.contains("clear badge"))

        await h.server.answerAPI { _ in (200, [:], (try? Contract.data("app/connections/linked.json")) ?? Data()) }
        _ = try await model.loadConnectedApps(joining: false)
        #expect(push.log.contains("clear badge"))
    }
}
