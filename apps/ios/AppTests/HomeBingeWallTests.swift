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
        private static let poses = SnapshotWindow.welcomePoses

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
                motion.go(to: 3)
                try await draw("season")
                window.isHidden = true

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
