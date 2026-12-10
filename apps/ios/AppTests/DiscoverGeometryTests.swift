import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Discover's geometry on the demo stack, per pose and across folding:
    /// the decade row opens at now with its newest door on the page's
    /// trailing margin and older ones beside it, and swiped back its oldest
    /// starts on the leading margin; the network doors are equal and apart;
    /// every block of the hub, each landing and each index sits on the page
    /// margin (DESIGN.md, Spacing: 32 in every pose). Within 0.5 pt.
    @MainActor
    struct DiscoverGeometryTests {
        private static let tolerance: CGFloat = 0.5
        private static let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]

        @Test(arguments: ["closed", "tall", "wide"])
        func theDecadeRowOpensAtNowOnTheMargins(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let window = try await Self.hub(in: pose)
            defer { window.isHidden = true }
            let misses = try await Self.decadeMisses(in: window, pose: pose)
            #expect(misses.isEmpty, "\(poseName): \(misses.joined(separator: "; "))")
        }

        @Test func theDecadeRowKeepsItsPlaceAcrossFolding() async throws {
            let window = try await Self.hub(in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            for pose in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed, SnapshotWindow.wide, SnapshotWindow.closed] {
                let clock = ContinuousClock()
                let start = clock.now
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                // The turn's own layout pass, for the report (a hang shows here first).
                print("DISCOVER-FOLD \(pose.name): \(clock.now - start)")
                try await Self.settle()
                let misses = try await Self.decadeMisses(in: window, pose: pose, swipeBack: false)
                #expect(misses.isEmpty, "after turning \(pose.name): \(misses.joined(separator: "; "))")
            }
        }

        @Test(arguments: ["closed", "tall", "wide"])
        func theNetworkDoorsAreEqualAndApart(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let window = try await Self.hub(in: pose)
            defer { window.isHidden = true }
            let frames = SnapshotFrames.frames
            let column = try #require(frames["discover-title"])
            let count = pose.name == "wide" ? 5 : 4
            let doors = (0..<count).compactMap { frames["network-door-\($0)"] }
            #expect(doors.count == count, "\(poseName): \(doors.count) of \(count) network doors drawn")
            for door in doors {
                #expect(abs(door.width - doors[0].width) <= Self.tolerance, "\(poseName): door widths \(doors.map(\.width))")
                #expect(abs(door.height - doors[0].height) <= Self.tolerance, "\(poseName): door heights \(doors.map(\.height))")
            }
            for (index, door) in doors.enumerated() {
                for other in doors.dropFirst(index + 1) {
                    #expect(!door.insetBy(dx: 1, dy: 1).intersects(other), "\(poseName): doors overlap: \(door) and \(other)")
                }
            }
            // One row across the column: first on the leading margin, last on the trailing one.
            #expect(abs((doors.first?.minX ?? 0) - column.minX) <= Self.tolerance, "\(poseName): first door at \(doors.first?.minX ?? 0)")
            #expect(abs((doors.last?.maxX ?? 0) - column.maxX) <= Self.tolerance, "\(poseName): last door ends at \(doors.last?.maxX ?? 0), column at \(column.maxX)")
            if let essentials = frames["essentials"], let door = doors.first {
                // The web's `mb-2.5` (10) under Essentials on a phone, `md:mb-4` open wide.
                let gap = door.minY - essentials.maxY
                #expect(abs(gap - (pose.name == "wide" ? 16 : 10)) <= Self.tolerance, "\(poseName): Essentials to the doors \(gap)")
            }
        }

        /// Country and language: both halves drawn in every pose, side by
        /// side across the column, no door on another.
        @Test(arguments: ["closed", "tall", "wide"])
        func theWherePairFillsTheColumn(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let window = try await Self.hub(in: pose)
            defer { window.isHidden = true }
            let frames = SnapshotFrames.frames
            let column = try #require(frames["discover-title"])
            let halves = (0..<2).map { half in
                Array((0..<20).lazy.map { frames["where-door-\(half)-\($0)"] }.prefix { $0 != nil }.compactMap { $0 })
            }
            #expect(halves.allSatisfy { $0.count >= 3 }, "\(poseName): doors drawn \(halves.map(\.count))")
            let doors = halves.flatMap { $0 }
            for door in doors {
                #expect(door.width > 40 && door.height > 40, "\(poseName): a door is \(door.size)")
                #expect(door.minX >= column.minX - Self.tolerance && door.maxX <= column.maxX + Self.tolerance, "\(poseName): door \(door) off the column \(column.minX)...\(column.maxX)")
            }
            for (index, door) in doors.enumerated() {
                for other in doors.dropFirst(index + 1) {
                    #expect(!door.insetBy(dx: 1, dy: 1).intersects(other), "\(poseName): doors overlap: \(door) and \(other)")
                }
            }
            // Country starts on the leading margin, Language ends on the trailing one.
            #expect(abs((halves[0].map(\.minX).min() ?? 0) - column.minX) <= Self.tolerance, "\(poseName): Country starts at \(halves[0].map(\.minX).min() ?? 0)")
            #expect(abs((halves[1].map(\.maxX).max() ?? 0) - column.maxX) <= Self.tolerance, "\(poseName): Language ends at \(halves[1].map(\.maxX).max() ?? 0), column at \(column.maxX)")
        }

        /// The hub: its title, every section's head and every shape that
        /// isn't a row on the column; each row's first tile on its leading
        /// edge at rest.
        @Test(arguments: ["closed", "tall", "wide"])
        func everyHubBlockSitsOnThePageMargin(_ poseName: String) async throws {
            let pose = try #require(Self.poses.first { $0.name == poseName })
            let window = try await Self.hub(in: pose)
            defer { window.isHidden = true }
            let frames = Self.loaded(SnapshotFrames.frames)
            let column = try #require(frames["discover-title"])
            let heads = ["duration", "favourites", "go-deeper", "decade", "where", "network", "theme", "genre"].map { "lead-\($0)-head" }
            let bodies = ["where", "network", "theme", "genre"].map { "lead-body-\($0)" }
            let rows = ["lead-row-duration", "lead-row-go-deeper"]
            var misses = Self.marginMisses(frames, column: column, full: heads + bodies, leading: rows)
            misses += (heads + bodies + rows).filter { frames[$0] == nil }.map { "\($0): not drawn" }
            #expect(misses.isEmpty, "\(poseName): \(misses.joined(separator: "; "))")
        }

        /// Each landing kind: its hero, every section's head or body and the
        /// end card on the column the hero sets.
        @Test(arguments: LandingKind.allCases.filter { $0 != .unknown })
        func everyLandingBlockSitsOnThePageMargin(_ kind: LandingKind) async throws {
            for pose in Self.poses {
                let frames = try await FrameParity.frames(of: Self.landing(kind), in: pose)
                let column = try #require(frames["lead-hero"], "\(kind) \(pose.name): no hero")
                let sections = frames.keys.filter { $0.hasPrefix("landing-") && $0.split(separator: "-").count >= 3 && Int($0.split(separator: "-")[1]) != nil }
                let leads = frames.keys.filter { $0.hasPrefix("lead-") && $0 != "lead-hero" }
                var misses = Self.marginMisses(frames, column: column, full: leads.filter { $0.hasSuffix("-head") || $0 == "lead-end" }, leading: leads.filter { $0.hasSuffix("-body") })
                // Every section drew a block the test can hold to the margin.
                if leads.filter({ $0.hasSuffix("-head") || $0.hasSuffix("-body") }).count < sections.count {
                    misses.append("\(sections.count) sections, \(leads.count - 1) blocks on the margin: \(leads.sorted())")
                }
                #expect(misses.isEmpty, "\(kind) \(pose.name): \(misses.joined(separator: "; "))")
            }
        }

        /// A landing folded and unfolded in one window keeps every block on
        /// the margin of the pose it lands in.
        @Test(arguments: LandingKind.allCases.filter { $0 != .unknown })
        func everyLandingKeepsTheMarginAcrossFolding(_ kind: LandingKind) async throws {
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(Self.landing(kind), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Self.settle()
            for pose in [SnapshotWindow.wide, SnapshotWindow.tall, SnapshotWindow.closed] {
                window.frame = CGRect(origin: .zero, size: pose.size)
                window.layoutIfNeeded()
                try await Self.settle()
                let frames = Self.loaded(SnapshotFrames.frames)
                let column = try #require(frames["lead-hero"], "\(kind) \(pose.name): no hero")
                let leads = frames.keys.filter { $0.hasPrefix("lead-") && $0 != "lead-hero" }
                let misses = Self.marginMisses(frames, column: column, full: leads.filter { $0.hasSuffix("-head") || $0 == "lead-end" }, leading: leads.filter { $0.hasSuffix("-body") })
                #expect(misses.isEmpty, "\(kind) after turning \(pose.name): \(misses.joined(separator: "; "))")
            }
        }

        /// Each kind's index: its hero, chips and end card on the margin.
        @Test(arguments: LandingKind.allCases.filter(\.hasIndex))
        func everyIndexBlockSitsOnThePageMargin(_ kind: LandingKind) async throws {
            for pose in Self.poses {
                let root = NavigationStack {
                    LandingIndexScreen(kind: kind).toolbarVisibility(.hidden, for: .navigationBar)
                }
                .environment(DemoServices.model(.signedOut))
                let frames = try await FrameParity.frames(of: root, in: pose)
                // The end card spans the column; the hero and chips hug their words.
                let column = try #require(frames["landing-end"], "\(kind) \(pose.name): no end card")
                let misses = Self.marginMisses(frames, column: column, full: [], leading: ["index-hero", "index-chips"])
                #expect(misses.isEmpty, "\(kind) \(pose.name): \(misses.joined(separator: "; "))")
            }
        }

        // MARK: - Helpers

        /// The hub in `pose`, its answer drawn and settled.
        private static func hub(in pose: SnapshotWindow.Pose) async throws -> UIWindow {
            await SnapshotArtwork.discover()
            SnapshotFrames.frames = [:]
            let root = DiscoverRoot().environment(DemoServices.model(.signedOut))
            let window = try SnapshotWindow.show(root, in: pose)
            let drawn = await SnapshotWindow.frames { SnapshotFrames.frames["decade-door-4"] != nil && SnapshotFrames.frames["network-door-0"] != nil }
            #expect(drawn, "\(pose.name): the hub's answer never drew")
            try await settle()
            return window
        }

        /// Until the recorded frames hold still for 300 ms.
        private static func settle() async throws {
            try await Task.sleep(for: .milliseconds(800))
            var last = SnapshotFrames.frames
            for _ in 0..<15 {
                try await Task.sleep(for: .milliseconds(300))
                if SnapshotFrames.frames == last { return }
                last = SnapshotFrames.frames
            }
        }

        private static func loaded(_ frames: [String: CGRect]) -> [String: CGRect] {
            frames.filter { !$0.key.hasPrefix("placeholder-") }
        }

        /// `full` blocks span the column; `leading` ones start on its leading edge.
        private static func marginMisses(_ frames: [String: CGRect], column: CGRect, full: [String], leading: [String]) -> [String] {
            var misses: [String] = []
            if abs(column.minX - Spacing.page) > tolerance {
                misses.append("column starts at \(column.minX), not \(Spacing.page)")
            }
            for key in full + leading {
                guard let frame = frames[key] else { continue }
                if abs(frame.minX - column.minX) > tolerance {
                    misses.append("\(key).minX \(frame.minX) vs \(column.minX)")
                }
                if full.contains(key), abs(frame.maxX - column.maxX) > tolerance {
                    misses.append("\(key).maxX \(frame.maxX) vs \(column.maxX)")
                }
            }
            return misses
        }

        /// The decade doors against the column: open wide the grid fills it;
        /// a row opens with its newest door ending on the column's trailing
        /// edge and at least one more beside it in view, and swiped back to
        /// its start its oldest door begins on the leading edge.
        private static func decadeMisses(in window: UIWindow, pose: SnapshotWindow.Pose, swipeBack: Bool = true) async throws -> [String] {
            let frames = loaded(SnapshotFrames.frames)
            guard let column = frames["discover-title"] else { return ["no title"] }
            let doors = (0..<5).compactMap { frames["decade-door-\($0)"] }
            guard doors.count == 5, let oldest = doors.first, let newest = doors.last else { return ["\(doors.count) of 5 doors drawn"] }
            var misses: [String] = []
            if abs(newest.maxX - column.maxX) > tolerance {
                misses.append("newest door ends at \(newest.maxX), column at \(column.maxX)")
            }
            let screen = CGRect(x: 0, y: 0, width: column.maxX + Spacing.page, height: .infinity)
            let inView = doors.filter { $0.intersection(screen).width >= 40 }
            if inView.count < 2 {
                misses.append("\(inView.count) doors in view: \(doors.map { Int($0.minX) })")
            }
            if pose.name == "wide" || !swipeBack {
                if pose.name == "wide", abs(oldest.minX - column.minX) > tolerance {
                    misses.append("the grid starts at \(oldest.minX)")
                }
                return misses
            }
            // Swiped back to the start: the oldest door on the leading margin.
            guard let row = horizontalScroll(in: window, containing: CGPoint(x: newest.midX, y: newest.midY)) else {
                return misses + ["no scroll view under the row"]
            }
            row.setContentOffset(CGPoint(x: -row.adjustedContentInset.left, y: row.contentOffset.y), animated: false)
            try await settle()
            if let start = SnapshotFrames.frames["decade-door-0"], abs(start.minX - column.minX) > tolerance {
                misses.append("swiped back, the oldest door starts at \(start.minX)")
            }
            return misses
        }

        /// The innermost horizontally scrolling view under `point` (window coordinates).
        private static func horizontalScroll(in view: UIView, containing point: CGPoint) -> UIScrollView? {
            var found: UIScrollView?
            var stack: [UIView] = [view]
            while let next = stack.popLast() {
                if let scroll = next as? UIScrollView, scroll.contentSize.width > scroll.bounds.width + 1,
                   scroll.convert(scroll.bounds, to: nil).contains(point) {
                    found = scroll
                }
                stack.append(contentsOf: next.subviews)
            }
            return found
        }

        private static func landing(_ kind: LandingKind) -> some View {
            NavigationStack {
                LandingScreen(kind: kind, slug: DemoDiscoverData.slug(kind))
                    .toolbarVisibility(.hidden, for: .navigationBar)
            }
            .environment(DemoServices.model(.signedOut))
        }
    }
}
