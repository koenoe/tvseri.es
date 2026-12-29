import Core
import SwiftUI

/// Discover: the hub's one answer (`/api/app/discover`), drawn as the web
/// draws `/discover`: one page of its sections, top to bottom, the phone's
/// layout closed and held tall and the web's from 768 open wide, where the
/// page runs across both displays (sections may cross the fold).
struct DiscoverScreen: View {
    @Environment(AppModel.self) private var model
    @State private var discover: Discover?
    @State private var failure: PageFailure?

    var body: some View {
        content
            .offlinePage(failure == .offline && answer == nil, needing: .tabDiscover) { await load() }
            .background(Color(.ground))
            .task { await load() }
            .onReturnFromBackground { await load() }
    }

    private var answer: Discover? { discover ?? model.cached(.discover()) }

    @ViewBuilder private var content: some View {
        let answer = answer
        let loading = answer == nil
        if loading && failure != nil {
            FullScreenMessage(.discoverUnavailable) { await load() }
        } else {
            // One tree: the real page on a placeholder answer until the hub
            // lands, then the same views on the answer; each block pulses itself.
            DiscoverPage(discover: answer ?? .placeholder, loading: loading) {
                await load()
            }
            .placeholderPage(loading)
            .snapshotFramePrefix(loading ? "placeholder-" : "")
        }
    }

    private func load() async {
        // The last failure stands until the answer, as Home's.
        failure = await model.loadPage(.discover(), showing: discover, failed: failure) { discover = $0 }
    }
}
