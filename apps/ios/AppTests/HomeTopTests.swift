import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The top of Home: the gap under the member's own rows whichever of
    /// them is there, and what a tile there knows of its series.
    @MainActor
    struct HomeTopTests {
        /// A first sync's strip on its own (nothing in progress, no This
        /// week) is a personal row like any other: the section gap under it,
        /// never the Spotlight's
        @Test(arguments: ["closed", "tall", "wide"])
        func aStripAloneHasTheSectionGapUnderIt(_ poseName: String) async throws {
            let (pose, shown) = try #require([(Pose.closed, SnapshotWindow.closed), (.tall, SnapshotWindow.tall), (.wide, SnapshotWindow.wide)].first { $0.1.name == poseName })
            let me = DemoContract.answer("home-me/member-first-sync") { me in
                me["continueWatching"] = NSNull()
                me["thisWeek"] = [Any]()
            }
            SnapshotFrames.frames = [:]
            let model = DemoServices.model(.signedIn, answers: ["/api/app/home/me": TestPictures.here(me)])
            await model.refresh()
            let window = try SnapshotWindow.show(HomeRoot().environment(model), in: shown)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["home-sync-strip"] != nil }, limit: 300), "\(poseName): no strip")
            _ = await SnapshotWindow.settle()
            let strip = try #require(SnapshotFrames.frames["home-sync-strip"])
            let next = try #require(SnapshotFrames.frames["top-picks"], "\(poseName): no Top picks")
            #expect(abs(next.minY - strip.maxY - pose.sectionGap) < 1, "\(poseName): \(next.minY - strip.maxY) under the strip, not \(pose.sectionGap)")
        }

        /// A Spotlight slide is one link named by its series; its rank and
        /// facts are spoken after the name
        @Test func aSlideSaysItsRankAndFacts() async throws {
            let home = try JSONDecoder().decode(Home.self, from: Data(DemoHomeData.home.utf8))
            let tile = try #require(home.sections.first { $0.kind == .spotlight }?.items.first)
            let model = DemoServices.model(.signedOut)
            await model.refresh()
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(HomeRoot().environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            var slide: NSObject?
            _ = await SnapshotWindow.frames(until: {
                slide = AccessibilityTree.elements(in: window) { $0 == tile.title }.first { $0.accessibilityValue?.isEmpty == false }
                return slide != nil
            }, limit: 300)
            #expect(slide?.accessibilityValue == ([tile.label] + tile.facts).joined(separator: ", "))
        }
    }
}
