import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The Favourites accordion's two forms as numbers: the web's desktop row
/// where the accordion gets 768 pt or more, stacked strips below it.
@MainActor
struct FavouritesFormTests {
    @Test func theRowTakesTheWidthTheAccordionGets() {
        // Open wide across the whole window (821 pt of page) and beside the sidebar (390).
        #expect(SliceAccordionForm.isRow(width: 821, windowWide: true, sidebarBeside: true))
        #expect(!SliceAccordionForm.isRow(width: 390, windowWide: true, sidebarBeside: false))
        #expect(!SliceAccordionForm.isRow(width: 767, windowWide: true, sidebarBeside: false))
        #expect(SliceAccordionForm.isRow(width: 768, windowWide: false, sidebarBeside: false))
    }

    @Test func beforeItsWidthTheWindowAndSidebarDecide() {
        #expect(SliceAccordionForm.isRow(width: nil, windowWide: true, sidebarBeside: false))
        #expect(!SliceAccordionForm.isRow(width: nil, windowWide: true, sidebarBeside: true))
        #expect(!SliceAccordionForm.isRow(width: nil, windowWide: false, sidebarBeside: false))
    }

    /// The web's `flex: 1 1 0` with the open slice growing 7, 8 apart.
    @Test func theOpenSliceTakesSevenShares() {
        let widths = SliceRowLayout.widths(total: 821, count: 5, open: 2)
        #expect(widths.count == 5)
        let total: CGFloat = widths.reduce(0, +) + 4 * Spacing.s8
        #expect(abs(total - 821) < 0.001)
        #expect(abs(widths[2] - widths[0] * 7) < 0.001)
        #expect(SliceRowLayout.widths(total: 400, count: 1, open: 0) == [400])
    }
}

extension WindowSuites {
    /// The section drawn open wide at the two widths a page gets: across the
    /// whole window the slices sit side by side, the open one widest; in
    /// the Library's detail column (390) they stack. Its ghost on the
    /// placeholder answer takes the loaded section's height in both forms.
    @MainActor
    struct FavouritesFormLayoutTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        /// The demo owner's favourites (`DemoProfileData.overviewOwner`).
        private static let demoCount = 3

        @Test func acrossTheWholeWindowTheSlicesSitSideBySide() async throws {
            let (slices, height) = try await draw(column: nil, loading: false, name: "favourites-wide-row")
            #expect(slices.count == Self.demoCount)
            for (index, frame) in slices.enumerated() {
                #expect(abs(frame.height - SliceRowLayout.height) < 1, "slice \(index) is \(frame.height) high")
                #expect(abs(frame.minY - slices[0].minY) < 1, "slice \(index) isn't in the row")
                if index > 0 { #expect(frame.minX > slices[index - 1].maxX, "slice \(index) overlaps") }
            }
            #expect(slices[0].width > slices[1].width * 6, "the open slice leads")
            // The row is 340 high whatever the count, so its ghost (five
            // slices) is the loaded section's height.
            let (_, ghostHeight) = try await draw(column: nil, loading: true, name: "favourites-wide-row-ghost")
            #expect(abs(ghostHeight - height) < 1, "ghost \(ghostHeight) vs \(height)")
        }

        @Test func besideTheSidebarTheSlicesStack() async throws {
            let (slices, _) = try await draw(column: 390, loading: false, name: "favourites-wide-column")
            #expect(slices.count == Self.demoCount)
            #expect(abs(slices[0].height - 300) < 1)
            for (index, frame) in slices.enumerated() where index > 0 {
                #expect(abs(frame.height - 56) < 1)
                #expect(abs(frame.minX - slices[0].minX) < 1)
                #expect(frame.minY > slices[index - 1].maxY, "slice \(index) isn't under the one before")
            }
            // Stacked, the ghost's five strips stand for up to five
            // favourites (`ProfileLoadingParityTests`: unsized height).
            let (ghost, _) = try await draw(column: 390, loading: true, name: "favourites-wide-column-ghost")
            #expect(ghost.count == 5)
        }

        /// One slice is always open: with a later one open, an answer with
        /// fewer series (a suggestion that became the first favourite) opens
        /// its last.
        @Test(arguments: [nil, 390] as [CGFloat?])
        func fewerSlicesStillHaveOneOpen(_ column: CGFloat?) async throws {
            AccessibilityTree.enable()
            let overview = try JSONDecoder().decode(ProfileOverview.self, from: Data(DemoProfileData.overviewOwner.utf8))
            let shown = Shown(try #require(overview.favourites))
            let root = NavigationStack {
                ScrollView {
                    ShrinkingFavourites(shown: shown)
                        .frame(width: column)
                        .environment(\.librarySidebarBeside, column != nil)
                        .padding(.horizontal, Spacing.page)
                }
            }
            .environment(DemoServices.model(.signedIn))
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(30)
            let last = try #require(AccessibilityTree.element(labelled: "Show \(shown.favourites.items[2].title)", in: window))
            #expect(last.accessibilityActivate())
            await SnapshotWindow.frames(40)

            SnapshotFrames.frames = [:]
            shown.favourites.items = Array(shown.favourites.items.prefix(1))
            await SnapshotWindow.frames(40)
            let slice = try #require(SnapshotFrames.frames["favourites-slice-0"])
            if let column {
                #expect(abs(slice.height - 300) < 1, "stacked, the only slice is closed: \(slice)")
                #expect(slice.width <= column)
            } else {
                #expect(slice.width > 600, "in the row, the only slice is closed: \(slice)")
            }
        }

        @Observable
        final class Shown {
            var favourites: ProfileOverview.Favourites
            init(_ favourites: ProfileOverview.Favourites) { self.favourites = favourites }
        }

        private struct ShrinkingFavourites: View {
            let shown: Shown

            var body: some View {
                ProfileFavouritesSection(favourites: shown.favourites, isOwner: true, isDayZero: false, username: "alex", toast: ToastCenter())
            }
        }

        /// Draws the section open wide in a column `column` wide (nil: the
        /// whole window), and returns the slices' frames and its height.
        private func draw(column: CGFloat?, loading: Bool, name: String) async throws -> ([CGRect], CGFloat) {
            let overview: ProfileOverview = try loading
                ? ProfileOverview.placeholder(owner: true)
                : JSONDecoder().decode(ProfileOverview.self, from: Data(DemoProfileData.overviewOwner.utf8))
            let favourites = try #require(overview.favourites)
            let model = DemoServices.model(.signedIn)
            let section = ProfileFavouritesSection(
                favourites: favourites,
                isOwner: true,
                isDayZero: false,
                username: "alex",
                toast: ToastCenter()
            )
            .ghostPulse(loading)
            .placeholderPage(loading)
            .recordsSnapshotFrame("favourites-section")
            .frame(width: column)
            .environment(\.librarySidebarBeside, column != nil)
            .padding(.horizontal, Spacing.page)
            .padding(.vertical, Spacing.s32)
            let root = NavigationStack {
                ScrollView { section }.background(Color(.ground))
            }
            .environment(model)
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(60)
            try save(window, name: name)
            let slices = (0..<5).compactMap { SnapshotFrames.frames["favourites-slice-\($0)"] }
            let height = try #require(SnapshotFrames.frames["favourites-section"]).height
            return (slices, height)
        }

        private func save(_ window: UIWindow, name: String) throws {
            guard let folder = Self.snapshotDir.map({ URL(filePath: $0) }) else { return }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "\(name).png"))
        }
    }
}

