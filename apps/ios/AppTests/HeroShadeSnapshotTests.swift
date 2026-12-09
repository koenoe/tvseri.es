import Artwork
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The hero shade without its mask (`HeroVeil`) against the masked one
    /// it replaced (`LiveGlassReference.MaskedHeroShade`), per Duo pose, on
    /// the seeded high-contrast picture: the series hero, the Spotlight at
    /// rest and halfway between two slides' colours, and a hero whose
    /// ambient never loads. Each pair is drawn in a real window on the page's
    /// ink, as the app draws it. With `SNAPSHOT_DIR` set, writes
    /// `shade-<case>-<pose>-old.png` and `-new.png`.
    @MainActor
    struct HeroShadeSnapshotTests {
        /// Plain layers and the same bitmap: the pairs differ only by 8-bit
        /// rounding of the baked alpha and the veil's ink stops.
        static let limit = PixelDiff.Limit(mean: 0.35, p999: 3)

        enum Case: String, CaseIterable {
            case show, spotlight, spotlightMixed, bare
        }

        @Test(arguments: Case.allCases)
        func theUnmaskedShadeMatchesTheMaskedOneInEveryPose(_ shade: Case) async throws {
            PairShots.seed()
            Self.seedBare()
            for pose in SnapshotWindow.all {
                let fixture = Fixture(shade: shade, pose: pose)
                let old = try await PairShots.shoot(fixture.view(old: true), in: pose)
                let new = try await PairShots.shoot(fixture.view(old: false), in: pose)
                try PairShots.write(old, "shade-\(shade)-\(pose.name)-old")
                try PairShots.write(new, "shade-\(shade)-\(pose.name)-new")
                let diff = try PixelDiff(old, new, in: [fixture.rect])
                PairShots.log("\(shade) \(pose.name): \(diff)", file: "hero-shade")
                #expect(diff.within(Self.limit), "\(shade) \(pose.name): \(diff)")
            }
        }

        /// The limit sees the veil: a copy baked for the other kind's mask,
        /// put where the series hero looks for its own, falls outside it.
        @Test func aWrongVeilFallsOutsideTheLimit() async throws {
            PairShots.seed()
            let pose = SnapshotWindow.tall
            let fixture = Fixture(shade: .show, pose: pose)
            let recipe = HeroShadeRecipe(.show, height: fixture.height, window: pose.size)
            let wrong = HeroShadeRecipe(.spotlight, height: fixture.height, window: pose.size)
            let address = try #require(Picture.address(HeroShade.ambientSource(PairShots.artURL), slot: .ambient, pose: Pose(pose.size), displayScale: 1))
            let ambient = try #require(ArtworkCache.inMemory(address, slot: .ambient))
            let key = HeroVeil.key(address, recipe: recipe, width: fixture.width)
            ArtworkCache.storeMade(try #require(HeroVeil.bake(ambient, recipe: wrong, width: fixture.width)), forKey: key.cacheKey)
            defer { ArtworkCache.storeMade(HeroVeil.bake(ambient, recipe: recipe, width: fixture.width)!, forKey: key.cacheKey) }
            let old = try await PairShots.shoot(fixture.view(old: true), in: pose)
            let new = try await PairShots.shoot(fixture.view(old: false), in: pose)
            let diff = try PixelDiff(old, new, in: [fixture.rect])
            PairShots.log("wrong veil: \(diff)", file: "hero-shade")
            #expect(!diff.within(Self.limit), "A wrong veil passed: \(diff)")
        }

        /// A hero's title art lost its clear shadow (`LogoShadow`): the same
        /// pixels, in every pose.
        @Test func theHeroLogoWithoutItsClearShadowIsTheSame() async throws {
            PairShots.seed([.logo])
            let box = CGSize(width: 320, height: 120)
            let rect = CGRect(x: 32, y: 40, width: box.width, height: box.height).insetBy(dx: -16, dy: -16)
            for pose in SnapshotWindow.all {
                let old = try await PairShots.shoot(
                    Picture(PairShots.artURL, .logo)
                        .frame(width: box.width, height: box.height, alignment: .bottomLeading)
                        .shadow(color: .black.opacity(0), radius: 6, y: 2)
                        .padding(.leading, 32).padding(.top, 40),
                    in: pose
                )
                let new = try await PairShots.shoot(
                    TitleArt(logo: PairShots.artURL, title: "Title", variant: .hero, box: box)
                        .padding(.leading, 32).padding(.top, 40),
                    in: pose
                )
                let diff = try PixelDiff(old, new, in: [rect])
                PairShots.log("hero logo \(pose.name): \(diff)", file: "hero-shade")
                #expect(diff.max == 0, "hero logo \(pose.name): \(diff)")
            }
        }

        /// A picture whose hero is in memory and whose ambient never loads.
        static let bareURL = "https://snapshot.invalid/hero-shade-bare.png"

        private static func seedBare() {
            guard let data = PairShots.picturePNG, let url = URL(string: bareURL) else { return }
            ArtworkCache.seed(data, as: url, slot: .hero, displayScale: PairShots.displayScale)
        }
    }
}

/// One shade as a screen draws it, old or new, on the page's ink.
@MainActor
private struct Fixture {
    let shade: WindowSuites.HeroShadeSnapshotTests.Case
    let pose: SnapshotWindow.Pose

    var width: CGFloat {
        pose.size.width - pose.bar
    }

    var kind: HeroShade.Kind {
        switch shade {
        case .show, .bare: .show
        case .spotlight, .spotlightMixed: .spotlight
        }
    }

    /// The series hero's band (520 closed, 720 held tall, the screen open
    /// wide) or the Spotlight's stage.
    var height: CGFloat {
        switch kind {
        case .show:
            switch pose.name {
            case SnapshotWindow.closed.name: 520
            case SnapshotWindow.tall.name: 720
            default: pose.size.height
            }
        case .spotlight:
            Pose(pose.size).spotlightHeight(screen: pose.size.height)
        }
    }

    var rect: CGRect {
        let reach = HeroShadeRecipe(kind, height: height, window: pose.size).reach
        return CGRect(x: 0, y: 0, width: width, height: min(height + reach, pose.size.height))
    }

    private var backdrop: String {
        shade == .bare ? WindowSuites.HeroShadeSnapshotTests.bareURL : PairShots.artURL
    }

    /// The Spotlight's ground: its slide's colour at rest, halfway to the
    /// next slide's when mixed (`SpotlightGround.color(for:)`).
    private var ink: Color? {
        switch shade {
        case .show, .bare: nil
        case .spotlight: Color(ink: PairShots.color)
        case .spotlightMixed: Color(ink: PairShots.color).mix(with: Color(ink: PairShots.otherColor), by: 0.5)
        }
    }

    func view(old: Bool) -> some View {
        let ink = ink
        let ground = ink ?? Color(ink: PairShots.color)
        let live: (@MainActor () -> Color)? = if let ink { { ink } } else { nil }
        return Group {
            if old {
                LiveGlassReference.MaskedHeroShade(
                    kind: kind,
                    backdrop: backdrop,
                    color: PairShots.color,
                    inkOverride: ink,
                    includeReachInFrame: kind == .spotlight,
                    height: height
                )
            } else {
                HeroShade(
                    kind: kind,
                    backdrop: backdrop,
                    color: PairShots.color,
                    liveInk: live,
                    includeReachInFrame: kind == .spotlight,
                    height: height
                )
            }
        }
        .frame(width: width, alignment: .top)
        .frame(maxHeight: .infinity, alignment: .top)
        .background(ground)
    }
}
