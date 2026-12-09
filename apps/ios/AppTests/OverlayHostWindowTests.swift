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

        private func host(_ presenter: OverlayPresenter<Target>) -> some View {
            Color.black.duoOverlays(presenter) { target in
                Text(target.rawValue)
            } cardHeader: { _ in
                EmptyView()
            } cardBody: { target, _ in
                Text(target.rawValue).frame(height: 120)
            } cardFill: { _, _ in
                Color.gray
            } panels: { target in
                WideModalOverlay(item: target, onClose: { presenter.close() }) { target in
                    Text(target.rawValue)
                } background: { _ in
                    Color.gray
                }
            }
        }

        private func until(_ condition: () -> Bool) async throws {
            let deadline = ContinuousClock.now + .seconds(3)
            while !condition(), ContinuousClock.now < deadline {
                try await Task.sleep(for: .milliseconds(20))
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
            try await until { presenter.cardTarget == .first }
            presenter.open(.second)
            #expect(presenter.cardTarget == nil, "the first card leaves before the second comes")

            try await until { presenter.cardTarget == .second }
            #expect(presenter.cardTarget == .second)
            #expect(!presenter.isDismissing)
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
            try await until { presenter.panelTarget == .second }
            #expect(presenter.panelTarget == .second)
        }

        @Test func aSheetLeavesThenTheNextComes() async throws {
            let presenter = OverlayPresenter<Target>()
            let window = try SnapshotWindow.show(host(presenter), in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))

            presenter.open(.first)
            try await until { window.rootViewController?.presentedViewController != nil }
            try await Task.sleep(for: .milliseconds(600))
            presenter.open(.second)
            #expect(presenter.sheetTarget == nil)

            try await until { presenter.sheetTarget == .second }
            #expect(presenter.sheetTarget == .second)
            try await until { window.rootViewController?.presentedViewController != nil }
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

            try await until { presenter.sheetTarget == .second && window.rootViewController?.presentedViewController != nil }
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

            try await until { presenter.cardTarget == .first }
            #expect(presenter.cardTarget == .first)
            // A presentation UIKit had already begun is taken down again.
            try await until { window.rootViewController?.presentedViewController == nil }
            #expect(window.rootViewController?.presentedViewController == nil)
            #expect(!presenter.isDismissing)
        }
    }
}
