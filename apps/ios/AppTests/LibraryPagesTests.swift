import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The Library's destination pages: Follow's Undo, and each page drawn in
    /// the three poses (open wide in a split view's detail, beside a sidebar
    /// standing in for the hub menu). With `SNAPSHOT_DIR` set, each pose is
    /// written as `library-<page>-<pose>.png`.
    @MainActor
    struct LibraryPagesTests {
        // MARK: - Follow with Undo

        @Test func followSaysSoAndItsUndoUnfollows() async throws {
            let model = DemoServices.model(.signedIn)
            let session = ProfileSession(username: "alex", region: "GB")
            let toast = ToastCenter()

            await session.pressFollow("kai", currentlyFollowing: false, model: model, toast: toast)
            #expect(model.profileStore.isFollowing("kai", fallback: false))
            let shown = try #require(toast.current)
            #expect(shown.message == "Following @kai")
            #expect(!shown.isError)

            let undo = try #require(shown.undo)
            await undo()
            #expect(!model.profileStore.isFollowing("kai", fallback: true))
        }

        @Test func unfollowSaysSoAndItsUndoFollowsAgain() async throws {
            let model = DemoServices.model(.signedIn)
            let session = ProfileSession(username: "alex", region: "GB")
            let toast = ToastCenter()

            await session.pressFollow("mara", currentlyFollowing: true, model: model, toast: toast)
            #expect(!model.profileStore.isFollowing("mara", fallback: true))
            let shown = try #require(toast.current)
            #expect(shown.message == "Unfollowed @mara")

            let undo = try #require(shown.undo)
            await undo()
            #expect(model.profileStore.isFollowing("mara", fallback: false))
        }

        /// A follow that didn't save says so in the web's words
        /// (`FollowButton`), naming the member and the verb pressed, Undo's
        /// too (its verb the opposite one).
        @Test func aFollowThatFailsSaysWhichAndToTryAgain() async throws {
            let model = DemoServices.model(.signedIn, failures: [
                "POST /api/app/u/kai/follow": 503,
                "DELETE /api/app/u/mara/follow": 503,
                "DELETE /api/app/u/lena/follow": 503,
            ])
            let session = ProfileSession(username: "alex", region: "GB")
            let toast = ToastCenter()

            await session.pressFollow("kai", currentlyFollowing: false, model: model, toast: toast)
            #expect(toast.current?.message == "Couldn’t follow kai. Try again.")
            #expect(toast.current?.isError == true)
            #expect(!model.profileStore.isFollowing("kai", fallback: false))

            await session.pressFollow("@mara", currentlyFollowing: true, model: model, toast: toast)
            #expect(toast.current?.message == "Couldn’t unfollow mara. Try again.")

            await session.pressFollow("lena", currentlyFollowing: false, model: model, toast: toast)
            let undo = try #require(toast.current?.undo)
            await undo()
            #expect(toast.current?.message == "Couldn’t unfollow lena. Try again.")
        }

        // MARK: - Circle rows draw the server's words

        @Test func aCircleRowShowsTheAnswersTagsAndSharedLineAsTheyCome() throws {
            let circle = try JSONDecoder().decode(ProfileCircle.self, from: Data(DemoProfileData.circleOwner.utf8))
            var mara = try #require(circle.ownerFollowing.first { $0.username == "mara" })
            let row = ProfileCirclePersonRow(ownerRow: mara, isFollowing: true, isBusy: false) {}
            #expect(row.tags == ["Follows you"])
            #expect(row.sharedLine == "24 shared series")

            // Nothing shared: no line, whatever the words.
            mara.sharedCount = 0
            #expect(ProfileCirclePersonRow(ownerRow: mara, isFollowing: true, isBusy: false) {}.sharedLine == nil)

            let visitor = try JSONDecoder().decode(ProfileCircle.self, from: Data(DemoProfileData.circleVisitor.utf8))
            let me = try #require(visitor.visitorFollowers?.items.first { $0.isMe })
            let meRow = ProfileCirclePersonRow(person: me, isFollowing: false, isBusy: false) {}
            #expect(meRow.tags == ["It’s you"])
            #expect(meRow.sharedLine == nil)
            #expect(visitor.copy.title == "mara’s circle")
        }

        /// A row's handle is never cut (owner, 11 Dec): in a column as
        /// narrow as a page beside two sidebars, the shared count goes first,
        /// and the handle is drawn at its whole width.
        @Test(arguments: ["dmbhaggis", "edwardsmith"])
        func aNarrowRowKeepsTheWholeHandleAndDropsTheSharedCount(_ username: String) async throws {
            let circle = try JSONDecoder().decode(ProfileCircle.self, from: Data(DemoProfileData.circleOwner.utf8))
            var row = try #require(circle.ownerFollowing.first { $0.username == "mara" })
            row.username = username
            row.sharedCount = 60
            row.sharedLine = "60 shared series"
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let view = ProfileCirclePersonRow(ownerRow: row, isFollowing: true, isBusy: false) {}
                .frame(width: 200)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(Color(.ground))
                .environment(DemoServices.model(.signedIn))
            let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.isShown("circle-row-handle", in: window.bounds) }, limit: 200), "no handle")
            await SnapshotWindow.frames(10)
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                try SnapshotWindow.draw(window).pngData()?.write(to: URL(filePath: folder).appending(path: "circle-row-narrow-\(username).png"))
            }
            let drawn = try #require(SnapshotFrames.frames["circle-row-handle"])
            let whole = UIHostingController(rootView: Text("@\(username)").kitFont(.title3, size: 16, lineHeight: 24).fixedSize())
                .sizeThatFits(in: CGSize(width: 1000, height: 100)).width
            #expect(drawn.width >= whole - 0.5, "@\(username) drawn \(drawn.width) wide, whole \(whole)")
            #expect((SnapshotFrames.mounted["circle-row-shared"] ?? 0) == 0, "the shared count still shows beside @\(username)")
        }

        // MARK: - Snapshots

        private enum Page: String, CaseIterable {
            /// `calendarMonths`: the Calendar with its months sheet open.
            case calendar, calendarMonths, history, circle, overview, year
        }

        @ViewBuilder
        private func view(_ page: Page, session: ProfileSession) -> some View {
            switch page {
            case .calendar, .calendarMonths: LibraryCalendarPage(session: session)
            case .history: LibraryHistoryPage(session: session)
            case .circle: LibraryCirclePage(session: session)
            case .overview: LibraryOverviewPage(session: session)
            case .year: LibraryYearPage(session: session)
            }
        }

        /// Open wide, the page is the split view's detail; closed and held
        /// tall, it's the page pushed on the Library's stack.
        @ViewBuilder
        private func root(_ page: Page, session: ProfileSession, pose: SnapshotWindow.Pose) -> some View {
            let detail = NavigationStack {
                view(page, session: session)
                    .seriesNavigation()
            }
            if pose.name == SnapshotWindow.wide.name {
                NavigationSplitView {
                    List {
                        Text("Library")
                    }
                    // No column width: open wide the system's 320, as the hub's.
                } detail: {
                    detail
                }
                .navigationSplitViewStyle(.balanced)
                // As the hub asks for it: side by side open wide.
                .environment(\.horizontalSizeClass, .regular)
            } else {
                detail
            }
        }

        @Test func everyPageDrawsInEveryPose() async throws {
            let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
                .map { URL(fileURLWithPath: $0, isDirectory: true) }
            if let folder {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            }

            for page in Page.allCases {
                for pose in SnapshotWindow.all {
                    let model = DemoServices.model(.signedIn)
                    let session = ProfileSession(username: "alex", region: "GB")
                    // The Library's one presenter sits above its split view.
                    let presenter = ProfilePresenter(session: session)
                    let library = root(page, session: session, pose: pose)
                        .profilePresenter(presenter)
                        .environment(LibraryNavigation(selection: .overview))
                        .environment(model)
                    let window = try SnapshotWindow.show(library, in: pose)
                    defer { window.isHidden = true }
                    try await Task.sleep(for: .milliseconds(500))
                    if page == .calendarMonths {
                        #expect(await SnapshotWindow.frames(until: { session.calendar != nil }, limit: 300))
                        presenter.open(.calendarMonths)
                        try await Task.sleep(for: .milliseconds(800))
                    }

                    let image = SnapshotWindow.draw(window)
                    let png = try #require(image.pngData())
                    #expect(image.size == pose.size)
                    if let folder {
                        try png.write(to: folder.appendingPathComponent("library-\(page.rawValue)-\(pose.name).png"))
                    }
                }
            }
        }
    }
}
