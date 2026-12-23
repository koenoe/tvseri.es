import Artwork
import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// What to binge in a window of each pose: what a fold, a finger and an
    /// answer do to an open picture and a wall on its way, and (with
    /// `SNAPSHOT_DIR`) its pictures.
    @MainActor
    @Suite(.serialized)
    struct HomeBingeWallTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        /// The Duo's three and an iPhone's 440. A navigation stack keeps the
        /// simulator's 84 pt trailing inset, which is the Duo's bar closed
        /// and open wide; the other two haven't got one, so they're that much
        /// wider here.
        private static let poses = [
            SnapshotWindow.closed,
            SnapshotWindow.Pose(name: "tall", size: CGSize(width: 669 + 84, height: 951), bar: 0),
            SnapshotWindow.wide,
            SnapshotWindow.Pose(name: "promax", size: CGSize(width: 440 + 84, height: 956), bar: 0),
        ]

        private static func walls(own: String? = nil) throws -> [Home.BingeWall] {
            var json = DemoHomeData.home
            if let own { json = json.replacing(#""own":null"#, with: "\"own\":\"\(own)\"") }
            let home = try JSONDecoder().decode(Home.self, from: Data(json.utf8))
            return try #require(home.sections.first { $0.kind == .bingeWall }).walls
        }

        private func show(_ walls: [Home.BingeWall], _ motion: BingeWallMotion, in pose: SnapshotWindow.Pose, model: AppModel, type: DynamicTypeSize = .large) throws -> UIWindow {
            let page = NavigationStack {
                ScrollView {
                    BingeWallSection(walls: walls, motion: motion)
                        .padding(.vertical, Spacing.s24)
                }
                .background(Color(.ground).ignoresSafeArea())
            }
            .environment(model)
            .dynamicTypeSize(type)
            return try SnapshotWindow.show(page, in: pose)
        }

        /// A fold lands while a picture is open, while it's opening, and
        /// while a finger holds the slider: each is still so after it.
        @Test func aFoldKeepsTheOpenPictureAndTheHeldWall() async throws {
            let walls = try Self.walls()
            let motion = BingeWallMotion(walls.map(\.key))
            let window = try show(walls, motion, in: SnapshotWindow.closed, model: DemoServices.model(.signedOut))
            defer { window.isHidden = true }
            await SnapshotWindow.frames(5)
            #expect(motion.level == 1 && motion.zoom == 1)

            motion.open(walls[1].picks[0], of: .weekend)
            await SnapshotWindow.frames(4)
            window.frame.size = SnapshotWindow.wide.size
            #expect(await SnapshotWindow.frames(until: { motion.grown == 1 }))
            window.frame.size = SnapshotWindow.tall.size
            await SnapshotWindow.frames(5)
            #expect(motion.isOpen && motion.opened?.pick.id == walls[1].picks[0].id)

            let from = motion.take()
            #expect(!motion.isOpen, "the slider closes an open picture")
            motion.hold(at: from + 0.6)
            window.frame.size = SnapshotWindow.closed.size
            await SnapshotWindow.frames(5)
            #expect(motion.zoom == 1.6)
            motion.release(speed: 0)
            #expect(await SnapshotWindow.frames(until: { motion.zoom == 2 && motion.opened == nil }))
            #expect(motion.level == 2)
        }

        /// The same in Home itself, signed out and in: its page lays its
        /// sections out anew on every fold, and the wall is still the one it
        /// was, as it was.
        @Test(arguments: [DemoServices.Mode.signedOut, .signedIn])
        func homeKeepsItsWallThroughEveryFold(_ mode: DemoServices.Mode) async throws {
            let model = DemoServices.model(mode)
            if mode == .signedIn { await model.refresh() }
            BingeWallMotion.latest = nil
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(HomeRoot().environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["binge-wall"] != nil }, limit: 600), "no wall on Home")
            let section = try #require(SnapshotFrames.frames["binge-wall"])
            let scroll = try #require(SnapshotWindow.primaryScroll(in: window))
            scroll.setContentOffset(CGPoint(x: 0, y: scroll.contentOffset.y + section.minY - 80), animated: false)
            _ = await SnapshotWindow.settle()
            let motion = try #require(BingeWallMotion.latest)
            let pick = try Self.walls()[1].picks[0]
            motion.open(pick, of: .weekend)
            for pose in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed] {
                window.frame.size = pose.size
                _ = await SnapshotWindow.settle()
                #expect(BingeWallMotion.latest === motion, "\(pose.name): another wall")
                #expect(motion.isOpen && motion.opened?.pick.id == pick.id, "\(pose.name): closed")
            }
            let from = motion.take()
            motion.hold(at: from + 0.6)
            for pose in [SnapshotWindow.wide, SnapshotWindow.closed] {
                window.frame.size = pose.size
                _ = await SnapshotWindow.settle()
                #expect(BingeWallMotion.latest === motion && motion.zoom == from + 0.6, "\(pose.name): let go")
            }
        }

        /// Under Reduce Motion nothing is ever between two places.
        @Test func reduceMotionNeverTravels() async throws {
            let walls = try Self.walls()
            let motion = BingeWallMotion(walls.map(\.key))
            motion.reduceMotion = true
            var between = false
            func watch(until done: () -> Bool) async -> Bool {
                await SnapshotWindow.frames(until: {
                    if motion.zoom != motion.zoom.rounded() || (motion.grown != 0 && motion.grown != 1) { between = true }
                    return done()
                })
            }
            motion.go(to: 3)
            #expect(await watch { motion.zoom == 3 && motion.wallFade == 1 })
            motion.open(walls[3].picks[0], of: .season)
            #expect(motion.grown == 1 && motion.isOpen)
            motion.close()
            #expect(await watch { motion.opened == nil })
            #expect(!between)
        }

        /// A tall picture draws its poster, and one whose poster doesn't load
        /// its backdrop: on the wall and opened.
        @Test(arguments: [true, false])
        func aPosterThatFailsLeavesItToTheBackdrop(_ loads: Bool) async throws {
            let poster = loads ? "https://image.tmdb.org/t/p/w300_and_h450_bestv2/binge-red.jpg" : "http://127.0.0.1:9/poster.jpg"
            let backdrop = "https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/binge-green.jpg"
            for (url, color, size) in [(poster, UIColor.red, CGSize(width: 200, height: 300)), (backdrop, .green, CGSize(width: 320, height: 180))] where loads || url == backdrop {
                let data = UIGraphicsImageRenderer(size: size).pngData { context in
                    color.setFill()
                    context.fill(CGRect(origin: .zero, size: size))
                }
                let scale = UITraitCollection.current.displayScale
                let address = try #require(Picture.address(url, slot: .card, pose: .closed, displayScale: scale))
                ArtworkCache.seed(data, as: address, slot: .card, displayScale: scale)
            }
            let walls = try Self.walls().map { wall in
                var wall = wall
                for index in wall.picks.indices {
                    wall.picks[index].show.poster = poster
                    wall.picks[index].show.backdrop = backdrop
                }
                return wall
            }
            let size = CGSize(width: 340, height: 520)
            let motion = BingeWallMotion(walls.map(\.key))
            let stage = NavigationStack {
                BingeWallStage(walls: walls, place: BingeWallPlace(country: "GB", day: "2026-12-23"), isNear: true, motion: motion)
                    .frame(width: size.width, height: size.height)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
            let window = try SnapshotWindow.show(stage.environment(DemoServices.model(.signedOut)), in: SnapshotWindow.closed)
            defer { window.isHidden = true }

            /// Whether the picture in `frame` is red, a poster, or green.
            func isPoster(_ frame: CGRect) throws -> Bool? {
                let pixel = try ConnectedAppsSettingsTests.pixel(SnapshotWindow.draw(window), at: CGPoint(x: frame.midX, y: frame.minY + frame.height * 0.15))
                if pixel[0] > 150, pixel[1] < 90 { return true }
                return pixel[1] > 150 && pixel[0] < 90 ? false : nil
            }
            let zoom = BingeWallZoom(walls.map { $0.picks.map(\.minutes) }, in: size)
            let frames = zoom.layouts[1].tiles.map(zoom.frame)
            #expect(await SnapshotWindow.frames(until: { (try? frames.allSatisfy { try isPoster($0) != nil }) == true }), "a picture without art")
            for frame in frames {
                #expect(try isPoster(frame) == (loads && frame.width / frame.height < 12.0 / 11), "\(frame)")
            }
            #expect(!loads || frames.contains { $0.width / $0.height < 12.0 / 11 })

            motion.open(walls[1].picks[0], of: .weekend)
            #expect(await SnapshotWindow.frames(until: { motion.grown == 1 }))
            await SnapshotWindow.frames(30)
            #expect(try isPoster(CGRect(origin: .zero, size: size)) == loads)
        }

        /// Pressed again while it closes, a picture turns round from where
        /// it is; a wall on its way stops under a finger and goes on after.
        @Test func aMoveIsCaughtWhereItIs() async throws {
            let walls = try Self.walls()
            let motion = BingeWallMotion(walls.map(\.key))
            let pick = walls[1].picks[0]
            motion.open(pick, of: .weekend)
            #expect(await SnapshotWindow.frames(until: { motion.grown > 0.5 }))
            motion.close()
            await SnapshotWindow.frames(2)
            let caught = motion.grown
            #expect(caught > 0)
            motion.open(pick, of: .weekend)
            #expect(motion.grown == caught)
            #expect(await SnapshotWindow.frames(until: { motion.grown == 1 }))

            motion.go(to: 3)
            #expect(await SnapshotWindow.frames(until: { motion.zoom > 1.5 }))
            motion.touched()
            let held = motion.zoom
            await SnapshotWindow.frames(3)
            #expect(motion.zoom == held)
            motion.untouched()
            #expect(await SnapshotWindow.frames(until: { motion.zoom == 3 }))
        }

        /// The member's own answer replaces everyone's: the length stays the
        /// one it was at, by name, whatever walls the answer has.
        @Test func anotherAnswerKeepsTheLength() {
            let motion = BingeWallMotion([.tonight, .weekend, .month, .season])
            #expect(motion.level == 1)
            motion.shows([.weekend, .month])
            #expect(motion.level == 0 && motion.zoom == 0)
            motion.shows([.tonight, .season])
            #expect(motion.level == 0)
        }

        @Test(.enabled(if: folder != nil))
        func everyWallAndCard() async throws {
            let folder = URL(filePath: try #require(Self.folder))
            await SnapshotArtwork.home()
            let walls = try Self.walls()
            let own = try Self.walls(own: "watchlist")
            let watching = try Self.walls(own: "watching")
            let member = DemoServices.model(.signedIn)
            await member.refresh()
            for pose in Self.poses {
                let motion = BingeWallMotion(walls.map(\.key))
                let window = try show(walls, motion, in: pose, model: DemoServices.model(.signedOut))
                func draw(_ name: String) async throws {
                    try await Task.sleep(for: .milliseconds(700))
                    SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "wall-\(name)-\(pose.name)-sim.png"))
                }
                try await draw("weekend")
                motion.open(walls[1].picks[0], of: .weekend)
                try await draw("opened-logo")
                motion.open(walls[1].picks[3], of: .weekend)
                try await draw("opened-title")
                motion.close()
                try await draw("closed-again")
                let from = motion.take()
                motion.hold(at: from + 0.5)
                try await draw("between")
                motion.release(speed: 0)
                motion.go(to: 0)
                try await draw("tonight")
                motion.go(to: 2)
                try await draw("month")
                motion.go(to: 3)
                try await draw("season")
                window.isHidden = true

                let theirs = BingeWallMotion(watching.map(\.key))
                let watchingWindow = try show(watching, theirs, in: pose, model: member)
                try await Task.sleep(for: .milliseconds(300))
                theirs.open(watching[1].picks[1], of: .weekend)
                try await Task.sleep(for: .milliseconds(700))
                SnapshotPNG.write(SnapshotWindow.draw(watchingWindow), to: folder.appending(path: "wall-watching-opened-\(pose.name)-sim.png"))
                watchingWindow.isHidden = true

                let mine = BingeWallMotion(own.map(\.key))
                let memberWindow = try show(own, mine, in: pose, model: member)
                try await Task.sleep(for: .milliseconds(700))
                SnapshotPNG.write(SnapshotWindow.draw(memberWindow), to: folder.appending(path: "wall-member-\(pose.name)-sim.png"))
                mine.open(own[1].picks[1], of: .weekend)
                try await Task.sleep(for: .milliseconds(700))
                SnapshotPNG.write(SnapshotWindow.draw(memberWindow), to: folder.appending(path: "wall-member-opened-\(pose.name)-sim.png"))
                memberWindow.isHidden = true

                for (name, type) in [("xxxl", DynamicTypeSize.xxxLarge), ("ax3", .accessibility3)] {
                    let large = BingeWallMotion(walls.map(\.key))
                    let largeWindow = try show(walls, large, in: SnapshotWindow.Pose(name: pose.name, size: CGSize(width: pose.size.width, height: 1200), bar: pose.bar), model: DemoServices.model(.signedOut), type: type)
                    try await Task.sleep(for: .milliseconds(700))
                    SnapshotPNG.write(SnapshotWindow.draw(largeWindow), to: folder.appending(path: "wall-\(name)-\(pose.name)-sim.png"))
                    large.open(walls[1].picks[0], of: .weekend)
                    try await Task.sleep(for: .milliseconds(700))
                    SnapshotPNG.write(SnapshotWindow.draw(largeWindow), to: folder.appending(path: "wall-\(name)-opened-\(pose.name)-sim.png"))
                    largeWindow.isHidden = true
                }
            }
        }
    }
}