extension WindowSuites {
    /// Stats' Finished in the year is the same accordion (the web's one
    /// `SliceAccordion`): the desktop row across the whole window, stacked
    /// strips where the accordion gets less than 768, and the phone's card
    /// strip closed and held tall (`kitWide` off there).
    @MainActor
    struct FinishedAccordionLayoutTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        /// The demo year's finished series (`DemoProfileData.statsCurrent`).
        private static let demoCount = 3

        @Test func acrossTheWholeWindowTheSlicesSitSideBySide() async throws {
            let slices = try await draw(SnapshotWindow.wide, column: nil, name: "finished-wide-row")
            try #require(slices.count == Self.demoCount)
            for (index, frame) in slices.enumerated() {
                #expect(abs(frame.height - SliceRowLayout.height) < 1, "slice \(index) is \(frame.height) high")
                #expect(abs(frame.minY - slices[0].minY) < 1, "slice \(index) isn't in the row")
            }
            #expect(slices[0].width > slices[1].width * 6, "the open slice leads")
        }

        @Test func inANarrowColumnTheSlicesStack() async throws {
            let slices = try await draw(SnapshotWindow.wide, column: 390, name: "finished-wide-column")
            try #require(slices.count == Self.demoCount)
            #expect(abs(slices[0].height - 300) < 1)
            for frame in slices.dropFirst() { #expect(abs(frame.height - 56) < 1) }
        }

        @Test func closedAndHeldTallItIsTheCardStrip() async throws {
            for (pose, name) in [(SnapshotWindow.closed, "finished-closed"), (SnapshotWindow.tall, "finished-tall")] {
                let slices = try await draw(pose, column: nil, name: name)
                #expect(slices.isEmpty, "\(name) drew the accordion")
            }
        }

        @Test func favouritesHeldTall() async throws {
            let overview = try JSONDecoder().decode(ProfileOverview.self, from: Data(DemoProfileData.overviewOwner.utf8))
            let favourites = try #require(overview.favourites)
            let section = ProfileFavouritesSection(
                favourites: favourites,
                isOwner: true,
                isDayZero: false,
                username: "alex",
                toast: ToastCenter()
            )
            _ = try await show(section, in: SnapshotWindow.tall, column: nil, name: "favourites-tall")
        }

        private func draw(_ pose: SnapshotWindow.Pose, column: CGFloat?, name: String) async throws -> [CGRect] {
            let stats = try JSONDecoder().decode(ProfileStats.self, from: Data(DemoProfileData.statsCurrent.utf8))
            let finished = try #require(stats.finished)
            return try await show(
                ProfileStatsFinishedSection(finished: finished, year: stats.year),
                in: pose,
                column: column,
                name: name
            )
        }

        private func show(_ section: some View, in pose: SnapshotWindow.Pose, column: CGFloat?, name: String) async throws -> [CGRect] {
            let root = NavigationStack {
                ScrollView {
                    section
                        .frame(width: column)
                        .environment(\.librarySidebarBeside, column != nil)
                        .padding(.horizontal, Spacing.page)
                        .padding(.vertical, Spacing.s32)
                }
                .background(Color(.ground))
            }
            .environment(DemoServices.model(.signedIn))
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(root, in: pose)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(60)
            if let folder = Self.snapshotDir.map({ URL(filePath: $0) }) {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "\(name).png"))
            }
            return (0..<6).compactMap { SnapshotFrames.frames["finished-slice-\($0)"] }
        }
    }
}
