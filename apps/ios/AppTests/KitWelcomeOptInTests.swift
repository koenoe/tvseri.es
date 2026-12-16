import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The welcome restyled shared pieces app-wide (15 Dec): the toast ran
    /// the closed width, the find field grew to a 44 pt capsule. Every other
    /// screen keeps main's look; the welcome opts in. These pin main's
    /// geometry by default and the welcome's behind its opt-in. The toast's
    /// height and its place open wide are the welcome's everywhere (16 Dec).
    @MainActor
    struct KitWelcomeOptInTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        // MARK: Toast

        /// Closed, the toast hugs its words between the page margins,
        /// centred on the content, long or short: never the full width.
        @Test func closedToastHugsItsWordsBetweenThePageMargins() async throws {
            let pose = SnapshotWindow.closed
            let content = pose.size.width - pose.bar
            let short = try await toastFrame(in: pose, message: "Added to watchlist")
            #expect(short.width < content - 2 * Spacing.page - 1, "a short toast ran the width: \(short)")
            #expect(abs(short.midX - content / 2) <= 1, "a short toast isn't centred: \(short)")

            let long = try await toastFrame(in: pose, message: "Marked 12 episodes of The Expanse as watched, from season 2 episode 4 to the finale")
            #expect(long.minX >= Spacing.page - 0.5, "a long toast starts at \(long.minX), past the page margin")
            #expect(long.maxX <= content - Spacing.page + 0.5, "a long toast ends at \(long.maxX), past the page margin")
            #expect(long.width > short.width, "a long toast didn't grow: \(long)")
            #expect(abs(long.midX - content / 2) <= 1, "a long toast isn't centred: \(long)")
        }

        /// Open wide it sits in the right pane, clear of the fold, flush
        /// with the pane's trailing margin, where the page's actions end
        /// (16 Dec: the welcome's placement, now every screen's); held tall
        /// it's centred on the window.
        @Test func wideAndTallToastsKeepTheirPlaces() async throws {
            let wide = SnapshotWindow.wide
            let wideFrame = try await toastFrame(in: wide, message: "Added to watchlist")
            let content = wide.size.width - wide.bar
            let paneEnd = content - Spacing.page
            #expect(wideFrame.minX >= wide.size.width / 2, "open wide the toast crosses the fold: \(wideFrame)")
            #expect(abs(wideFrame.maxX - paneEnd) <= 1, "open wide the toast ends at \(wideFrame.maxX), not the pane's margin \(paneEnd)")

            let tall = SnapshotWindow.tall
            let tallFrame = try await toastFrame(in: tall, message: "Added to watchlist")
            #expect(abs(tallFrame.midX - tall.size.width / 2) <= 1, "held tall the toast isn't centred: \(tallFrame)")
        }

        /// A one-line toast is a 48 pt capsule in every pose: its words take 12
        /// above and below, and the action's 44 pt target never stacks the
        /// capsule's padding on top (16 Dec: the welcome's height, every
        /// screen's; it was 68).
        @Test func aOneLineToastIsAFortyEightPointCapsule() async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.wide, SnapshotWindow.tall] {
                let frame = try await toastFrame(in: pose, message: "Stopped Severance at S01E01")
                #expect(abs(frame.height - 48) <= 1, "\(pose.name): the toast is \(frame.height) pt tall")
            }
        }

        /// The welcome's cover opts in: closed the capsule runs its own
        /// grid's width.
        @Test func welcomeToastRunsTheClosedWidthOnlyWhenAsked() async throws {
            let pose = SnapshotWindow.closed
            let content = pose.size.width - pose.bar
            let inset: CGFloat = 20
            let frame = try await toastFrame(in: pose, message: "Added to watchlist", horizontalPadding: inset, fillsClosedWidth: true)
            #expect(abs(frame.minX - inset) <= 1, "the welcome's toast starts at \(frame.minX)")
            #expect(abs(frame.width - (content - 2 * inset)) <= 1, "the welcome's toast is \(frame.width) wide")
        }

        // MARK: Find field

        /// Library Filter, Settings' Popular services and the country
        /// picker keep main's 36 pt field.
        @Test func hostsKeepTheThirtySixPointField() async throws {
            let page = try JSONDecoder().decode(SettingsServices.self, from: DemoSettingsData.services())
            let hosts: [(String, AnyView)] = [
                ("library-filter", AnyView(LibraryFilterSheet(find: .init(title: "Watching", query: .constant("dark")), asSheet: false, onClose: {}) { EmptyView() })),
                ("popular-services", AnyView(ScrollView { PopularServicesSection(page: page, onAdd: { _ in }).padding(Spacing.page) })),
                ("country-picker", AnyView(CountryPicker(countries: page.countries, selected: "GB", onPick: { _ in }).padding(Spacing.page))),
            ]
            for (name, host) in hosts {
                let frames = try await fieldFrames(host, named: ["find-field"])
                #expect(abs(frames[0].height - 36) <= 0.5, "\(name): the find field is \(frames[0].height) tall")
            }
        }

        /// The welcome's capsule is 44 tall, or the caller's height.
        @Test func welcomeFieldIsTheCapsulesHeight() async throws {
            let plain = try await fieldFrames(FindHost(style: .welcome()), named: ["find-field"])
            #expect(abs(plain[0].height - 44) <= 0.5, "the welcome's field is \(plain[0].height) tall")
            let floating = try await fieldFrames(FindHost(style: .welcome(height: 48, floating: true)), named: ["find-field"])
            #expect(abs(floating[0].height - 48) <= 0.5, "the floating field is \(floating[0].height) tall")
        }

        /// The clear takes a 44 pt target in every style while drawing where
        /// main drew it: 28 in from the 36 pt field's end (12 + 32 / 2), and
        /// concentric with the capsule's end in the welcome's.
        @Test(arguments: ["standard", "welcome", "floating"])
        func theClearTakesAFortyFourPointTarget(_ name: String) async throws {
            let (style, fromEnd): (ProfileLibraryFindField.Style, CGFloat) = switch name {
            case "welcome": (.welcome(), 22)
            case "floating": (.welcome(height: 48, floating: true), 24)
            default: (.standard, 28)
            }
            let frames = try await fieldFrames(FindHost(style: style), named: ["find-field", "find-clear-target"], saveAs: "find-\(name)")
            let (field, target) = (frames[0], frames[1])
            #expect(target.width >= 44 && target.height >= 44, "\(name): the clear's target is \(target.size)")
            #expect(abs(field.maxX - target.midX - fromEnd) <= 0.5, "\(name): the clear sits \(field.maxX - target.midX) from the end")
            #expect(abs(target.midY - field.midY) <= 0.5, "\(name): the clear is off the field's middle")
        }

        // MARK: Helpers

        private func toastFrame(
            in pose: SnapshotWindow.Pose,
            message: String,
            horizontalPadding: CGFloat? = nil,
            fillsClosedWidth: Bool = false
        ) async throws -> CGRect {
            SnapshotFrames.frames = [:]
            let center = ToastCenter()
            let root = ToastOverlay(center: center, horizontalPadding: horizontalPadding, fillsClosedWidth: fillsClosedWidth)
                .environment(DemoServices.model(.signedOut))
            let window = try SnapshotWindow.show(root, in: pose)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(4)
            center.show(message, undoLabel: "Undo", undo: {})
            let drawn = await SnapshotWindow.frames(until: { SnapshotFrames.frames["toast"] != nil }, limit: 120)
            #expect(drawn, "\(pose.name): no toast drawn")
            await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["toast"] }, quiet: 10, limit: 120)
            try save(window, "toast-\(pose.name)\(fillsClosedWidth ? "-welcome" : "")\(message.count > 40 ? "-long" : "")")
            return try #require(SnapshotFrames.frames["toast"], "\(pose.name): no toast frame")
        }

        private func fieldFrames(_ root: some View, named names: [String], saveAs: String? = nil) async throws -> [CGRect] {
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(root.environment(DemoServices.model(.signedOut)), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            let drawn = await SnapshotWindow.frames(until: { names.allSatisfy { SnapshotFrames.frames[$0] != nil } }, limit: 120)
            #expect(drawn, "never drew \(names.filter { SnapshotFrames.frames[$0] == nil })")
            await SnapshotWindow.frames(untilStill: { names.map { SnapshotFrames.frames[$0] } }, quiet: 10, limit: 120)
            if let saveAs { try save(window, saveAs) }
            return try names.map { try #require(SnapshotFrames.frames[$0], "no \($0)") }
        }

        private func save(_ window: UIWindow, _ name: String) throws {
            guard let folderPath = Self.snapshotDir else { return }
            let folder = URL(filePath: folderPath)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            SnapshotPNG.write(SnapshotWindow.draw(window), to: folder.appending(path: "\(name).png"))
        }
    }
}

/// A find field with a typed query, so its clear shows.
private struct FindHost: View {
    let style: ProfileLibraryFindField.Style
    @State private var query = "sky"
    @FocusState private var focus: Bool

    var body: some View {
        ProfileLibraryFindField(
            title: "",
            prompt: "Filter services",
            query: $query,
            findFocus: $focus,
            style: style,
            onSubmitQuery: { _ in }
        )
        .padding(Spacing.page)
    }
}
