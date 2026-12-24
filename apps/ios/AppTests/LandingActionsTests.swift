import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A landing's actions (ACTION-AUDIT LA6, LA7): its end card has no Back
    /// of its own (Back is the bar's), and a decade's card opens through the
    /// shared overlay host, with Close, like every other overlay.
    @MainActor
    struct LandingActionsTests {
        @Test func theEndCardHasNoBack() async throws {
            AccessibilityTree.enable()
            let card = LandingEndCard(title: "That’s the 2010s", line: "Back to Discover for more.")
            let window = try SnapshotWindow.show(card, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(3)
            #expect(AccessibilityTree.first(in: window) { $0 == "Back" || $0 == "Back to Discover" } == nil)
        }

        @Test func aDecadeCardOpensWithClose() async throws {
            AccessibilityTree.enable()
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall] {
                let root = NavigationStack {
                    LandingScreen(kind: .decade, slug: "2010s")
                        .landingNavigation(path: .constant(NavigationPath()), onDiscover: true)
                }
                .environment(DemoServices.model(.signedOut))
                let window = try SnapshotWindow.show(root, in: pose)
                defer { window.isHidden = true }

                let row = { AccessibilityTree.first(in: window) { $0.hasPrefix("1. Game of Thrones") } }
                #expect(await SnapshotWindow.frames(until: { row() != nil }, limit: 300), "\(pose.name): no ranked row")
                _ = row()?.accessibilityActivate()
                #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Close", in: window) != nil }, limit: 120), "\(pose.name): the card opened without Close")
            }
        }

        /// A decade's card signed in, closed, held tall and on an upright
        /// iPhone: the last two are sheets with a stack of their own.
        private nonisolated static let cardPoses = ["closed", "tall", "promax"]
        private static let gameOfThrones = 100_033
        private static let states = "/api/app/me/series-states"

        /// Without the landing's read of the viewer's states the device's
        /// own library still says Continue: a press closes the card and
        /// opens the series on the page's stack.
        @Test(arguments: cardPoses)
        func continueOnADecadesCardOpensTheSeries(_ name: String) async throws {
            var viewer = try #require(try JSONSerialization.jsonObject(with: Data(DemoHomeMeData.member.utf8)) as? [String: Any])
            viewer["startedIds"] = (viewer["startedIds"] as? [Int] ?? []) + [Self.gameOfThrones]
            viewer["inProgressIds"] = (viewer["inProgressIds"] as? [Int] ?? []) + [Self.gameOfThrones]
            let body = String(decoding: try JSONSerialization.data(withJSONObject: viewer), as: UTF8.self)
            let model = DemoServices.model(.signedIn, answers: ["/api/app/home/me": body], failures: ["GET \(Self.states)": 500])
            let (window, place) = try await openCard(on: name, model)
            defer { hide(window) }

            let link = { AccessibilityTree.first(in: window) { $0.hasPrefix("Continue") } }
            #expect(await SnapshotWindow.frames(until: { link() != nil }), "\(name): the card has no Continue")
            _ = link()?.accessibilityActivate()
            #expect(await SnapshotWindow.frames(until: { place.path.count == 1 }), "\(name): Continue went nowhere")
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Close", in: window) == nil }), "\(name): the card stayed open over the series")
        }

        /// The card says what the landing read about the viewer's series.
        @Test(arguments: cardPoses)
        func aDecadesCardHasTheViewersPlace(_ name: String) async throws {
            let (window, _) = try await openCard(on: name, DemoServices.model(.signedIn))
            defer { hide(window) }
            let words = { AccessibilityTree.first(in: window) { $0.hasPrefix("Continue S01E04") && $0.contains("3 of 7") } }
            #expect(await SnapshotWindow.frames(until: { words() != nil }), "\(name): the card doesn't say where the viewer is")
        }

        /// Seen it marks a whole series, so it says so, once, with Undo.
        @Test(arguments: cardPoses)
        func seenItOnADecadesCardOffersUndo(_ name: String) async throws {
            let marks = "/api/app/series/\(Self.gameOfThrones)/marks"
            let model = DemoServices.model(.signedIn, answers: [Self.states: #"{"states":[]}"#, marks: DemoContract.answer("series-marks/mark-episodes")])
            let (window, _) = try await openCard(on: name, model)
            defer { hide(window) }
            try await seenIt("Game of Thrones", in: window, name)
        }

        @Test(arguments: ["closed", "wide"])
        func seenItOnASpotlightOffersUndo(_ name: String) async throws {
            let marks = "/api/app/series/100045/marks"
            let model = DemoServices.model(.signedIn, answers: [Self.states: #"{"states":[]}"#, marks: DemoContract.answer("series-marks/mark-episodes")])
            let (window, _) = try await show(.theme, "dystopia", on: name, model)
            defer { hide(window) }
            try await seenIt("Black Mirror", in: window, name)
        }

        private func seenIt(_ title: String, in window: UIWindow, _ name: String) async throws {
            let key = { AccessibilityTree.element(labelled: "Mark \(title) as seen", in: window) }
            #expect(await SnapshotWindow.frames(until: { key() != nil }, limit: 300), "\(name): no Seen it")
            // Read again at rest: a button found as its card still rises is drawn anew
            await SnapshotWindow.settle()
            #expect(key()?.accessibilityActivate() == true, "\(name): Seen it didn't take the press")
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["toast"] != nil }), "\(name): nothing says what Seen it did")
            // Closed, the card is modal: the toast over it is drawn, but not in the tree
            if SnapshotFrames.frames["overlay-surface"] == nil {
                #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Undo", in: window) != nil }), "\(name): no Undo")
            }
            #expect(SnapshotFrames.peak["toast"] == 1, "\(name): \(SnapshotFrames.peak["toast"] ?? 0) toasts for one press")
        }

        private func openCard(on name: String, _ model: AppModel) async throws -> (UIWindow, Place) {
            let (window, place) = try await show(.decade, "2010s", on: name, model)
            let row = { AccessibilityTree.first(in: window) { $0.hasPrefix("1. Game of Thrones") } }
            #expect(await SnapshotWindow.frames(until: { row() != nil }, limit: 300), "\(name): no ranked row")
            await SnapshotWindow.settle()
            _ = row()?.accessibilityActivate()
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Close", in: window) != nil }), "\(name): the card never opened")
            return (window, place)
        }

        private func show(_ kind: LandingKind, _ slug: String, on name: String, _ model: AppModel) async throws -> (UIWindow, Place) {
            AccessibilityTree.enable()
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            await model.refresh()
            await model.homeViewer.load(model: model)
            let pose = try #require(SnapshotWindow.welcomePoses.first { $0.name == name })
            let place = Place()
            let root = Stack(kind: kind, slug: slug, place: place).environment(model)
            let insets = pose.name == "promax" ? UIEdgeInsets(top: 62, left: 0, bottom: 0, right: 0) : nil
            return (try SnapshotWindow.show(root, in: pose, systemInsets: insets), place)
        }

        private func hide(_ window: UIWindow) {
            window.rootViewController?.dismiss(animated: false)
            window.isHidden = true
        }

        @Observable
        final class Place {
            var path = NavigationPath()
        }

        private struct Stack: View {
            let kind: LandingKind
            let slug: String
            @Bindable var place: Place

            var body: some View {
                NavigationStack(path: $place.path) {
                    LandingScreen(kind: kind, slug: slug)
                        .seriesNavigation()
                        .landingNavigation(path: $place.path, onDiscover: true)
                }
            }
        }
    }
}
