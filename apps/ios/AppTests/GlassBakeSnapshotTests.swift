import Artwork
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The baked glass against the live blur it replaced
    /// (`LiveGlassReference`), per Duo pose, on a fixed high-contrast picture
    /// seeded into the image cache (no network): the Up next card's bar and
    /// pill, the borrowed pick's muted ones, and the series hero's frosted
    /// panel. Each pair is drawn in a real window, so Core Animation runs the
    /// live blur. With `SNAPSHOT_DIR` set, writes `glass-<kind>-<pose>-live.png`
    /// and `-baked.png`, and `calibrate` logs every blur it tried.
    @MainActor
    struct GlassBakeSnapshotTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        static let artURL = "https://snapshot.invalid/glass-art.png"
        static let color = "#2a4d6e"

        /// What a baked pane may differ from the live one by, in 8-bit levels
        /// over the panes: the mean over every channel, and the 99.9th
        /// percentile of each pixel's largest channel difference. On this
        /// worst-case picture a card pane's rim, within 3 pt of a pane edge
        /// that sits 12–16 pt from the card's edge, differs by up to ~25
        /// levels; why is open (no clamped, mirrored, normalised, pane-only or
        /// narrower-edge blur fitted it better, and Core Animation's blur
        /// leaves faint ghosts of hard stripes a true Gaussian doesn't). The
        /// panes average under one level; the panel, away from the hero's
        /// edges, matches to a few. A blur 30% short fails both.
        static func limit(_ kind: Kind) -> Limit {
            kind == .panel ? Limit(mean: 0.7, p999: 4) : Limit(mean: 0.9, p999: 24)
        }

        struct Limit {
            let mean: Double
            let p999: Int
        }

        enum Kind: String, CaseIterable {
            case card, pick, panel
        }

        @Test(arguments: Kind.allCases)
        func theBakedGlassMatchesTheLiveBlurInEveryPose(_ kind: Kind) async throws {
            Self.seed()
            for pose in SnapshotWindow.all {
                let live = try await Self.shoot(kind, pose: pose, blur: nil)
                let baked = try await Self.shoot(kind, pose: pose, blur: GlassBake.blur)
                try Self.write(live.image, "glass-\(kind)-\(pose.name)-live")
                try Self.write(baked.image, "glass-\(kind)-\(pose.name)-baked")
                let diff = try Diff(live.image, baked.image, in: live.panes)
                Self.log("\(kind) \(pose.name): \(diff)")
                #expect(diff.within(Self.limit(kind)), "\(kind) \(pose.name): \(diff)")
                // The rest of the card (the sharp art under the shade, now
                // drawn from `CardShade`) is the same picture.
                let whole = try Diff(live.image, baked.image, in: [live.whole])
                #expect(whole.within(Self.limit(kind)), "\(kind) \(pose.name) whole: \(whole)")
            }
        }

        /// The limit means something: a blur 30% short of the live one, or
        /// none at all, falls outside it.
        @Test func aWrongBlurFallsOutsideTheLimit() async throws {
            Self.seed()
            let pose = SnapshotWindow.tall
            let live = try await Self.shoot(.card, pose: pose, blur: nil)
            var short = GlassBake.blur
            short.sigmaPerPoint *= 0.7
            var none = GlassBake.blur
            none.sigmaPerPoint = 0.01
            for blur in [short, none] {
                let wrong = try await Self.shoot(.card, pose: pose, blur: blur)
                let diff = try Diff(live.image, wrong.image, in: live.panes)
                Self.log("wrong blur \(blur.sigmaPerPoint): \(diff)")
                #expect(!diff.within(Self.limit(.card)), "A blur of \(blur.sigmaPerPoint) passed: \(diff)")
            }
        }

        /// Finds the bake that matches: sigmas near 1 per point, in linear
        /// light or gamma-encoded sRGB; then the best at 3×. A tool for when the live look changes; not a
        /// gate.
        @Test(.enabled(if: folder != nil))
        func calibrate() async throws {
            Self.seed()
            let pose = SnapshotWindow.tall
            for kind in Kind.allCases {
                let live = try await Self.shoot(kind, pose: pose, blur: nil)
                var best: (GlassBake.Blur, Diff)?
                for space in [GlassBake.Blur.Space.linear, .sRGB] {
                    for sigma in [0.8, 0.9, 1.0, 1.1, 1.25] {
                        let blur = GlassBake.Blur(sigmaPerPoint: sigma, space: space, scale: 1)
                        let shot = try await Self.shoot(kind, pose: pose, blur: blur)
                        let diff = try Diff(live.image, shot.image, in: live.panes)
                        Self.log("calibrate \(kind) \(space) sigma \(sigma): \(diff)")
                        if best == nil || diff.p999 < best!.1.p999 || (diff.p999 == best!.1.p999 && diff.mean < best!.1.mean) {
                            best = (blur, diff)
                        }
                    }
                }
                guard var blur = best?.0 else { continue }
                Self.log("calibrate \(kind) best: \(blur) \(best!.1)")
                blur.scale = 3
                let shot = try await Self.shoot(kind, pose: pose, blur: blur)
                Self.log("calibrate \(kind) best at 3x: \(try Diff(live.image, shot.image, in: live.panes))")
            }
        }

        // MARK: - Drawing

        private struct Shot {
            let image: CGImage
            /// The glass panes, and the whole fixture, in points.
            let panes: [CGRect]
            let whole: CGRect
        }

        /// Where each fixture sits in the window.
        private static let origin = CGPoint(x: 32, y: 40)

        /// `blur` nil draws the live reference; otherwise the app's glass,
        /// baked with `blur` before the window shows it.
        private static func shoot(_ kind: Kind, pose: SnapshotWindow.Pose, blur: GlassBake.Blur?) async throws -> Shot {
            let width = pose.size.width - pose.bar
            let fixture: AnyView
            let panes: [CGRect]
            let whole: CGRect
            switch kind {
            case .card, .pick:
                let kitWide = pose.name == SnapshotWindow.wide.name
                let size = CGSize(width: width - 2 * origin.x, height: kitWide ? 420 : 360)
                let art = CardArt(backdrop: artURL, poster: "", color: color, muted: kind == .pick)
                let card = CardFixture(art: art, size: size, kitWide: kitWide, live: blur == nil)
                if let blur {
                    let address = Picture.address(art.picture, slot: .card, pose: Pose(pose.size), displayScale: displayScale)
                    let make = CardGlass.make(art, size: size, kitWide: kitWide, address: address, displayScale: displayScale, blur: blur)
                    _ = await GlassBake.bake(CardGlass.key(art, size: size, kitWide: kitWide, blur: blur), make: make)
                }
                fixture = AnyView(card.environment(\.glassBlur, blur ?? GlassBake.blur).padding(.leading, origin.x).padding(.top, origin.y))
                panes = card.panes.map { $0.offsetBy(dx: origin.x, dy: origin.y) }
                whole = CGRect(origin: origin, size: size)
            case .panel:
                let height: CGFloat = switch pose.name {
                case SnapshotWindow.closed.name: 520
                case SnapshotWindow.tall.name: 720
                default: pose.size.height
                }
                let hero = PanelGlass.Backdrop(backdrop: artURL, color: color, height: height, frame: CGRect(x: 0, y: 0, width: width, height: height))
                if let blur {
                    let recipe = HeroShadeRecipe(.show, height: height, window: pose.size)
                    let size = HeroGlass.bakeSize(width: width, height: height, recipe: recipe)
                    let make = HeroGlass.make(hero, recipe: recipe, width: width, addresses: HeroGlass.addresses(hero, pose: Pose(pose.size), displayScale: displayScale), displayScale: displayScale, blur: blur)
                    _ = await GlassBake.bake(HeroGlass.key(hero, recipe: recipe, size: size, blur: blur), make: make)
                }
                let panel = PanelFixture(hero: hero, live: blur == nil)
                fixture = AnyView(panel.environment(\.glassBlur, blur ?? GlassBake.blur))
                panes = [panel.panel]
                whole = panel.panel
            }
            let root = fixture
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(Color.black)
            let window = try SnapshotWindow.show(root, in: pose)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(600))
            let image = try #require(SnapshotWindow.draw(window).cgImage)
            return Shot(image: image, panes: panes, whole: whole)
        }

        private static var displayScale: CGFloat {
            UITraitCollection.current.displayScale
        }

        /// A picture no blur can hide: hue bands, hard white and black
        /// stripes and rings, 1920 × 1080.
        private static func seed() {
            let size = CGSize(width: 1920, height: 1080)
            let format = UIGraphicsImageRendererFormat()
            format.scale = 1
            format.opaque = true
            let image = UIGraphicsImageRenderer(size: size, format: format).image { context in
                let bands = 12
                for band in 0..<bands {
                    UIColor(hue: CGFloat(band) / CGFloat(bands), saturation: 0.85, brightness: 0.9, alpha: 1).setFill()
                    context.fill(CGRect(x: CGFloat(band) * size.width / CGFloat(bands), y: 0, width: size.width / CGFloat(bands) + 1, height: size.height))
                }
                for stripe in stride(from: 0, to: size.height, by: 60) {
                    UIColor.white.setFill()
                    context.fill(CGRect(x: 0, y: stripe, width: size.width, height: 12))
                    UIColor.black.setFill()
                    context.fill(CGRect(x: 0, y: stripe + 30, width: size.width, height: 12))
                }
                UIColor.white.setStroke()
                for ring in 1...6 {
                    let path = UIBezierPath(ovalIn: CGRect(x: 1300, y: 200, width: 0, height: 0).insetBy(dx: CGFloat(-ring * 50), dy: CGFloat(-ring * 50)))
                    path.lineWidth = 16
                    path.stroke()
                }
            }
            guard let data = image.pngData(), let url = URL(string: artURL) else { return }
            for slot in [DecodeSlot.card, .hero, .ambient] {
                ArtworkCache.seed(data, as: url, slot: slot, displayScale: displayScale)
            }
        }

        private static func write(_ image: CGImage, _ name: String) throws {
            guard let folder else { return }
            let url = URL(filePath: folder).appending(path: "\(name).png")
            try UIImage(cgImage: image).pngData()?.write(to: url)
        }

        private static func log(_ line: String) {
            print("GlassBake \(line)")
            guard let folder else { return }
            let url = URL(filePath: folder).appending(path: "logs/glass-bake.txt")
            try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            let text = Data("\(line)\n".utf8)
            if let handle = try? FileHandle(forWritingTo: url) {
                handle.seekToEndOfFile()
                handle.write(text)
                try? handle.close()
            } else {
                try? text.write(to: url)
            }
        }
    }
}

