import Core
import SwiftUI
import Testing
import UIKit
import WebKit
@testable import tvseries

extension WindowSuites {
    /// The sign-in's web page (`ConnectionWebPage`) against WebKit itself:
    /// what it lets open, what it tells, the sessions it reads and the
    /// questions it answers. Each test's store is its own, and forgotten.
    @MainActor
    struct ConnectionWebPageTests {
        /// Each test's own service, so no test's jar is another's
        private let service = "test-\(UUID().uuidString.prefix(8).lowercased())"

        /// A sign-in that opens in a new window (a provider's) opens in the same page: WebKit drops it unless the page takes it.
        @Test func aLinkThatAsksForANewWindowOpensInTheSamePage() async throws {
            let page = ConnectionWebPage(service: service)
            try await show("<a id=go target=_blank href='about:blank#popup'>go</a>", at: "https://service.test/start", in: page)
            _ = try await page.page.callJavaScript("document.getElementById('go').click(); return 1")
            let there = { page.page.url?.absoluteString == "about:blank#popup" }
            #expect(await SnapshotWindow.frames(until: there, limit: 240), "dropped: \(page.page.url?.absoluteString ?? "nil")")
            await ConnectionWebPage.forget(service)
        }

        /// A page on its way in is "opening" until it lands; each landing is told, and the ways back and on are read again.
        @Test func aPageThatLandsIsToldAndTheWaysBackAndOnAreRead() async throws {
            let page = ConnectionWebPage(service: service)
            var landings = 0
            page.onSettle = { landings += 1 }
            #expect(page.opening, "nothing on show yet")

            try await show("<html><body>first</body></html>", at: "https://service.test/first", in: page)
            #expect(await SnapshotWindow.frames(until: { !page.opening && landings >= 1 }, limit: 240), "the first page didn't land")
            // The page WebKit starts on is no page to go back to
            #expect(page.ways == ConnectionWebPage.Ways(back: nil, forward: nil))

            try await show("<html><body>second</body></html>", at: "https://service.test/second", in: page)
            let back = { page.ways.back?.url.absoluteString == "https://service.test/first" }
            #expect(await SnapshotWindow.frames(until: { back() && landings >= 2 }, limit: 240), "no way back, told \(landings) times")

            page.goBack()
            let first = { page.page.url?.absoluteString == "https://service.test/first" && page.ways.forward?.url.absoluteString == "https://service.test/second" }
            #expect(await SnapshotWindow.frames(until: first, limit: 240), "Back didn't go: \(page.page.url?.absoluteString ?? "nil")")
            page.goForward()
            let second = { page.page.url?.absoluteString == "https://service.test/second" && page.ways.forward == nil }
            #expect(await SnapshotWindow.frames(until: second, limit: 240), "Forward didn't go")
            await ConnectionWebPage.forget(service)
        }

        /// A page that can't open is said, and Try again loads it afresh.
        @Test func aPageThatCantOpenSaysSoAndTryAgainLoadsItAnew() async throws {
            let page = ConnectionWebPage(service: service)
            // A port no browser may open: refused before any network
            let refused = try #require(URL(string: "https://127.0.0.1:1/"))
            page.show(refused)
            #expect(page.opening, "on its way in")
            #expect(await SnapshotWindow.frames(until: { page.failed }, limit: 240), "a page that didn't open isn't said")
            #expect(await SnapshotWindow.frames(until: { !page.opening }, limit: 240))

            page.reload()
            #expect(!page.failed, "cleared while it loads again")
            #expect(await SnapshotWindow.frames(until: { page.failed }, limit: 240), "and said again")
            await ConnectionWebPage.forget(service)
        }

