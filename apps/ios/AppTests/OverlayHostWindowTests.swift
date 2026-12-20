import AuthenticationServices
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The overlay host in a real window: each hand-over waits for SwiftUI's
    /// animation completion or UIKit's `onDismiss`, never a timer, so these
    /// check that those signals really come (with Reduce Motion too, where
    /// nothing animates) and that nothing wedges.
    @MainActor
    struct OverlayHostWindowTests {
        private enum Target: String, @MainActor DuoOverlay {
            case first, second

            var id: String { rawValue }
            var wideForm: DuoWideForm { .modal }
            var cardStyle: ClosedCardStyle { ClosedCardStyle(sizing: .fit) }
        }

        private func host(_ presenter: OverlayPresenter<Target>, toast: ToastCenter? = nil, fittedWidth: CGFloat? = nil) -> some View {
            Color.black.duoOverlays(presenter, toast: toast) { target in
                Text(target.rawValue)
            } cardHeader: { _ in
                EmptyView()
            } cardBody: { target, _ in
                Text(target.rawValue).frame(height: 120)
            } cardFill: { _, _ in
                Color.gray
            } panels: { target in
                WideModalOverlay(item: target, fittedWidth: fittedWidth, onClose: { presenter.close() }) { target in
                    Text(target.rawValue)
                } background: { _ in
                    Color.gray
                }
            }
        }

        @Test(arguments: [false, true])
        func aCardLeavesThenTheNextComes(reduceMotion: Bool) async throws {
            let presenter = OverlayPresenter<Target>()
            let window = try SnapshotWindow.show(host(presenter), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))
            presenter.reduceMotion = reduceMotion

            presenter.open(.first)
            await SnapshotWindow.frames(until: { presenter.cardTarget == .first }, limit: 360)
            presenter.open(.second)
            #expect(presenter.cardTarget == nil, "the first card leaves before the second comes")

            await SnapshotWindow.frames(until: { presenter.cardTarget == .second }, limit: 360)
            #expect(presenter.cardTarget == .second)
            #expect(!presenter.isDismissing)
        }

        /// The web sign-in over the other ways' sheet, closed: the platform
        /// answers as it starts to leave, and the sheet under it is closed
        /// on that answer. Closed at once, its dismissal never ended and
        /// nothing opened again (owner on an iPhone, 20 Dec).
        @Test func aSheetUnderTheWebSignInClosesAndOpensAgain() async throws {
            let presenter = OverlayPresenter<Target>()
            let window = try SnapshotWindow.show(host(presenter), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            let root = try #require(window.rootViewController)
            for round in 1...2 {
                presenter.open(.first)
                #expect(await SnapshotWindow.frames(until: { root.presentedViewController?.isBeingPresented == false }, limit: 360), "round \(round): the sheet never came")
                let web = UIViewController()
                var answer: BrowserSheet.Completion?
                let call = Task {
                    try await BrowserSheet.open(URL(filePath: "/"), callback: .customScheme("tvseries")) { _, _, completion in
                        answer = completion
                        root.presentedViewController?.present(web, animated: true)
                        return true
                    }
                }
                #expect(await SnapshotWindow.frames(until: { web.viewIfLoaded?.window != nil && !web.isBeingPresented }, limit: 360))
                web.dismiss(animated: true)
                answer?(nil, ASWebAuthenticationSessionError(.canceledLogin))
                #expect(try await call.value == nil)
                #expect(web.presentingViewController == nil, "round \(round): answered with the web sheet still up")
                presenter.close()
                #expect(await SnapshotWindow.frames(until: { !presenter.isDismissing }, limit: 360), "round \(round): the sheet's close never ended")
            }
        }

        /// Open wide a modal card, fitted (the no-scene Sign in's, 400 pt)
        /// or full width, never shares the screen with the host's toast: the
        /// host leaves a modal's toast to the modal (`coversToast`), so the
        /// card can't cover one, and the toast comes back as the card goes.
        @Test(arguments: [400, nil] as [CGFloat?])
        func aModalCardNeverSitsOverTheHostsToast(fittedWidth: CGFloat?) async throws {
            let presenter = OverlayPresenter<Target>()
            let toast = ToastCenter()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let window = try SnapshotWindow.show(host(presenter, toast: toast, fittedWidth: fittedWidth), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            toast.show("Saved", isError: false)
            #expect(await SnapshotWindow.frames(until: { (SnapshotFrames.mounted["toast"] ?? 0) > 0 }, limit: 240), "the toast never showed")

            presenter.open(.first)
            #expect(await SnapshotWindow.frames(until: { (SnapshotFrames.mounted["overlay-surface"] ?? 0) > 0 }, limit: 360), "the card never came")
            #expect(await SnapshotWindow.frames(until: { (SnapshotFrames.mounted["toast"] ?? 0) == 0 }, limit: 60), "the toast stayed under or over the card")

            presenter.close()
            #expect(await SnapshotWindow.frames(until: { (SnapshotFrames.mounted["toast"] ?? 0) > 0 }, limit: 360), "the toast didn't come back once the card went")
        }

        @Test(arguments: [false, true])
        func aPanelLeavesThenTheNextComes(reduceMotion: Bool) async throws {
            let presenter = OverlayPresenter<Target>()
            let window = try SnapshotWindow.show(host(presenter), in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))
            presenter.reduceMotion = reduceMotion

            presenter.open(.first)
            presenter.open(.second)
            await SnapshotWindow.frames(until: { presenter.panelTarget == .second }, limit: 360)
            #expect(presenter.panelTarget == .second)
        }

        @Test func aSheetLeavesThenTheNextComes() async throws {
            let presenter = OverlayPresenter<Target>()
            let window = try SnapshotWindow.show(host(presenter), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))

            presenter.open(.first)
            await SnapshotWindow.frames(until: { window.rootViewController?.presentedViewController != nil }, limit: 360)
            try await Task.sleep(for: .milliseconds(600))
            presenter.open(.second)
            #expect(presenter.sheetTarget == nil)

            await SnapshotWindow.frames(until: { presenter.sheetTarget == .second }, limit: 360)
            #expect(presenter.sheetTarget == .second)
            await SnapshotWindow.frames(until: { window.rootViewController?.presentedViewController != nil }, limit: 360)
            #expect(window.rootViewController?.presentedViewController != nil, "UIKit presents the second sheet")
        }

        /// Two sheets asked for in one moment: the second is really up.
        @Test func twoSheetsInOneMomentLandOnTheSecond() async throws {
            let presenter = OverlayPresenter<Target>()
            let window = try SnapshotWindow.show(host(presenter), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))

            presenter.open(.first)
            presenter.open(.second)

            await SnapshotWindow.frames(until: { presenter.sheetTarget == .second && window.rootViewController?.presentedViewController != nil }, limit: 360)
            try await Task.sleep(for: .milliseconds(800))
            #expect(presenter.sheetTarget == .second)
            #expect(!presenter.isDismissing)
            #expect(window.rootViewController?.presentedViewController != nil, "UIKit shows the second sheet")
        }

        /// Opened and folded in one moment: UIKit never shows the sheet, so
        /// no `onDismiss` comes; the card must come anyway.
        @Test func aSheetFoldedAsItOpensBecomesTheCard() async throws {
            let presenter = OverlayPresenter<Target>()
            let window = try SnapshotWindow.show(host(presenter), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))

            presenter.open(.first)
            window.frame = CGRect(origin: .zero, size: SnapshotWindow.closed.size)
            window.layoutIfNeeded()

            await SnapshotWindow.frames(until: { presenter.cardTarget == .first }, limit: 360)
            #expect(presenter.cardTarget == .first)
            // A presentation UIKit had already begun is taken down again.
            await SnapshotWindow.frames(until: { window.rootViewController?.presentedViewController == nil }, limit: 360)
            #expect(window.rootViewController?.presentedViewController == nil)
            #expect(!presenter.isDismissing)
        }
    }
}
