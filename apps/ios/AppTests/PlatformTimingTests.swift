import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    @Suite(.timeLimit(.minutes(1)))
    struct PlatformTimingTests {
        @Test func aPresentedPageReceivesTouches() async throws {
            let browser = PresentedBrowser()
            let result = Task { try await browser.open() }
            defer { browser.cancel() }
            try await browser.waitForPage()
            let page = try #require(browser.page.viewIfLoaded)
            let window = try #require(page.window)
            let point = page.convert(CGPoint(x: page.bounds.midX, y: page.bounds.midY), to: window)
            #expect(window.hitTest(point, with: nil)?.isDescendant(of: page) == true)
            browser.page.dismiss(animated: false)
            browser.cancel()
            #expect(try await result.value == nil)
        }

        @Test func theAnswerCanFollowTheDismissal() async throws {
            let browser = PresentedBrowser()
            let result = Task { try await browser.open() }
            try await browser.waitForPage()
            browser.page.dismiss(animated: false)
            try #require(await SnapshotWindow.frames(until: { browser.page.viewIfLoaded?.window == nil }))
            try await Task.sleep(for: .milliseconds(80))
            browser.succeed()
            #expect(try await result.value == PresentedBrowser.callback)
        }

        @Test func aDismissalWithoutAnAnswerFreesTheNextRequest() async throws {
            let browser = PresentedBrowser()
            let result = Task { try await browser.open() }
            try await browser.waitForPage()
            browser.page.dismiss(animated: false)
            #expect(try await result.value == nil)
            let next: Bool? = try await WindowAnchor.present { _, finish in finish(.success(true)) }
            #expect(next == true)
        }

        @Test func anAnswerBeforeDismissalKeepsThePageUntilItLeaves() async throws {
            let browser = PresentedBrowser()
            let result = Task { try await browser.open() }
            try await browser.waitForPage()
            browser.succeed()
            #expect(try await result.value == PresentedBrowser.callback)
            await SnapshotWindow.frames(4)
            #expect(browser.page.viewIfLoaded?.window?.isHidden == false)
            browser.page.dismiss(animated: false)
            #expect(await SnapshotWindow.frames(until: { browser.page.viewIfLoaded?.window == nil }))
        }

        @Test func aSecondRequestStartsBackOnTheAppWindow() async throws {
            let source = try SnapshotWindow.show(Color.black, in: SnapshotWindow.tall)
            defer { source.isHidden = true }
            await SnapshotWindow.settle()
            var windows: [UIWindow] = []
            #expect(source.isKeyWindow)
            for _ in 0..<2 {
                let browser = PresentedBrowser()
                let result = Task { try await browser.open() }
                try await browser.waitForPage()
                windows.append(try #require(browser.page.viewIfLoaded?.window))
                browser.page.dismiss(animated: true)
                browser.succeed()
                #expect(try await result.value == PresentedBrowser.callback)
                #expect(source.isKeyWindow)
            }
            #expect(await SnapshotWindow.frames(until: {
                windows.allSatisfy { $0.isHidden && $0.windowScene == nil }
            }))
            #expect(source.isKeyWindow)
        }

        @Test func aForegroundInactiveSceneStillStartsARequest() async throws {
            let result: Bool? = try await WindowAnchor.present(activationState: { _ in .foregroundInactive }) { _, finish in
                finish(.success(true))
            }
            #expect(result == true)
        }
    }
}
