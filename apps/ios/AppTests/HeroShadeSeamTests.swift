import Artwork
import Core
import Foundation
import Observation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The sharp art never shows without its dissolve into the ambient: no
    /// frame draws a hard line at the art's foot, whatever lands first. The
    /// memory cache is emptied first, as a fresh launch finds it, so the
    /// pictures are read back from disk while the page is on screen and the
    /// veils (`HeroVeil`) are made then.
    @MainActor
    @Suite struct HeroShadeSeamTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        /// A hard line: the step across the foot this many 8-bit levels
        /// over the picture's own step just above it, across most of the
        /// width (the median column). The settled shade steps under one.
        private static let hardLine = 4.0

        /// The series hero and a Spotlight slide, the sharp art already in
        /// memory as the shade mounts and the ambient read from disk.
        @Test(arguments: ["closed", "wide"], ["show", "spotlight"])
        func theArtLandingBeforeItsVeilDrawsNoHardLine(_ poseName: String, _ kindName: String) async throws {
            let pose = try #require([SnapshotWindow.closed, SnapshotWindow.wide].first { $0.name == poseName })
            let kind: HeroShade.Kind = kindName == "show" ? .show : .spotlight
            await SnapshotArtwork.series(bright: true)
            let series = try JSONDecoder().decode(Series.self, from: Data(DemoSeriesData.series(for: DemoSeriesData.brightArtID).utf8))
            ArtworkCache.clearMemory()
            try await Self.artInMemory(series.art.backdrop, pose: pose)
            let host = ShadeHost(kind: kind, pose: pose, live: ShadeHost.Live(backdrop: series.art.backdrop, color: series.art.backdropColor))
            let window = try SnapshotWindow.show(host, in: pose)
            defer { window.isHidden = true }
            let frames = try await Self.frames(of: window, count: 60, shot: "\(poseName)-\(kindName)-art-first")
            try Self.expectNoHardLine(frames, foot: host.foot, "\(poseName) \(kindName)")
        }

        /// A swipe onto a slide whose veil was never made, as the lazy deck
        /// mounts it: a new shade for a picture whose art is in memory and
        /// whose ambient is read from disk.
        @Test(arguments: ["closed", "wide"])
        func aSlideSwipedToBeforeItsVeilDrawsNoHardLine(_ poseName: String) async throws {
            let pose = try #require([SnapshotWindow.closed, SnapshotWindow.wide].first { $0.name == poseName })
            await SnapshotArtwork.home()
            let slides = try Self.slides()
            let (shown, next) = (slides[0], slides[3])
            let live = ShadeHost.Live(backdrop: shown.backdrop, color: shown.color)
            let host = ShadeHost(kind: .spotlight, pose: pose, live: live)
            let window = try SnapshotWindow.show(host, in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(1))
            ArtworkCache.clearMemory()
            try await Self.artInMemory(next.backdrop, pose: pose)
            live.backdrop = next.backdrop
            live.color = next.color
            let frames = try await Self.frames(of: window, count: 60, shot: "\(poseName)-spotlight-swipe")
            try Self.expectNoHardLine(frames, foot: host.foot, "\(poseName) swipe")
        }

        /// The series hero keeps its shade when the series lands with
        /// another picture than its tile's: the old picture's veil never
        /// stays over the new art.
        @Test(arguments: ["closed", "wide"])
        func aHeroWhosePictureChangesInPlaceDrawsNoHardLine(_ poseName: String) async throws {
            let pose = try #require([SnapshotWindow.closed, SnapshotWindow.wide].first { $0.name == poseName })
            await SnapshotArtwork.home()
            let slides = try Self.slides()
            let (tile, series) = (slides[0], slides[3])
            let live = ShadeHost.Live(backdrop: tile.backdrop, color: tile.color)
            var host = ShadeHost(kind: .show, pose: pose, live: live)
            host.renews = false
            let window = try SnapshotWindow.show(host, in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(1))
            ArtworkCache.clearMemory()
            try await Self.artInMemory(series.backdrop, pose: pose)
            live.backdrop = series.backdrop
            live.color = series.color
            let frames = try await Self.frames(of: window, count: 60, shot: "\(poseName)-show-in-place")
            try Self.expectNoHardLine(frames, foot: host.foot, "\(poseName) in place")
        }

        /// What the dissolve costs a frame: no mask and no group opacity
        /// (each an offscreen pass) while the cover fades or after, and at
        /// rest no more layers than the shade drew before its cover existed.
        /// `SNAPSHOT_DIR` gets the per-frame layer counts (`logs/hero-seam`).
        @Test(arguments: ["closed", "wide"], ["show", "spotlight"])
        func theDissolveAddsNoOffscreenPass(_ poseName: String, _ kindName: String) async throws {
            let pose = try #require([SnapshotWindow.closed, SnapshotWindow.wide].first { $0.name == poseName })
            let kind: HeroShade.Kind = kindName == "show" ? .show : .spotlight
            await SnapshotArtwork.series(bright: true)
            let series = try JSONDecoder().decode(Series.self, from: Data(DemoSeriesData.series(for: DemoSeriesData.brightArtID).utf8))
            ArtworkCache.clearMemory()
            try await Self.artInMemory(series.art.backdrop, pose: pose)
            let host = ShadeHost(kind: kind, pose: pose, live: ShadeHost.Live(backdrop: series.art.backdrop, color: series.art.backdropColor))
            let window = try SnapshotWindow.show(host, in: pose)
            defer { window.isHidden = true }
            var counts: [LayerCost] = []
            for _ in 0..<90 {
                await SnapshotWindow.frames(1)
                counts.append(LayerCost(window.layer.presentation() ?? window.layer))
            }
            try await Task.sleep(for: .seconds(1))
            let rest = LayerCost(window.layer)
            PairShots.log("\(poseName) \(kindName): rest \(rest); fading \(counts.map(\.layers))", file: "hero-seam")
            #expect(counts.allSatisfy { $0.offscreen == 0 } && rest.offscreen == 0, "\(poseName) \(kindName): \(counts.map(\.offscreen))")
            #expect(counts.map(\.layers).max() ?? 0 <= rest.layers + 1, "\(poseName) \(kindName): the fade draws \(counts.map(\.layers).max() ?? 0) layers, \(rest.layers) at rest")
        }

        /// A window's layers, and those that draw offscreen: a mask, or a
        /// group of layers faded together.
        private struct LayerCost: CustomStringConvertible {
            var layers = 0
            var offscreen = 0

            init(_ root: CALayer) {
                visit(root)
            }

            private mutating func visit(_ layer: CALayer) {
                layers += 1
                let sublayers = layer.sublayers ?? []
                if layer.mask != nil || (layer.opacity < 1 && layer.allowsGroupOpacity && !sublayers.isEmpty) {
                    offscreen += 1
                }
                sublayers.forEach { visit($0) }
            }

            var description: String { "\(layers) layers, \(offscreen) offscreen" }
        }

        /// Once the deck has painted, every slide's veil is made at the
        /// slide's size: a swipe never meets a cold veil.
        @Test(arguments: ["closed", "wide"])
        func theDeckMakesEverySlidesVeilAfterItsFirstPaint(_ poseName: String) async throws {
            let pose = try #require([SnapshotWindow.closed, SnapshotWindow.wide].first { $0.name == poseName })
            let appPose: Pose = poseName == "closed" ? .closed : .wide
            await SnapshotArtwork.home()
            ArtworkCache.clearMemory()
            let slides = try Self.slides()
            let root = DeckHost(items: slides).environment(\.spotlightScreenHeight, pose.size.height)
            let window = try SnapshotWindow.show(root, in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(3))
            let recipe = HeroShadeRecipe(.spotlight, height: appPose.spotlightHeight(screen: pose.size.height), window: pose.size)
            func veil(_ slide: Home.Tile, width: CGFloat) -> CGImage? {
                Picture.address(HeroShade.ambientSource(slide.backdrop), slot: .ambient, pose: appPose, displayScale: 1)
                    .flatMap { GlassBake.cached(HeroVeil.key($0, recipe: recipe, width: width)) }
            }
            // The shown slide's own veil says the slide's width.
            let width = try #require(
                [pose.size.width, pose.size.width - pose.bar].first { veil(slides[0], width: $0) != nil },
                "\(poseName): the shown slide has no veil"
            )
            let cold = slides.indices.filter { veil(slides[$0], width: width) == nil }
            #expect(cold.isEmpty, "\(poseName): slides \(cold) of \(slides.count) have no veil after the first paint")
        }

        // MARK: Measuring

        private static func expectNoHardLine(_ frames: [UIImage], foot: CGFloat, _ label: String) throws {
            let seams = try frames.map { try seam($0, foot: foot) }
            let worst = try #require(seams.indices.max { seams[$0] < seams[$1] })
            #expect(seams[worst] <= hardLine, "\(label): frame \(worst) steps \(seams[worst]) at the foot; per frame \(seams.map { Int($0.rounded()) })")
        }

        /// The sharp art's decode in memory, as a page that loaded it has it.
        private static func artInMemory(_ backdrop: String, pose: SnapshotWindow.Pose) async throws {
            let appPose: Pose = pose.name == "closed" ? .closed : .wide
            let art = try #require(Picture.address(backdrop, slot: .hero, pose: appPose, displayScale: PairShots.displayScale))
            _ = await ArtworkCache.decoded(art, slot: .hero, displayScale: PairShots.displayScale)
        }

        private static func slides() throws -> [Home.Tile] {
            let home = try JSONDecoder().decode(Home.self, from: Data(DemoHomeData.home.utf8))
            return try #require(home.sections.first { $0.kind == .spotlight }).items
        }

        /// `count` frames, one per screen refresh, saved when there's a folder.
        private static func frames(of window: UIWindow, count: Int, shot: String) async throws -> [UIImage] {
            let directory = folder.map { URL(filePath: $0) }
            if let directory {
                try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            }
            var frames: [UIImage] = []
            for frame in 0..<count {
                await SnapshotWindow.frames(1)
                let image = SnapshotWindow.draw(window)
                frames.append(image)
                if let directory, frame < 20 || frame % 10 == 0 {
                    try #require(image.pngData()).write(to: directory.appending(path: "\(shot)-frame\(String(format: "%02d", frame)).png"))
                }
            }
            return frames
        }

        /// The hardest line within 12 pt of `foot`: per row, how much harder
        /// the picture steps across it than just above it, in 8-bit luma
        /// levels, at the median column.
        static func seam(_ image: UIImage, foot: CGFloat) throws -> Double {
            let pixels = try Luma(image)
            let centre = Int((foot * image.scale).rounded())
            let band = Int((12 * image.scale).rounded())
            var worst = 0.0
            for row in max(6, centre - band)...min(pixels.height - 3, centre + band) {
                var steps: [Double] = []
                for x in stride(from: 4, to: pixels.width - 4, by: 4) {
                    let above = pixels[x, row - 2], below = pixels[x, row + 2], higher = pixels[x, row - 6]
                    steps.append(max(0, abs(below - above) - abs(above - higher)))
                }
                steps.sort()
                worst = max(worst, steps.isEmpty ? 0 : steps[steps.count / 2])
            }
            return worst
        }

        /// An image's 8-bit luma by pixel.
        private struct Luma {
            let width: Int
            let height: Int
            private let bytes: [UInt8]

            init(_ image: UIImage) throws {
                let cg = try #require(image.cgImage)
                width = cg.width
                height = cg.height
                var bytes = [UInt8](repeating: 0, count: width * height * 4)
                let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
                let context = try #require(CGContext(
                    data: &bytes, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                    space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
                ))
                context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
                self.bytes = bytes
            }

            subscript(x: Int, y: Int) -> Double {
                let i = (y * width + x) * 4
                return 0.2126 * Double(bytes[i]) + 0.7152 * Double(bytes[i + 1]) + 0.0722 * Double(bytes[i + 2])
            }
        }

        /// One hero shade at the window's top, the whole box laid out as the
        /// page lays it out, lifted so its foot is in the window.
        struct ShadeHost: View {
            @Observable final class Live {
                var backdrop: String
                var color: String

                init(backdrop: String, color: String) {
                    self.backdrop = backdrop
                    self.color = color
                }
            }

            let kind: HeroShade.Kind
            let live: Live
            /// A new picture is a new shade, as a deck's slide is; the
            /// series hero keeps its shade from placeholder to series.
            var renews = true
            let height: CGFloat
            /// How far the shade is lifted out of the window's top.
            let lift: CGFloat

            init(kind: HeroShade.Kind, pose: SnapshotWindow.Pose, live: Live) {
                self.kind = kind
                self.live = live
                let closed = pose.name == "closed"
                let appPose: Pose = closed ? .closed : .wide
                height = kind == .show ? (closed ? 520 : pose.size.height) : appPose.spotlightHeight(screen: pose.size.height)
                lift = max(0, height + 80 - pose.size.height)
            }

            /// The art's foot in the window.
            var foot: CGFloat { height - lift }

            var body: some View {
                ScrollView {
                    HeroShade(kind: kind, backdrop: live.backdrop, color: live.color, includeReachInFrame: true, height: height)
                        .id(renews ? live.backdrop : "")
                        .padding(.top, -lift)
                }
                .scrollDisabled(true)
                .background(Color(ink: live.color))
            }
        }

        /// Home's Spotlight alone at the top of a page, on its live ground.
        struct DeckHost: View {
            let items: [Home.Tile]
            @State private var ground = SpotlightGround()

            var body: some View {
                ScrollView {
                    SpotlightCarousel(items: items, ground: ground, insets: EdgeInsets())
                }
                .background(SpotlightGroundFill(slides: items, ground: ground))
                .environment(DemoServices.model(.signedOut))
            }
        }
    }
}

/// The veil a shade keeps after the cache lets go of it is its own
/// picture's: a hero whose picture changes in place (the tile's placeholder,
/// then the series) never draws the last picture's veil over the new art.
struct HeroVeilHoldTests {
    @Test func aHeldVeilIsKeptOnlyForItsOwnPicture() throws {
        let image = try #require(UIGraphicsImageRenderer(size: CGSize(width: 1, height: 1)).image { _ in }.cgImage)
        let tile = try #require(URL(string: "https://snapshot.invalid/tile.png"))
        let series = try #require(URL(string: "https://snapshot.invalid/series.png"))
        let held = HeroVeil.Held(address: tile, image: image)
        #expect(HeroVeil.kept(held, for: tile) === image)
        #expect(HeroVeil.kept(held, for: series) == nil)
        #expect(HeroVeil.kept(held, for: nil) == nil)
        #expect(HeroVeil.kept(nil, for: tile) == nil)
    }
}
