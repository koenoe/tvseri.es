import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A surface drawn as a card in the main window (the closed Duo's
    /// `ClosedBottomCard`, open wide's in-page panel) is the card's content
    /// and nothing more: no navigation controller of its own (a nested one
    /// took the card's scroll gestures, so the credits roll stopped
    /// scrolling, and drew its bar inside the card), and no ground of its
    /// own over the card's glass (9 Dec: an opaque `groundDeep` hid it).
    /// Each surface's sheet mode keeps its `NavigationStack`.
    @MainActor
    struct InCardSurfaceTests {
        enum Card: String, CaseIterable, CustomTestStringConvertible {
            case settings, episode, libraryFilter, historyFilter, years

            var testDescription: String { rawValue }
        }

        @Test(arguments: Card.allCases)
        func aCardMountsNoNavigationController(_ card: Card) async throws {
            let window = try SnapshotWindow.show(try await Self.view(card, asSheet: false), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))
            #expect(!Self.hasNavigationController(try #require(window.rootViewController)))
        }

        /// The check can fail: the same surface as a sheet has one.
        @Test func aSheetMountsANavigationController() async throws {
            let window = try SnapshotWindow.show(try await Self.view(.libraryFilter, asSheet: true), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))
            #expect(Self.hasNavigationController(try #require(window.rootViewController)))
        }

        @Test(arguments: [Card.settings, .libraryFilter, .historyFilter, .years])
        func aCardLetsTheCardsGlassShowThrough(_ card: Card) async throws {
            let red = try await Self.redShare(try await Self.view(card, asSheet: false))
            #expect(red > 0.3, "\(card) painted its own ground: \(red) of it shows the red under it")
        }

        /// The check can fail: an opaque ground hides the red.
        @Test func anOpaqueGroundHidesTheRed() async throws {
            let red = try await Self.redShare(Color(.groundDeep).frame(height: 200))
            #expect(red < 0.01)
        }

        /// Came from lists an imported CSV like any other source, as the web
        /// does (`WATCH_SOURCES` holds `csv`); the import itself is the web's
        /// alone, the episodes it brought are the member's history.
        @Test func cameFromListsTheCsvImportLikeAnyOtherSource() async throws {
            let json = try #require(try JSONSerialization.jsonObject(with: Data(DemoProfileData.historyOwner.utf8)) as? [String: Any])
            let cameFrom = try #require(json["cameFrom"] as? [String: Any])
            var sources = try #require(cameFrom["sources"] as? [[String: Any]])
            sources.removeAll { $0["id"] as? String == "csv" || $0["id"] as? String == "plex" }

            let base = try await Self.listHeight(try Self.cameFrom(json, cameFrom: cameFrom, sources: sources))
            let withAnother = try await Self.listHeight(try Self.cameFrom(json, cameFrom: cameFrom, sources: sources + [Self.source("plex")]))
            let withCsv = try await Self.listHeight(try Self.cameFrom(json, cameFrom: cameFrom, sources: sources + [Self.source("csv")]))
            #expect(withAnother > base + 20, "A new source drew no row (\(base) → \(withAnother)): the check can't see one")
            #expect(abs(withCsv - withAnother) < 0.5, "CSV import's row (\(base) → \(withCsv)) isn't another source's (\(base) → \(withAnother))")
        }

        // MARK: - Fixtures

        private static func view(_ card: Card, asSheet: Bool) async throws -> AnyView {
            let decoder = JSONDecoder()
            let model = DemoServices.model(.signedIn)
            let view: AnyView
            switch card {
            case .settings:
                view = AnyView(SettingsModal(navigation: .constant(SettingsNavigation()), split: false, place: SettingsPlace(), onClose: {}))
            case .episode:
                view = AnyView(EpisodeSheet(
                    series: .placeholder,
                    start: Episode.Ref(seasonNumber: 1, episodeNumber: 1),
                    onClose: asSheet ? nil : {}
                ))
            case .libraryFilter:
                let session = ProfileSession(username: "alex", region: "GB")
                await session.loadLibrary(model: model, shelf: .watching)
                _ = try #require(session.library)
                view = AnyView(LibraryListFilterSheet(session: session, asSheet: asSheet, onClose: {}))
            case .historyFilter:
                let session = ProfileSession(username: "alex", region: "GB")
                await session.loadHistory(model: model)
                _ = try #require(session.history)
                view = AnyView(LibraryHistoryFilterSheet(session: session, asSheet: asSheet, onClose: {}))
            case .years:
                let stats = try decoder.decode(ProfileStats.self, from: Data(DemoProfileData.statsCurrent.utf8))
                view = AnyView(ProfileStatsYearsSheet(years: stats.years, selectedYear: stats.year, currentYear: stats.year, asSheet: asSheet, onPickYear: { _ in }, onClose: {}))
            }
            return AnyView(view.environment(model))
        }

        private static func source(_ id: String) -> [String: Any] {
            ["count": 3, "id": id, "label": "Source \(id)", "logo": NSNull(), "name": "Source \(id)"]
        }

        private static func cameFrom(_ json: [String: Any], cameFrom: [String: Any], sources: [[String: Any]]) throws -> String {
            var json = json
            var cameFrom = cameFrom
            cameFrom["sources"] = sources
            json["cameFrom"] = cameFrom
            return String(decoding: try JSONSerialization.data(withJSONObject: json), as: UTF8.self)
        }

        // MARK: - Probes

        private static func hasNavigationController(_ controller: UIViewController) -> Bool {
            controller is UINavigationController
                || controller.children.contains { hasNavigationController($0) }
                || controller.presentedViewController.map(hasNavigationController) == true
        }

        /// History's Filter as a card on this answer, and its height: as a
        /// card it is the card's content, no scroll view of its own.
        private static func listHeight(_ history: String) async throws -> CGFloat {
            let model = DemoServices.model(.signedIn, answers: ["/api/app/u/alex/history": history])
            let session = ProfileSession(username: "alex", region: "GB")
            await session.loadHistory(model: model)
            _ = try #require(session.history)
            let card = LibraryHistoryFilterSheet(session: session, asSheet: false, onClose: {})
                .environment(model)
            // Closed, the body scrolls in its card, so the list's height is
            // the scroll view's content, not the card's.
            let window = try SnapshotWindow.show(card, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(6)
            return try #require(PageMotionProbe.largestScroll(in: window), "the closed body has no scroll view").contentSize.height
        }

        /// The share of the view's own frame still pure red with the view
        /// drawn over red.
        private static func redShare(_ view: some View) async throws -> Double {
            SnapshotFrames.frames = [:]
            let root = view
                .recordsSnapshotFrame("card")
                .frame(width: 380)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(Color(red: 1, green: 0, blue: 0))
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(400))
            let frame = try #require(SnapshotFrames.frames["card"]).intersection(window.bounds)
            let image = try #require(SnapshotWindow.draw(window).cgImage)
            let scale = CGFloat(image.width) / window.bounds.width
            var pixels = [UInt8](repeating: 0, count: image.width * image.height * 4)
            let context = try #require(CGContext(
                data: &pixels,
                width: image.width,
                height: image.height,
                bitsPerComponent: 8,
                bytesPerRow: image.width * 4,
                space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
            var red = 0
            var all = 0
            // Every fourth pixel is plenty for a share.
            for y in stride(from: Int(frame.minY * scale), to: Int(frame.maxY * scale), by: 4) {
                for x in stride(from: Int(frame.minX * scale), to: Int(frame.maxX * scale), by: 4) {
                    let offset = (y * image.width + x) * 4
                    all += 1
                    if pixels[offset] > 230, pixels[offset + 1] < 30, pixels[offset + 2] < 30 { red += 1 }
                }
            }
            return Double(red) / Double(max(1, all))
        }
    }
}
