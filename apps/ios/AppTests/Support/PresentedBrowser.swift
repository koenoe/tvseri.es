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

    func open() async throws -> URL? {
        try await BrowserSheet.open(URL(string: "https://example.com")!, callback: .customScheme("localprobe")) { session, completion in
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
        answer?(Self.callback, nil)
    }
}
