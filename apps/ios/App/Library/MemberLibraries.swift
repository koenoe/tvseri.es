import Core
import SwiftUI

/// The members' Libraries open over one tab, the latest on top: a member's
/// profile is the one Library (owner, 10 Dec), drawn over the tab's own
/// stack rather than pushed onto it. The system's split view works only at
/// the root of a window: pushed into a stack it lost its bar and Back,
/// drew blank closed, and open wide from your Library it sat squeezed
/// beside your menu (10 Dec, on the simulator in every pose). Each entry
/// keeps its own place and presentation host, so Back to a member finds
/// them where they were, and your Library's place is never touched.
@MainActor
@Observable
final class MemberLibraries {
    struct Entry: Identifiable {
        let id = UUID()
        let navigation: LibraryNavigation
        let presenter: ProfilePresenter

        var username: String { presenter.session.username }
    }

    private(set) var entries: [Entry] = []

    var isEmpty: Bool { entries.isEmpty }

    /// Opens a member's Library on top; the one already on top stays.
    func open(_ username: String, at destination: LibraryDestination? = nil) {
        let username = username.lowercased()
        guard !username.isEmpty, entries.last?.username != username else { return }
        let session = ProfileSession(username: username)
        entries.append(Entry(navigation: LibraryNavigation(selection: destination), presenter: ProfilePresenter(session: session)))
    }

    /// Back from the top member's Library.
    func close() {
        _ = entries.popLast()
    }

    /// The tab reselected, your Library asked for, or the session ended.
    func closeAll() {
        entries.removeAll()
    }
}

extension View {
    /// The tab's member Libraries over it, and how its rows open one
    /// (`MemberLibraries` in the environment).
    func memberLibraries(_ members: MemberLibraries) -> some View {
        modifier(MemberLibrariesHost(members: members))
    }
}

private struct MemberLibrariesHost: ViewModifier {
    let members: MemberLibraries

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The member's Library has slid all the way over the tab's own stack.
    @State private var settled = false

    private static let slide = 0.3

    func body(content: Content) -> some View {
        let covered = !members.isEmpty
        ZStack {
            // Kept, so its place, scroll and loads survive; out of reach
            // while covered. Once the slide is over it's also hidden: the
            // stack's pages are UIKit-hosted, where `accessibilityHidden`
            // doesn't reach, so VoiceOver still read your Library under a
            // member's (10 Dec, UI test), and a hidden stack draws nothing.
            content
                .opacity(covered && settled ? 0 : 1)
                .allowsHitTesting(!covered)
                .accessibilityHidden(covered)
                .environment(\.memberLibraryCovers, covered)

            if let top = members.entries.last {
                MemberLibrary(navigation: top.navigation, presenter: top.presenter) {
                    members.close()
                }
                .id(top.id)
                .background(Color(.ground))
                .transition(.move(edge: .trailing))
                .zIndex(1)
            }
        }
        .animation(reduceMotion ? nil : .snappy(duration: Self.slide), value: members.entries.last?.id)
        .environment(members)
        .task(id: covered) {
            guard covered else { settled = false; return }
            if !reduceMotion { try? await Task.sleep(for: .seconds(Self.slide)) }
            guard !Task.isCancelled else { return }
            settled = true
        }
    }
}

extension EnvironmentValues {
    /// True while a member's Library covers the tab's own stack.
    @Entry var memberLibraryCovers = false
}