/// A card's art with a pill at the top and a bar at the foot, the glass
/// laid out as the Up next card lays it.
@MainActor
private struct CardFixture: View {
    let art: CardArt
    let size: CGSize
    let kitWide: Bool
    let live: Bool

    static let space = "glass.fixture"

    var pill: CGRect { CGRect(x: 12, y: 12, width: 220, height: kitWide ? 32 : 28) }
    var bar: CGRect { CGRect(x: 16, y: size.height - 126, width: size.width - 32, height: 110) }
    var panes: [CGRect] { [pill, bar] }

    var body: some View {
        ZStack(alignment: .topLeading) {
            if live {
                LiveGlassReference.CardBackdrop(art: art, size: size, kitWide: kitWide)
            } else {
                CardBackdrop(art: art, size: size)
            }
            pane(Capsule(), tint: WebGlass.pillTintOpacity, in: pill)
            pane(RoundedRectangle(cornerRadius: 12), tint: WebGlass.barTintOpacity, in: bar)
        }
        .frame(width: size.width, height: size.height, alignment: .topLeading)
        .coordinateSpace(.named(Self.space))
        .clipShape(.rect(cornerRadius: 12))
        .environment(\.kitWide, kitWide)
    }

    @ViewBuilder
    private func pane<S: InsettableShape>(_ shape: S, tint: Double, in rect: CGRect) -> some View {
        Color.clear
            .frame(width: rect.width, height: rect.height)
            .background {
                if live {
                    LiveGlassReference.BackdropGlass(shape: shape, tintOpacity: tint, cardSize: size, coordinateSpace: Self.space) {
                        LiveGlassReference.CardBackdrop(art: art, size: size, kitWide: kitWide)
                    }
                } else {
                    WebBackdropGlass(shape: shape, tintOpacity: tint, art: art, cardSize: size, coordinateSpace: Self.space)
                }
            }
            .padding(.leading, rect.minX)
            .padding(.top, rect.minY)
    }
}

