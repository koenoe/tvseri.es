@testable import Core
import Foundation
import Testing

/// Finish setting up and the profile's empty states warm the welcome as
/// they appear; they appear on every return to Home and the profile, so the
/// warming runs once per signed-in session and account.
@MainActor
struct WelcomePrewarmTests {
    private func signedIn() async throws -> (Harness, AppModel) {
        let h = Harness()
        try await h.signIn()
        let welcome = try Contract.data("app/welcome/new-member.json")
        let services = try Contract.data("app/settings-services/member.json")
        let watching = try Contract.data("app/welcome-suggestions/watching.json")
        let topRated = try Contract.data("app/welcome-suggestions/top-rated.json")
        await h.server.answerAPI { request in
            let list = URLComponents(url: request.url!, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "list" }?.value
            return switch request.url?.path() {
            case "/api/app/welcome": (200, ["ETag": #"W/"w1""#], welcome)
            case "/api/app/me/watch-providers": (200, ["ETag": #"W/"s1""#], services)
            case "/api/app/welcome/suggestions": (200, [:], list == "watching" ? watching : topRated)
            default: (404, [:], Data())
            }
        }
        return (h, h.model())
    }

    private func reads(_ h: Harness) async -> [String] {
        await h.server.requests.compactMap { request in
            guard request.url?.host() == FakeServer.apiHost else { return nil }
            let list = URLComponents(url: request.url!, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "list" }?.value
            return [request.url?.path(), list].compactMap(\.self).joined(separator: "?")
        }
    }

    /// The bug: every return to Home or the profile asked three or four
    /// answers again.
    @Test func aReturnToHomeWarmsNothingAgain() async throws {
        let (h, model) = try await signedIn()

        await WelcomeSession.prewarm(model: model, target: .watching)
        let first = await reads(h)
        await WelcomeSession.prewarm(model: model, target: .watching)
        await WelcomeSession.prewarm(model: model, target: .services)

        #expect(first.contains("/api/app/welcome"))
        #expect(first.contains("/api/app/welcome/suggestions?watching"))
        #expect(await reads(h) == first)
    }

    @Test func aRowLeadingIntoWatchedWarmsOnlyItsTabAfterwards() async throws {
        let (h, model) = try await signedIn()

        await WelcomeSession.prewarm(model: model, target: .watching)
        let before = await reads(h).count
        await WelcomeSession.prewarm(model: model, target: .watched)
        let after = await reads(h)
        await WelcomeSession.prewarm(model: model, target: .watched)

        #expect(after.dropFirst(before).contains("/api/app/welcome/suggestions?top-rated"))
        #expect(!after.dropFirst(before).contains("/api/app/welcome/suggestions?watching"))
        #expect(await reads(h) == after)
    }

    /// The warmed suggestions are the ones the welcome asks for: its first
    /// frame paints them from memory.
    @Test func theWelcomePaintsWhatThePrewarmRead() async throws {
        let (_, model) = try await signedIn()

        await WelcomeSession.prewarm(model: model, target: .watching)
        let session = WelcomeSession(at: .watching)
        session.paint(model: model)

        #expect(session.catalogue?.region == "GB")
        #expect(!session.grid(.watching).tiles.isEmpty)
    }

    @Test func aNewSessionOrAccountWarmsAgain() {
        var prewarms = WelcomePrewarms()
        #expect(prewarms.needed(for: .watching, session: 1, account: "a") == [.base])
        prewarms.warmed([.base], session: 1, account: "a")
        #expect(prewarms.needed(for: .watching, session: 1, account: "a").isEmpty)
        #expect(prewarms.needed(for: .watched, session: 1, account: "a") == [.watched])
        // Signed out and in again: the screen loader's session moved on.
        #expect(prewarms.needed(for: .watching, session: 2, account: "a") == [.base])
        prewarms.warmed([.base], session: 2, account: "a")
        // Another account.
        #expect(prewarms.needed(for: .watching, session: 2, account: "b") == [.base])
        // A prewarm that finished after its session ended counts for nothing.
        prewarms.warmed([.base], session: 1, account: "a")
        #expect(prewarms.needed(for: .watching, session: 2, account: "b") == [.base])
    }

    /// A prewarm whose words didn't load warms again on the next appearance.
    @Test func aFailedPrewarmWarmsAgain() async throws {
        let h = Harness()
        try await h.signIn()
        await h.server.answerAPI { _ in (500, [:], Data()) }
        let model = h.model()

        await WelcomeSession.prewarm(model: model)
        let first = await reads(h).count
        await WelcomeSession.prewarm(model: model)

        #expect(await reads(h).count > first)
    }
}