        /// The service's own session is read from the service's own store, kept for the next sign-in and gone after a disconnect; no other service's jar holds it.
        @Test func theServicesOwnSessionIsKeptForItsNextSignInAndForgottenWithIt() async throws {
            let reading = ConnectionLinkCode.Reading.cookies(domain: "service.test", session: "sid")
            let page = ConnectionWebPage(service: service)
            try await show("<html><body>in</body></html>", at: "https://service.test/", in: page)
            _ = try await page.page.callJavaScript("document.cookie = 'sid=v=2; path=/; secure'; return 1")
            #expect(await session(in: page, reading) == "v=2", "the cookie the page set isn't read")

            // The next sign-in finds it: the store lasts between them
            let next = ConnectionWebPage(service: service)
            #expect(await session(in: next, reading) == "v=2")
            // Another service's jar never holds it
            let other = ConnectionWebPage(service: "\(service)-other")
            #expect(await session(in: other, reading) == nil)

            // The page may still be up when the session ends (a sign-out under a sign-in)
            await ConnectionWebPage.forget(service)
            #expect(await session(in: page, reading) == nil, "the disconnect forgot the session")
            await ConnectionWebPage.forget("\(service)-other")
        }

        /// Disney+'s session is read where it is, in the site's storage, by the script the server sent with the code: its token, the site's "signed out", nothing off the site, and a token nearly spent renewed with what the code brought.
        @Test func disneysSessionIsReadFromTheSitesOwnStorage() async throws {
            // The read as a code hands it over
            let code = try JSONDecoder().decode(
                ConnectionLinkCode.self,
                from: Data(Self.contract("connections-link-code/disney-sync").utf8)
            )
            guard case let .storage(storage) = code.signIn.reading else {
                Issue.record("Disney+ keeps its sign-in in the site's storage")
                return
            }
            let client = try #require(storage.read.arguments["clientId"]?.stringValue)
            let renewal = try #require(storage.read.arguments["renewal"]?.objectValue)
            let renewalURL = try #require(renewal["url"]?.stringValue)
            let renewalKey = try #require(renewal["clientKey"]?.stringValue)
            let token = Self.jwt(expiresIn: 86_400)
            let stored = "JSON.stringify({ context: { refreshToken: 'r-1', token: '\(token)' } })"
            let page = ConnectionWebPage(service: service)
            try await show(Self.disneyPage(access: stored, profile: true, client: client), at: "https://www.disneyplus.com/home", in: page)
            #expect(await page.read(.storage(storage)) == .storage(ConnectionStorage(accessToken: token, country: "GB", kids: false, profileId: "p-1")))

            // Signed out: no refresh token stored, in the site's own word
            try await show(Self.disneyPage(access: "null", profile: false, client: client), at: "https://www.disneyplus.com/home", in: page)
            #expect(await page.read(.storage(storage)) == .failed(.signedOut))

            // A session without a profile chosen
            try await show(Self.disneyPage(access: stored, profile: false, client: client), at: "https://www.disneyplus.com/home", in: page)
            #expect(await page.read(.storage(storage)) == .failed(.noProfile))

            // Another site on show: the service's storage isn't there to read
            try await show("<html><body>elsewhere</body></html>", at: "https://other.test/", in: page)
            #expect(await page.read(.storage(storage)) == nil)

            // A token nearly spent is renewed where the page is, asking the
            // renewal's own URL with its own key and headers
            let stale = "JSON.stringify({ context: { refreshToken: 'r-1', token: '\(Self.jwt(expiresIn: 60))' } })"
            let sdk = #"{"extensions":{"sdk":{"token":{"accessToken":"renewed"},"session":{"location":{"countryCode":"IE"},"profile":{"kidsModeEnabled":true}}}}}"#
            try await show(Self.disneyPage(access: stale, profile: true, client: client, renewalAnswer: sdk), at: "https://www.disneyplus.com/home", in: page)
            #expect(await page.read(.storage(storage)) == .storage(ConnectionStorage(accessToken: "renewed", country: "IE", kids: true, profileId: "p-1")))
            let asked = try await Self.renewalAsked(in: page)
            #expect(asked.url == renewalURL, "\(asked)")
            #expect(asked.headers["x-bamsdk-client-id"] == client, "\(asked)")
            #expect(asked.headers["authorization"] == renewalKey, "\(asked)")

            // The renewal leaves out the session: the stored one's country and kids flag stand
            try await show(
                Self.disneyPage(access: stale, profile: true, client: client, renewalAnswer: #"{"extensions":{"sdk":{"token":{"accessToken":"renewed"}}}}"#),
                at: "https://www.disneyplus.com/home", in: page
            )
            #expect(await page.read(.storage(storage)) == .storage(ConnectionStorage(accessToken: "renewed", country: "GB", kids: false, profileId: "p-1")))

            // The service's refusal of the refresh token is signed out; another refusal isn't
            let refused = #"{"errors":[{"code":"invalid_grant"}]}"#
            try await show(Self.disneyPage(access: stale, profile: true, client: client, renewalAnswer: refused), at: "https://www.disneyplus.com/home", in: page)
            #expect(await page.read(.storage(storage)) == .failed(.signedOut))
            let unavailable = #"{"errors":[{"extensions":{"code":"something-else"}}]}"#
            try await show(Self.disneyPage(access: stale, profile: true, client: client, renewalAnswer: unavailable), at: "https://www.disneyplus.com/home", in: page)
            #expect(await page.read(.storage(storage)) == .failed(.testReadFailed))
            await ConnectionWebPage.forget(service)
        }

        /// A page's own question (a confirm) is the system's dialog over it, and the page gets the member's answer: OK a yes, a dialog dismissed a No. Dropped, the service reads a No it never asked.
        @Test func aPagesOwnQuestionIsTheSystemsDialogAndItsAnswer() async throws {
            let page = ConnectionWebPage(service: service)
            // The page and its questions, as the sign-in shows them
            let window = try SnapshotWindow.show(
                WebView(page.page)
                    .frame(width: 320, height: 480)
                    .modifier(ConnectionPageQuestions(page: page)),
                in: SnapshotWindow.tall
            )
            defer { window.isHidden = true }
            try await show("<button id=go onclick=\"window.answer = confirm('Leave the page?')\">go</button>", at: "https://service.test/", in: page)
            fire("document.getElementById('go').click(); return 1", in: page)
            #expect(await SnapshotWindow.frames(until: { page.isAsked }, limit: 240), "the page's confirm never reached the page")
            let presented = { Dialog.shown(in: window) }
            #expect(await SnapshotWindow.frames(until: { presented() != nil }, limit: 240), "the page's question isn't shown")
            let dialog = try #require(presented())
            // The page's words are the alert's title
            #expect(dialog.title == "Leave the page?")
            #expect(dialog.message == nil)
            #expect(dialog.actions.map(\.title) == ["OK", "Cancel"])

            page.answerAsked(true)
            #expect(await answer(in: page) == "true", "OK is a yes")

            // Asked again, and dismissed instead of answered
            await SnapshotWindow.frames(20)
            fire("delete window.answer; document.getElementById('go').click(); return 1", in: page)
            #expect(await SnapshotWindow.frames(until: { page.isAsked && presented() != nil }, limit: 240), "the second confirm didn't show")
            window.rootViewController?.presentedViewController?.dismiss(animated: false)
            #expect(await answer(in: page) == "false", "a dialog dismissed is a No")
            await ConnectionWebPage.forget(service)
        }

        /// The app's own session ending forgets each service's store by name, and with none kept asks WebKit for nothing.
        @Test func signingOutForgetsEveryKeptStoreByName() async throws {
            let reading = ConnectionLinkCode.Reading.cookies(domain: "service.test", session: "sid")
            let page = ConnectionWebPage(service: service)
            try await show("<html><body>in</body></html>", at: "https://service.test/", in: page)
            _ = try await page.page.callJavaScript("document.cookie = 'sid=v=2; path=/; secure'; return 1")
            #expect(await session(in: page, reading) == "v=2")

            await ConnectionWebPage.forgetAll()
            #expect(await session(in: page, reading) == nil, "the kept store is forgotten")
            // None kept now: once more is nothing asked
            await ConnectionWebPage.forgetAll()
        }

        /// The browser the service saw is the page's own.
        @Test func theBrowserTheServiceSawIsThePagesOwn() async throws {
            let page = ConnectionWebPage(service: service)
            let agent = await page.userAgent()
            #expect(agent?.contains("AppleWebKit") == true, "\(agent ?? "nil")")
            await ConnectionWebPage.forget(service)
        }

        // MARK: Hosts

        /// The session cookie's value as the page reads it: a moment after
        /// the page set it, and nil while there's none.
        private func session(in page: ConnectionWebPage, _ reading: ConnectionLinkCode.Reading) async -> String? {
            for _ in 0..<120 {
                if case let .cookies(found)? = await page.read(reading), let sid = found.first(where: { $0.name == "sid" }) {
                    return sid.value
                }
                await SnapshotWindow.frames(1)
            }
            return nil
        }

        /// The App API's answer from the contract (`contract/app/`).
        private static func contract(_ fixture: String) throws -> String {
            let url = URL(filePath: #filePath)
                .deletingLastPathComponent() // AppTests
                .deletingLastPathComponent() // ios
                .deletingLastPathComponent() // apps
                .deletingLastPathComponent() // repo root
                .appending(path: "contract/app/\(fixture).json")
            return try String(contentsOf: url, encoding: .utf8)
        }

        /// A page of `address`, answered as the network would have it: the
        /// service's site is on show, with its origin's cookies and storage,
        /// without the network.
        private func show(_ html: String, at address: String, in page: ConnectionWebPage) async throws {
            let url = try #require(URL(string: address))
            for try await _ in page.page.load(simulatedRequest: URLRequest(url: url), responseHTML: html) {}
        }

        /// Runs `script` without waiting for its answer: a page's own question
        /// holds its script until the member answers.
        private func fire(_ script: String, in page: ConnectionWebPage) {
            Task { _ = try? await page.page.callJavaScript(script) }
        }

        /// What the page's confirm came back with, once it did.
        private func answer(in page: ConnectionWebPage) async -> String? {
            for _ in 0..<120 {
                if let answer = try? await page.page.callJavaScript("return typeof window.answer === 'boolean' ? String(window.answer) : null") as? String {
                    return answer
                }
                await SnapshotWindow.frames(1)
            }
            return nil
        }

        /// What a renewal asked the service for, as the page's stand-in kept it
        private struct RenewalAsked: Decodable {
            var url: String
            var headers: [String: String]
        }

        private struct RenewedNothing: Error {}

        private static func renewalAsked(in page: ConnectionWebPage) async throws -> RenewalAsked {
            for _ in 0..<60 {
                if let json = try await page.page.callJavaScript("return window.renewalAsked ? JSON.stringify(window.renewalAsked) : null") as? String {
                    return try JSONDecoder().decode(RenewalAsked.self, from: Data(json.utf8))
                }
                await SnapshotWindow.frames(1)
            }
            throw RenewedNothing()
        }

        /// The keys Disney+'s SDK keeps a sign-in under (the read's script
        /// names them by `client`). `renewalAnswer`: the service's answer to a
        /// renewal, a JSON object the page serves in its place, and what it
        /// was asked.
        private static func disneyPage(access: String, profile: Bool, client: String, renewalAnswer: String? = nil) -> String {
            let renewal = renewalAnswer.map { answer in
                """
                window.fetch = async (url, init) => {
                  window.renewalAsked = { url: String(url), headers: init.headers };
                  return new Response(JSON.stringify(\(answer)), { headers: { 'content-type': 'application/json' } });
                };
                """
            }
            return """
            <html><body><script>
              localStorage.clear();
              localStorage.setItem('__bam_sdk_access--\(client)', \(access));
              if (\(profile)) {
                localStorage.setItem(
                  '__bam_sdk_session_info--\(client)',
                  JSON.stringify({ profile: { id: 'p-1', kidsModeEnabled: false }, location: { countryCode: 'GB' } }),
                );
              }
              \(renewal ?? "")
            </script></body></html>
            """
        }

        /// A JWT with `exp` so many seconds ahead: all the script reads of it.
        private static func jwt(expiresIn seconds: TimeInterval) -> String {
            let part = { (json: String) in Data(json.utf8).base64EncodedString() }
            let payload = #"{"exp":\#(Int(Date.now.timeIntervalSince1970 + seconds))}"#
            return "\(part(#"{"alg":"none"}"#)).\(part(payload)).sig"
        }
    }
}
