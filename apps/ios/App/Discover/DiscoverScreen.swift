import Core
import SwiftUI

/// Discover: the hub's one answer (`/api/app/discover`), drawn as the board
/// draws it (`D-refined`). Closed and held tall the web's phone page: the
/// name and its line, the lenses as pills, the chosen lens's grid, then the
/// sections under it. Open wide the name and the lenses move to the
/// Library's panel left of the fold and the same page scrolls on the right.
/// One page in every pose: the panel comes and goes beside it.
struct DiscoverScreen: View {
    @Binding var lens: LandingKind?

    @Environment(AppModel.self) private var model
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.pose) private var pose
    @Environment(\.scenePhase) private var scenePhase
    @State private var discover: Discover?
    @State private var failed = false
    @State private var wasBackgrounded = false

    var body: some View {
        content
            .background(Color(.ground))
            .task { await load() }
            .onChange(of: scenePhase) { _, phase in
                switch phase {
                case .background:
                    wasBackgrounded = true
                case .active where wasBackgrounded:
                    wasBackgrounded = false
                    Task { await load() }
                default:
                    break
                }
            }
    }

    @ViewBuilder private var content: some View {
        let answer = discover ?? model.cached(.discover)
        let loading = answer == nil
        if loading && failed {
            FullScreenMessage {
                Text(.discoverUnavailable)
                    .kitFont(.title1)
                    .foregroundStyle(.white)
            } action: {
                Button { Task { await load() } } label: { Text(.tryAgain) }
                    .buttonStyle(.primaryCapsule)
            }
        } else {
            // One tree: the real page on a placeholder answer until the hub
            // lands, then the same views on the answer; each block pulses itself.
            let shown = answer ?? .placeholder
            HStack(spacing: 0) {
                if leadingPane != nil {
                    DiscoverLensPanel(discover: shown, selected: shown.lens(chosen: lens)?.id) { lens = $0 }
                        .frame(width: LibrarySidebarSurface.wideColumn)
                }
                DiscoverPage(discover: shown, lens: $lens, inPanel: leadingPane != nil, loading: loading) {
                    Task { await load() }
                }
                .padding(.leading, pageInset)
                // Open wide the page is a column right of the fold, about the
                // closed display's width: it takes the closed pose's tiles
                // (as the Library's calendar panel does), not the whole
                // wide screen's.
                .environment(\.pose, leadingPane == nil ? pose : .closed)
                .environment(\.leadingPane, nil)
            }
            .placeholderPage(loading)
            .snapshotFramePrefix(loading ? "placeholder-" : "")
        }
    }

    /// Open wide, from the panel's column to the fold band's far edge: the
    /// page's own margin then starts after the band.
    private var pageInset: CGFloat {
        guard let leadingPane else { return 0 }
        return max(0, leadingPane + Spacing.foldGap - LibrarySidebarSurface.wideColumn)
    }

    private func load() async {
        failed = false
        if discover == nil {
            discover = await model.restore(.discover)
        }
        do {
            let fresh = try await model.load(.discover)
            if fresh != discover {
                discover = fresh
            }
        } catch {
            failed = discover == nil
        }
    }
}
