import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// What Connected apps' passes hold to in every state: the Plex URL's
    /// token stays out of sight until it's asked for, a pressed day always
    /// shows its episodes, and the head's button and the chips keep their
    /// place and their press area.
    @MainActor
    struct ConnectedAppsRulesTests {
        // MARK: Plex's URL

        @Observable final class Card {
            var plex: PlexCard
            init(_ plex: PlexCard) { self.plex = plex }
        }

        /// Plex's part of its pass or its page, on a card a test changes
        private struct Host: View {
            let card: Card
            let model: AppModel
            let page: Bool

            var body: some View {
                ScrollView {
                    PlexPassBody(
                        plex: card.plex,
                        detail: nil,
                        now: .now,
                        writer: PlexWriter(model: model, toast: nil, unreachable: "") { reply in
                            if let plex = reply.plex { card.plex = plex }
                            // As the page's own answer read again
                            try? await Task.sleep(for: .milliseconds(100))
                        },
                        page: page
                    )
                }
                .background(Color(.ground))
            }
        }

        private static func plex(_ state: String) throws -> PlexCard {
            try #require(try JSONDecoder().decode(ConnectedApps.self, from: Data(TestPictures.answer("connections/plex-\(state)").utf8)).plex)
        }

        /// A new URL is read only where it shows: on the pass waiting for its
        /// first play, or on a paused page. A page whose URL row went with the
        /// old one asks for nothing, and the row is masked as it comes back
        @Test(arguments: [("receiving", "wait", true, false), ("paused", "paused", true, true), ("broken", "wait", false, true)])
        func aNewURLIsReadOnlyWhereItShows(_ from: String, _ after: String, _ onPage: Bool, _ shows: Bool) async throws {
            let page = try JSONSerialization.jsonObject(with: Data(TestPictures.answer("connections/plex-\(after)").utf8)) as? [String: Any]
            let reply = try PassFramesTests.text(["plex": try #require(page?["plex"])])
            let secret = TestPictures.answer("plex-url/url")
            let whole = try #require(try JSONDecoder().decode([String: String].self, from: Data(secret.utf8))["url"])
            let log = RequestLog()
            let model = AppModel(services: DemoServices.services(.signedIn, log: log, answers: ["/api/app/me/plex": reply, "/api/app/me/plex/url": secret]))
            let card = Card(try Self.plex(from))
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(Host(card: card, model: model, page: onPage), in: SnapshotWindow.closed)
            defer { window.isHidden = true }

            let words = try #require(card.plex.actions?.newUrl)
            if onPage { try await press(card.plex.url?.words.title ?? "-", in: window) }
            // The dialog's button is the one that wasn't there before
            let named = { AccessibilityTree.elements(in: window) { $0 == words.confirm } }
            let before = Set(named().map { NSCoder.string(for: $0.accessibilityFrame) })
            try await press(onPage ? words.label : words.confirm, in: window)
            var asked: NSObject?
            _ = await SnapshotWindow.frames(until: {
                asked = named().first { !before.contains(NSCoder.string(for: $0.accessibilityFrame)) }
                return asked != nil
            }, limit: 120)
            _ = try #require(asked, "no dialog").accessibilityActivate()
            _ = await SnapshotWindow.frames(until: { log.all.contains("/api/app/me/plex") }, limit: 300)
            _ = await SnapshotWindow.frames(until: { AccessibilityTree.first(in: window) { $0 == whole } != nil }, limit: 90)
            #expect(log.all.contains("/api/app/me/plex"), "no new URL was made")
            #expect(log.all.contains("/api/app/me/plex/url") == shows, "\(from): the token was \(shows ? "never read" : "read with nothing to show it")")
            #expect((AccessibilityTree.first(in: window) { $0 == whole } != nil) == shows, "\(from): the new URL")
            guard onPage else { return }

            // The first play arrives with the page still open
            card.plex = try Self.plex("receiving")
            _ = await SnapshotWindow.settle()
            let prefix = try #require(card.plex.url).prefix
            #expect(AccessibilityTree.first(in: window) { $0.hasPrefix(prefix) } != nil, "\(from): no URL row")
            #expect((AccessibilityTree.first(in: window) { $0 == whole } != nil) == shows, "\(from): the token shows unasked")
        }

        // MARK: A pressed day

        /// A pass whose one mark is the one on its face: its day pressed
        /// shows that episode, as the web's `EarlierBlock`, and pressed again
        /// leaves nothing behind
        @Test func theOnlyMarksDayShowsItsEpisode() async throws {
            let at = ((Date.now.timeIntervalSince1970 - 3600) * 1000).rounded()
            let moment: [String: Any] = ["at": at, "prefix": "", "style": "day-first"]
            var detail = try PassFramesTests.json("connection-detail/live")
            var activity = try #require(detail["activity"] as? [String: Any])
            let mark = try #require((activity["marks"] as? [[String: Any]])?.first)
            activity["marks"] = [mark.merging(["at": moment, "episodeTitle": "The only one"]) { $1 }]
            detail["activity"] = activity
            var page = try PassFramesTests.json("connections/linked")
            page["cards"] = (page["cards"] as? [[String: Any]] ?? []).map { card in
                guard card["id"] as? String == "netflix" else { return card }
                var card = card
                card["lastWatched"] = (card["lastWatched"] as? [String: Any] ?? [:]).merging(["at": moment]) { $1 }
                card["week"] = (card["week"] as? [String: Any] ?? [:]).merging(["marks": [at]]) { $1 }
                return card
            }
            let window = try await settings(answers: [
                "/api/app/me/connections": try PassFramesTests.text(page),
                "/api/app/me/connections/netflix": try PassFramesTests.text(detail),
            ])
            defer { window.isHidden = true }
            try await press("Netflix", in: window)
            _ = await SnapshotWindow.frames(until: { PassFlightDriver.latest?.settled == "netflix" }, limit: 300)
            _ = await SnapshotWindow.settle()
            let day = try #require(WeekBars.week(marks: [Date(timeIntervalSince1970: at / 1000)]).first { $0.count > 0 })
            let name = WeekBars.dayName(day)
            let episode: () -> NSObject? = { AccessibilityTree.first(in: window) { $0.contains("The only one") } }
            #expect(episode() == nil, "the pass's own episode is listed under it")

            try await press(name, in: window)
            #expect(await SnapshotWindow.frames(until: { episode() != nil }, limit: 180), "\(name) shows nothing")
            _ = await SnapshotWindow.settle()
            shoot(window, "pass-only-mark-day")
            try await press(name, in: window)
            #expect(await SnapshotWindow.frames(until: { episode() == nil }, limit: 180), "\(name) let go of kept its episode")
        }

        // MARK: Larger type, and what a finger reaches

        /// The head's button stands on the middle of its head and holds its
        /// words, however large
        @Test(arguments: [DynamicTypeSize.large, .accessibility3, .accessibility5])
        func theHeadsButtonIsCentredAndHoldsItsWords(_ typeSize: DynamicTypeSize) async throws {
            let answer = TestPictures.answer("connections/signed-out")
            let card = try #require(try JSONDecoder().decode(ConnectedApps.self, from: Data(answer.utf8)).cards.first)
            let window = try await settings(answers: ["/api/app/me/connections": answer], typeSize: typeSize)
            defer { window.isHidden = true }
            let button = try #require(await element(in: window) { $0 == card.connect }, "no \(card.connect)")
            _ = await SnapshotWindow.settle()
            shoot(window, "pass-head-button-\(typeSize)")
            let head = try #require(SnapshotFrames.frames["pass-\(card.id)"])
            let frame = AccessibilityTree.frame(of: button, in: window)
            #expect(abs(frame.midY - head.minY - PassHead.height(at: typeSize) / 2) < 1, "\(typeSize): \(frame) in a head from \(head.minY), \(PassHead.height(at: typeSize)) tall")
            // Its press area is 4 more on each side
            #expect(frame.height - 8 >= KitFont.meta.lineBox(wide: false, typeSize: typeSize), "\(typeSize): \(frame.height) round its words")
        }

        /// How far back's days: 36 tall, and 44 to press, as every small control
        @Test func theDaysReachAFinger() async throws {
            let answer = TestPictures.answer("connections/first-sync")
            let scope = try #require(try JSONDecoder().decode(ConnectedApps.self, from: Data(answer.utf8)).cards.first?.scope)
            let window = try await settings(answers: ["/api/app/me/connections": answer])
            defer { window.isHidden = true }
            _ = await element(in: window) { $0 == "Sync now" }
            _ = await SnapshotWindow.settle()
            for choice in scope.choices {
                let chip = try #require(AccessibilityTree.first(in: window) { $0 == choice.label }, "no \(choice.label)")
                #expect(AccessibilityTree.frame(of: chip, in: window).height >= 44, "\(choice.label): \(AccessibilityTree.frame(of: chip, in: window))")
            }
        }

        // MARK: Helpers

        private func settings(answers: [String: String], typeSize: DynamicTypeSize = .large) async throws -> UIWindow {
            let model = DemoServices.model(.signedIn, answers: answers)
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            SnapshotFrames.frames = [:]
            AccessibilityTree.enable()
            return try SnapshotWindow.show(SettingsHost(navigation: navigation).environment(model).dynamicTypeSize(typeSize), in: SnapshotWindow.closed)
        }

        private func press(_ label: String, in window: UIWindow) async throws {
            let found = try #require(await element(in: window) { $0.hasPrefix(label) }, "no \(label)")
            _ = found.accessibilityActivate()
            _ = await SnapshotWindow.frames(20)
        }

        private func element(in window: UIWindow, where matches: @escaping (String) -> Bool) async -> NSObject? {
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                found = AccessibilityTree.first(in: window, where: matches)
                return found != nil
            }, limit: 300)
            return found
        }

        private func shoot(_ window: UIWindow, _ name: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "\(name).png"))
        }
    }
}
