import Core
import Foundation
import Testing
import WebKit
@testable import tvseries

/// Done in the app's sign-in stays dimmed until the service's session
/// cookie is in the page's jar (the brief, 17 Dec): no Done that can only
/// answer "not signed in".
@MainActor
struct SignInDoneTests {
    @Test func doneWaitsForTheServicesSessionCookie() async throws {
        let signIn = try WindowSuites.ConnectedAppsSettingsTests.blankSignIn()
        let web = ConnectionWebPage(signIn: signIn)
        defer { web.close() }
        #expect(!web.signedIn, "Done lit before any sign-in")

        // Another cookie of the service's: still not signed in
        let other = try #require(HTTPCookie(properties: [.name: "unrelated", .value: "1", .domain: "." + signIn.cookieDomain, .path: "/"]))
        await web.store.httpCookieStore.setCookie(other)
        // A fixed window: Done staying dimmed is nothing to wait for.
        try await Task.sleep(for: .milliseconds(200))
        #expect(!web.signedIn, "Done lit on a cookie that isn't the session's")

        let session = try #require(HTTPCookie(properties: [.name: signIn.sessionCookie, .value: "test-only", .domain: "." + signIn.cookieDomain, .path: "/"]))
        await web.store.httpCookieStore.setCookie(session)
        for _ in 0..<100 where !web.signedIn {
            try await Task.sleep(for: .milliseconds(20))
        }
        #expect(web.signedIn, "Done stayed dimmed with the session cookie in the jar")
    }
}
