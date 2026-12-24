import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// A member's Follow is a toolbar item on their landing (owner, 10 Dec:
    /// Edit, Share, Follow, Sort and Filter as native toolbar buttons only),
    /// never a button in their identity block.
    @MainActor
    struct MemberFollowToolbarTests {
        private static let follow = ["Follow", "Following", "Follow, unavailable right now"]

        @Test func aMembersFollowIsOnTheToolbarAndNotInTheirIdentity() async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.wide] {
                let model = DemoServices.model(.signedIn)
                await model.refresh()
                let session = ProfileSession(username: "mara")
                let library = MemberLibrary(session: session, navigation: LibraryNavigation(selection: .overview))
                    .environment(model)
                let window = try SnapshotWindow.show(library, in: pose)
                defer { window.isHidden = true }

                // Loaded: the viewer's state, not the loading one.
                let followItem = { ToolbarItems.shown(in: window, spoken: true).first { Self.follow.contains($0.label) && $0.enabled } }
                #expect(await SnapshotWindow.frames(until: { followItem() != nil }, limit: 300), "\(pose.name): no Follow on the toolbar: \(ToolbarItems.shown(in: window, spoken: true).map(\.label))")
                // No profile is shared (owner, 10 Dec): only a year in Stats.
                #expect(!ToolbarItems.shown(in: window, spoken: true).contains { $0.label.hasPrefix("Share") }, "\(pose.name): a Share on their profile")
            }
        }

        @Test func theIdentityBlockHasNoFollow() async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: "mara")
            let header = ScrollView {
                ProfileSessionHeader(session: session)
                LibraryIdentityDetails(session: session)
            }
            .environment(model)
            .task { await session.loadOverview(model: model) }
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(header, in: SnapshotWindow.closed)
            defer { window.isHidden = true }

            // Loaded, the member's identity drawn (its ghost had none either).
            #expect(await SnapshotWindow.frames(until: { session.overview != nil && AccessibilityTree.element(labelled: "@mara", in: window) != nil }, limit: 300), "the identity never drew")
            await SnapshotWindow.frames(3)
            #expect(AccessibilityTree.first(in: window) { Self.follow.contains($0) } == nil, "a Follow in the identity block")
        }
    }
}
