import Core
import SwiftUI
@testable import tvseries

/// A member's Library pushed on a stack of its own, at `navigation`'s page,
/// so a test can show it alone in a window.
struct MemberLibrary: View {
    let session: ProfileSession
    var navigation = LibraryNavigation()

    @State private var members = MemberLibraries()
    @State private var path = NavigationPath()

    var body: some View {
        NavigationStack(path: $path) {
            Color(.ground)
                .ignoresSafeArea()
                .memberNavigation()
        }
        .memberLibraries(members, path: $path)
        .onAppear {
            guard members.isEmpty else { return }
            members.push(
                navigation: navigation,
                presenter: ProfilePresenter(session: session),
                on: $path,
                animated: false
            )
        }
    }
}
