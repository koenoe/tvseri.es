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
            case settings, episode, status, cameFrom, jump, years

            var testDescription: String { rawValue }
        }

        @Test(arguments: Card.allCases)
        func aCardMountsNoNavigationController(_ card: Card) async throws {
            let window = try SnapshotWindow.show(try Self.view(card, asSheet: false), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))
            #expect(!Self.hasNavigationController(try #require(window.rootViewController)))
        }

        /// The check can fail: the same surface as a sheet has one.
        @Test func aSheetMountsANavigationController() async throws {
            let window = try SnapshotWindow.show(try Self.view(.status, asSheet: true), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))
            #expect(Self.hasNavigationController(try #require(window.rootViewController)))
        }

        @Test(arguments: [Card.settings, .status, .cameFrom, .jump, .years])
        func aCardLetsTheCardsGlassShowThrough(_ card: Card) async throws {
            let red = try await Self.redShare(try Self.view(card, asSheet: false))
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

            let base = try await Self.listHeight(Self.cameFrom(json, cameFrom: cameFrom, sources: sources))
            let withAnother = try await Self.listHeight(Self.cameFrom(json, cameFrom: cameFrom, sources: sources + [Self.source("plex")]))
            let withCsv = try await Self.listHeight(Self.cameFrom(json, cameFrom: cameFrom, sources: sources + [Self.source("csv")]))
            #expect(withAnother > base + 20, "A new source drew no row (\(base) → \(withAnother)): the check can't see one")
            #expect(abs(withCsv - withAnother) < 0.5, "CSV import's row (\(base) → \(withCsv)) isn't another source's (\(base) → \(withAnother))")
        }

        // MARK: - Fixtures

        private static func view(_ card: Card, asSheet: Bool) throws -> AnyView {
            let decoder = JSONDecoder()
            let model = DemoServices.model(.signedIn)
            let view: AnyView
            switch card {
            case .settings:
                view = AnyView(SettingsModal(navigation: .constant(SettingsNavigation()), split: false, onClose: {}))
            case .episode:
                view = AnyView(EpisodeSheet(
                    series: .placeholder,
                    start: Episode.Ref(seasonNumber: 1, episodeNumber: 1),
                    onClose: asSheet ? nil : {}
                ))
            case .status:
                let library = try decoder.decode(ProfileLibrary.self, from: Data(DemoProfileData.libraryOwner.utf8))
                let filters = try #require(library.watchingFilters)
                view = AnyView(ProfileLibraryStatusSheet(filters: filters, active: nil, asSheet: asSheet, onPick: { _ in }, onClose: {}))
            case .cameFrom:
                let history = try decoder.decode(ProfileHistory.self, from: Data(DemoProfileData.historyOwner.utf8))
                view = AnyView(ProfileHistoryCameFromSheet(cameFrom: try #require(history.cameFrom), asSheet: asSheet, onPick: { _ in }, onClose: {}))
            case .jump:
                let history = try decoder.decode(ProfileHistory.self, from: Data(DemoProfileData.historyOwner.utf8))
                view = AnyView(ProfileHistoryJumpSheet(
                    jump: history.jump,
                    activeMonth: nil,
                    isOwner: true,
                    asSheet: asSheet,
                    onJumpLatest: {},
                    onSelectMonth: { _ in },
                    onClose: {}
                ))
            case .years:
                let stats = try decoder.decode(ProfileStats.self, from: Data(DemoProfileData.statsCurrent.utf8))
                view = AnyView(ProfileStatsYearsSheet(years: stats.years, selectedYear: stats.year, currentYear: stats.year, asSheet: asSheet, onPickYear: { _ in }, onClose: {}))
            }
            return AnyView(view.environment(model))
        }

        private static func source(_ id: String) -> [String: Any] {
            ["count": 3, "id": id, "label": "Source \(id)", "logo": NSNull(), "name": "Source \(id)"]
        }

        private static func cameFrom(_ json: [String: Any], cameFrom: [String: Any], sources: [[String: Any]]) throws -> ProfileHistory.CameFrom {
            var json = json
            var cameFrom = cameFrom
            cameFrom["sources"] = sources
            json["cameFrom"] = cameFrom
            let history = try JSONDecoder().decode(ProfileHistory.self, from: JSONSerialization.data(withJSONObject: json))
            return try #require(history.cameFrom)
        }

        // MARK: - Probes

        private static func hasNavigationController(_ controller: UIViewController) -> Bool {
            controller is UINavigationController
                || controller.children.contains { hasNavigationController($0) }
                || controller.presentedViewController.map(hasNavigationController) == true
        }

        /// Came from as a card, and the height of its scrolling list.
        private static func listHeight(_ cameFrom: ProfileHistory.CameFrom) async throws -> CGFloat {
            let card = ProfileHistoryCameFromSheet(cameFrom: cameFrom, asSheet: false, onPick: { _ in }, onClose: {})
                .environment(DemoServices.model(.signedIn))
            let window = try SnapshotWindow.show(card, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))
            window.layoutIfNeeded()
            let scroll = try #require(scrollViews(in: window).max { $0.contentSize.height < $1.contentSize.height })
            return scroll.contentSize.height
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

        private static func scrollViews(in view: UIView) -> [UIScrollView] {
            ((view as? UIScrollView).map { [$0] } ?? []) + view.subviews.flatMap { scrollViews(in: $0) }
        }
    }
}
