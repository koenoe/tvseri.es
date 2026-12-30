import Artwork
import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct PictureLoadingTests {
        @Test(arguments: DecodeSlot.allCases)
        func diskIsOffMain(_ slot: DecodeSlot) async throws {
            let url = try await stored(slot)
            ArtworkReads.reset()
            var drawn = false
            let window = try SnapshotWindow.show(
                Picture(url.absoluteString, .hero, slot: slot, onLoad: { _ in drawn = true }),
                in: SnapshotWindow.closed
            )
            defer { window.isHidden = true }
            try #require(await SnapshotWindow.frames(until: { drawn }))
            #expect(ArtworkReads.count == 1)
            #expect(ArtworkReads.onMain == 0)
            #expect(ArtworkReads.inline == 0)
        }

        @Test func oneDecodeForConcurrentRequests() async throws {
            let url = try await stored(.poster)
            ArtworkReads.reset()
            let item = ArtworkWarmItem(url: url, slot: .poster)
            async let warm: Void = ArtworkCache.warm([item], displayScale: 3, timeout: .seconds(2))
            async let loaded = ArtworkCache.decoded(url, slot: .poster, displayScale: 3, prefetch: true)
            var drawn = false
            let window = try SnapshotWindow.show(
                Picture(url.absoluteString, .poster, onLoad: { _ in drawn = true }),
                in: SnapshotWindow.closed
            )
            defer { window.isHidden = true }
            await warm
            #expect(await loaded != nil)
            try #require(await SnapshotWindow.frames(until: { drawn }))
            #expect(ArtworkReads.count == 1)
            #expect(ArtworkReads.inline == 0)
        }

        @Test(arguments: [false, true])
        func aDrawnPosterNeverMountsItsLoadingFrame(evictBeforeFold: Bool) async throws {
            let source = "https://image.tmdb.org/t/p/w300_and_h450_bestv2/\(UUID().uuidString).jpg"
            let data = try Data(contentsOf: TestPictures.square)
            for pose in [Pose.closed, .wide] {
                let url = try #require(Picture.address(source, slot: .poster, pose: pose, displayScale: 3))
                await ArtworkReads.store(data, url: url, slot: .poster)
                ArtworkCache.seed(data, as: url, slot: .poster, displayScale: 3)
                try #require(ArtworkCache.isInMemory(url, slot: .poster))
            }
            var placeholders = 0
            var hits = 0
            let picture = Picture(source, .poster, onLoad: { _ in hits += 1 })
                .overlayPreferenceValue(PictureLoading.self) { loading in
                    if loading { Color.red.onAppear { placeholders += 1 } }
                }
                .environment(\.displayScale, 3)
                .windowLayout()
            let root = UIHostingController(rootView: picture)
            let navigation = UINavigationController(rootViewController: root)
            let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            let window = SnapshotWindow.window(in: scene)
            window.frame = CGRect(origin: .zero, size: SnapshotWindow.closed.size)
            window.rootViewController = navigation
            window.makeKeyAndVisible()
            defer { window.isHidden = true }
            func checkNextFrame() async throws {
                await SnapshotWindow.frames(1)
                let center = CGPoint(x: window.bounds.midX, y: window.bounds.midY)
                let pixel = try ConnectedAppsSettingsTests.pixel(SnapshotWindow.draw(window), at: center)
                // The yellow fixture, never the red placeholder or the window ground.
                #expect(pixel[0] > 180 && pixel[1] > 120 && pixel[2] < 80)
            }
            try await checkNextFrame()
            // The memory hit is drawn before Kingfisher reports it on appear.
            try #require(await SnapshotWindow.frames(until: { hits == 1 }))
            navigation.pushViewController(UIViewController(), animated: false)
            await SnapshotWindow.frames(2)
            navigation.popViewController(animated: false)
            try await checkNextFrame()
            if evictBeforeFold { ArtworkCache.clearMemory() }
            ArtworkReads.reset()
            let beforeFold = hits
            window.frame = CGRect(origin: .zero, size: SnapshotWindow.wide.size)
            window.layoutIfNeeded()
            // The window can hand the new pose down after the first frame.
            // Both sizes must keep the poster on screen through that handoff.
            for _ in 0..<60 {
                try await checkNextFrame()
                if hits > beforeFold { break }
            }
            try await checkNextFrame()
            #expect(hits > beforeFold)
            #expect(placeholders == 0)
            #expect(ArtworkReads.count == (evictBeforeFold ? 1 : 0))
        }

        @Test func aNewViewCanDrawTheSamePictureOnReturn() async throws {
            let url = try await stored(.icon)
            var drawn = false
            var placeholders = 0
            let mark = RemoteImage(url, slot: .icon, onLoad: { _, _ in drawn = true }, onFailure: {}) {
                Color.clear.onAppear { placeholders += 1 }
            }
            let window = try SnapshotWindow.show(mark, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try #require(await SnapshotWindow.frames(until: { drawn }))
            let original = try #require(ArtworkCache.inMemory(url, slot: .icon))
            ArtworkCache.clearMemory()
            #expect(!ArtworkCache.isInMemory(url, slot: .icon))
            let center = NotificationCenter.default
            center.post(name: UIApplication.willEnterForegroundNotification, object: UIApplication.shared)
            #expect(ArtworkCache.inMemory(url, slot: .icon) === original)
            #expect(!ArtworkCache.isInMemory(url, slot: .logo))

            drawn = false
            placeholders = 0
            let replacement = try SnapshotWindow.show(mark, in: SnapshotWindow.wide)
            defer { replacement.isHidden = true }
            try #require(await SnapshotWindow.frames(until: { drawn }))
            #expect(placeholders == 0)

            center.post(name: UIApplication.didReceiveMemoryWarningNotification, object: UIApplication.shared)
            center.post(name: UIApplication.willEnterForegroundNotification, object: UIApplication.shared)
            #expect(!ArtworkCache.isInMemory(url, slot: .icon))
        }

        @Test(arguments: [Home.Kind.topPicks, .newThisWeek, .premieres])
        func theNextTilesAreReadyBeforeAFlick(_ kind: Home.Kind) async throws {
            let home = try JSONDecoder().decode(Home.self, from: Data(DemoHomeData.home.utf8))
            var section = try #require(home.sections.first { $0.kind == .premieres })
            section.kind = kind
            section.items = Array(section.items.prefix(12))
            for index in section.items.indices {
                section.items[index].lead = false
                section.items[index].network = nil
                section.items[index].poster = try await stored(.poster).absoluteString
                section.items[index].backdrop = kind == .newThisWeek ? try await stored(.card).absoluteString : ""
                section.items[index].logo = kind == .newThisWeek ? try await stored(.logo).absoluteString : ""
            }
            let view = ScrollView { HomeSectionView(section: section, retry: {}) }
                .environment(DemoServices.model(.signedOut))
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            let next = section.items[4]
            let poster = try #require(URL(string: next.poster))
            #expect(await SnapshotWindow.frames(until: { ArtworkCache.isInMemory(poster, slot: .poster) }, limit: 100))
            if kind == .newThisWeek {
                let card = try #require(URL(string: next.backdrop))
                let logo = try #require(URL(string: next.logo))
                #expect(await SnapshotWindow.frames(until: {
                    ArtworkCache.isInMemory(card, slot: .card) && ArtworkCache.isInMemory(logo, slot: .logo)
                }, limit: 100))
            }
            let end = try #require(URL(string: section.items[11].poster))
            #expect(!ArtworkCache.isInMemory(end, slot: .poster))

            // Move four tiles. The ninth is still outside the window.
            let row = try #require(window.descendants(UIScrollView.self).first { $0.contentSize.width > $0.bounds.width })
            let ninth = try #require(URL(string: section.items[8].poster))
            #expect(!ArtworkCache.isInMemory(ninth, slot: .poster))
            row.contentOffset.x = row.contentSize.width / 3
            #expect(await SnapshotWindow.frames(until: { ArtworkCache.isInMemory(ninth, slot: .poster) }, limit: 100))
        }

        @Observable final class RowScene {
            var phase = ScenePhase.active
            var tab = 0
        }

        private struct RowStage: View {
            let tiles: [Home.Tile]
            @Bindable var scene: RowScene

            var body: some View {
                TabView(selection: $scene.tab) {
                    Tab(value: 0) {
                        ScrollView {
                            EdgeRow(spacing: 0, pictures: RowPictures(tiles) { [.init($0.poster, .poster)] }) {
                                // Only look-ahead can fill the cache, even if the stack builds extra tiles.
                                ForEach(tiles) { _ in Color.clear.frame(width: 180, height: 270) }
                            }
                        }
                    } label: { Text(verbatim: "Row") }
                    Tab(value: 1) { Color.clear } label: { Text(verbatim: "Away") }
                }
                .environment(\.scenePhase, scene.phase)
            }
        }

        @Test(arguments: [false, true])
        func returningWarmsBothSidesOfAStationaryRow(changeTab: Bool) async throws {
            let home = try JSONDecoder().decode(Home.self, from: Data(DemoHomeData.home.utf8))
            var tiles = try #require(home.sections.first { $0.kind == .premieres }?.items)
            for index in tiles.indices {
                tiles[index].poster = try await stored(.poster).absoluteString
            }
            let scene = RowScene()
            let window = try SnapshotWindow.show(RowStage(tiles: tiles, scene: scene), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(5)
            let row = try #require(window.descendants(UIScrollView.self).first { $0.contentSize.width > 2_000 })
            row.contentOffset.x = 5 * 180
            let offset = row.contentOffset.x
            let left = try #require(URL(string: tiles[2].poster))
            let right = try #require(URL(string: tiles[9].poster))
            try #require(await SnapshotWindow.frames(until: { ArtworkCache.isInMemory(right, slot: .poster) }))
            if changeTab { scene.tab = 1 } else { scene.phase = .background }
            await SnapshotWindow.frames(5)
            ArtworkCache.clearMemory()
            #expect(!ArtworkCache.isInMemory(left, slot: .poster))
            #expect(!ArtworkCache.isInMemory(right, slot: .poster))
            if changeTab { scene.tab = 0 } else { scene.phase = .active }
            #expect(await SnapshotWindow.frames(until: {
                ArtworkCache.isInMemory(left, slot: .poster) && ArtworkCache.isInMemory(right, slot: .poster)
            }, limit: 100))
            #expect(row.contentOffset.x == offset)
        }

        private func stored(_ slot: DecodeSlot) async throws -> URL {
            let url = try #require(URL(string: "https://assets.test/\(UUID().uuidString).jpg"))
            let data = try Data(contentsOf: TestPictures.square)
            await ArtworkReads.store(data, url: url, slot: slot)
            return url
        }
    }
}
