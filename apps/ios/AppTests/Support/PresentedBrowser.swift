import AuthenticationServices
import Testing
import UIKit
@testable import tvseries

/// Stand in only for AuthenticationServices. Present a real UIKit child on
/// the supplied anchor so dismissal and the callback can run independently.
@MainActor
final class PresentedBrowser {
    static let callback = URL(string: "localprobe://completed")!
    let page = UIViewController()
    private var answer: BrowserSheet.Completion?
    /// What the page answers: a sign-in request's own redirect with a code,
    /// `callback` for any other page.
    private var redirect = PresentedBrowser.callback

    func open(_ url: URL = URL(string: "https://example.com")!) async throws -> URL? {
        let asked = Dictionary(URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.map { ($0.name, $0.value ?? "") } ?? []) { $1 }
        if let back = asked["redirect_uri"], let state = asked["state"], let signedIn = URL(string: "\(back)?code=demo&state=\(state)") {
            redirect = signedIn
        }
        return try await BrowserSheet.open(url, callback: .customScheme("localprobe")) { session, completion in
            answer = completion
            guard let anchor = session.presentationContextProvider?.presentationAnchor(for: session) else { return false }
            let parent = SnapshotWindow.presented(in: anchor) ?? anchor.rootViewController
            parent?.present(page, animated: false)
            return true
        }
    }

    func waitForPage() async throws {
        let visible = await SnapshotWindow.frames(until: {
            page.viewIfLoaded?.window != nil && !page.isBeingPresented && page.transitionCoordinator == nil
        })
        if !visible { cancel() }
        try #require(visible)
    }

    func cancel() {
        answer?(nil, nil)
    }

    func succeed() {
        answer?(redirect, nil)
    }
}