/// The series hero with a frosted panel across it, as the Seen-before card sits.
@MainActor
private struct PanelFixture: View {
    let hero: PanelGlass.Backdrop
    let live: Bool

    var panel: CGRect {
        CGRect(x: 32, y: (hero.height * 0.55).rounded(), width: hero.frame.width - 64, height: 150)
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        ZStack(alignment: .topLeading) {
            HeroShade(kind: .show, backdrop: hero.backdrop, color: hero.color, height: hero.height)
            Group {
                if live {
                    Color.clear.modifier(LiveGlassReference.PanelGlass(shape: AnyShape(shape)))
                } else {
                    Color.clear.panelGlass(in: shape)
                }
            }
            .frame(width: panel.width, height: panel.height)
            .padding(.leading, panel.minX)
            .padding(.top, panel.minY)
        }
        .frame(width: hero.frame.width, alignment: .topLeading)
        .coordinateSpace(.named(PanelGlass.heroSpace))
        .environment(\.panelGlassBackdrop, hero)
    }
}

/// How far two window shots differ inside some rects, in 8-bit levels.
private struct Diff: CustomStringConvertible {
    let mean: Double
    let p999: Int
    let max: Int

    init(_ a: CGImage, _ b: CGImage, in rects: [CGRect]) throws {
        let scale = UITraitCollection.current.displayScale
        let left = try Self.pixels(a)
        let right = try Self.pixels(b)
        var total = 0
        var count = 0
        var histogram = [Int](repeating: 0, count: 256)
        for rect in rects {
            let box = CGRect(x: rect.minX * scale, y: rect.minY * scale, width: rect.width * scale, height: rect.height * scale).integral
            for y in Swift.max(0, Int(box.minY))..<Swift.min(a.height, Int(box.maxY)) {
                for x in Swift.max(0, Int(box.minX))..<Swift.min(a.width, Int(box.maxX)) {
                    let at = (y * a.width + x) * 4
                    var worst = 0
                    for channel in 0..<3 {
                        let delta = abs(Int(left[at + channel]) - Int(right[at + channel]))
                        total += delta
                        worst = Swift.max(worst, delta)
                    }
                    histogram[worst] += 1
                    count += 1
                }
            }
        }
        mean = count > 0 ? Double(total) / Double(count * 3) : 0
        var seen = 0
        var percentile = 255
        for (level, n) in histogram.enumerated() {
            seen += n
            if Double(seen) >= Double(count) * 0.999 {
                percentile = level
                break
            }
        }
        p999 = percentile
        max = histogram.lastIndex { $0 > 0 } ?? 0
    }

    func within(_ limit: WindowSuites.GlassBakeSnapshotTests.Limit) -> Bool {
        mean <= limit.mean && p999 <= limit.p999
    }

    var description: String {
        "mean \(String(format: "%.2f", mean)) p99.9 \(p999) max \(max)"
    }

    private static func pixels(_ image: CGImage) throws -> [UInt8] {
        var bytes = [UInt8](repeating: 0, count: image.width * image.height * 4)
        let context = try #require(CGContext(
            data: &bytes,
            width: image.width,
            height: image.height,
            bitsPerComponent: 8,
            bytesPerRow: image.width * 4,
            space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        return bytes
    }
}
