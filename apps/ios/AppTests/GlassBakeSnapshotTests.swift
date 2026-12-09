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
        private nonisolated static let folder = PairShots.folder
        static let artURL = PairShots.artURL
        static let color = PairShots.color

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
        static func limit(_ kind: Kind) -> PixelDiff.Limit {
            kind == .panel ? .init(mean: 0.7, p999: 4) : .init(mean: 0.9, p999: 24)
        }

        enum Kind: String, CaseIterable {
            case card, pick, panel
        }

        @Test(arguments: Kind.allCases)
        func theBakedGlassMatchesTheLiveBlurInEveryPose(_ kind: Kind) async throws {
            PairShots.seed()
            for pose in SnapshotWindow.all {
                let live = try await Self.shoot(kind, pose: pose, blur: nil)
                let baked = try await Self.shoot(kind, pose: pose, blur: GlassBake.blur)
                try PairShots.write(live.image, "glass-\(kind)-\(pose.name)-live")
                try PairShots.write(baked.image, "glass-\(kind)-\(pose.name)-baked")
                let diff = try PixelDiff(live.image, baked.image, in: live.panes)
                PairShots.log("\(kind) \(pose.name): \(diff)", file: "glass-bake")
                #expect(diff.within(Self.limit(kind)), "\(kind) \(pose.name): \(diff)")
                // The rest of the card (the sharp art under the shade, now
                // drawn from `CardShade`) is the same picture.
                let whole = try PixelDiff(live.image, baked.image, in: [live.whole])
                #expect(whole.within(Self.limit(kind)), "\(kind) \(pose.name) whole: \(whole)")
            }
        }

        /// The limit means something: a blur 30% short of the live one, or
        /// none at all, falls outside it.
        @Test func aWrongBlurFallsOutsideTheLimit() async throws {
            PairShots.seed()
            let pose = SnapshotWindow.tall
            let live = try await Self.shoot(.card, pose: pose, blur: nil)
            var short = GlassBake.blur
            short.sigmaPerPoint *= 0.7
            var none = GlassBake.blur
            none.sigmaPerPoint = 0.01
            for blur in [short, none] {
                let wrong = try await Self.shoot(.card, pose: pose, blur: blur)
                let diff = try PixelDiff(live.image, wrong.image, in: live.panes)
                PairShots.log("wrong blur \(blur.sigmaPerPoint): \(diff)", file: "glass-bake")
                #expect(!diff.within(Self.limit(.card)), "A blur of \(blur.sigmaPerPoint) passed: \(diff)")
            }
        }

        /// Finds the bake that matches: sigmas near 1 per point, in linear
        /// light or gamma-encoded sRGB; then the best at 3×. A tool for when the live look changes; not a
        /// gate.
        @Test(.enabled(if: folder != nil))
        func calibrate() async throws {
            PairShots.seed()
            let pose = SnapshotWindow.tall
            for kind in Kind.allCases {
                let live = try await Self.shoot(kind, pose: pose, blur: nil)
                var best: (GlassBake.Blur, PixelDiff)?
                for space in [GlassBake.Blur.Space.linear, .sRGB] {
                    for sigma in [0.8, 0.9, 1.0, 1.1, 1.25] {
                        let blur = GlassBake.Blur(sigmaPerPoint: sigma, space: space, scale: 1)
                        let shot = try await Self.shoot(kind, pose: pose, blur: blur)
                        let diff = try PixelDiff(live.image, shot.image, in: live.panes)
                        PairShots.log("calibrate \(kind) \(space) sigma \(sigma): \(diff)", file: "glass-bake")
                        if best == nil || diff.p999 < best!.1.p999 || (diff.p999 == best!.1.p999 && diff.mean < best!.1.mean) {
                            best = (blur, diff)
                        }
                    }
                }
                guard var blur = best?.0 else { continue }
                PairShots.log("calibrate \(kind) best: \(blur) \(best!.1)", file: "glass-bake")
                blur.scale = 3
                let shot = try await Self.shoot(kind, pose: pose, blur: blur)
                PairShots.log("calibrate \(kind) best at 3x: \(try PixelDiff(live.image, shot.image, in: live.panes))", file: "glass-bake")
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
            let image = try await PairShots.shoot(fixture, in: pose)
            return Shot(image: image, panes: panes, whole: whole)
        }

        private static var displayScale: CGFloat {
            PairShots.displayScale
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
