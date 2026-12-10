import Core
import SwiftUI

/// A person's page (PERSON-10DEC, board P-refined), pushed on the stack it
/// opened from. It works signed out, as the website; signed in, the
/// viewer's part (`/me`: the watched line and each series' mark) comes with
/// it. Its first frame is the page drawn on a placeholder answer.
struct PersonScreen: View {
    let route: PersonRoute

    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility
    @State private var page: PersonPage?
    @State private var me: PersonMe?
    @State private var failed = false
    @State private var presentation = OverlayPresenter<PersonSheet>()

    var body: some View {
        let answer = page ?? model.cached(.person(route.id))
        let loading = answer == nil
        let shown = answer ?? .placeholder(id: route.id, name: route.name)
        Group {
            if loading && failed {
                FullScreenMessage {
                    Text(.personUnavailable)
                        .kitFont(.title1)
                        .foregroundStyle(.white)
                } action: {
                    Button { Task { await load() } } label: { Text(.tryAgain) }
                        .buttonStyle(.primaryCapsule)
                }
            } else {
                PersonPageView(
                    page: shown,
                    me: viewerPart,
                    loading: loading,
                    open: { presentation.open($0) },
                    retry: { Task { await load(fresh: true) } }
                )
                .placeholderPage(loading)
                .snapshotFramePrefix(loading ? "placeholder-" : "")
            }
        }
        .background(Color(.ground).ignoresSafeArea())
        .navigationTitle(Text(verbatim: answer?.name ?? route.name))
        .toolbarTitleDisplayMode(.inline)
        .toolbar(removing: .title)
        .toolbar {
            if let answer, !answer.path.isEmpty, let url = model.webURL(answer.path) {
                ToolbarItem(placement: .topBarTrailing) {
                    ShareLink(item: url, subject: Text(verbatim: answer.name)) {
                        Label(.share, glyph: .share22, bold: legibility == .bold)
                    }
                }
            }
        }
        // Scrolling inside an overlay never pops the page.
        .background {
            NavigationPopLock(locked: presentation.inPageTarget != nil)
                .frame(width: 0, height: 0)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
        .duoOverlays(presentation) { sheet in
            PersonOverlays(page: shown, onClose: close).sheet(sheet)
        } cardHeader: { sheet in
            PersonOverlays(page: shown, onClose: close).cardHeader(sheet)
        } cardBody: { sheet, maxContentHeight in
            PersonOverlays(page: shown, onClose: close).cardBody(sheet, maxContentHeight: maxContentHeight)
        } cardFill: { _, _ in
            CardLiquidGlassFill()
        } panels: { panel in
            PersonOverlays(page: shown, onClose: close).panels(panel)
        }
        // A family name opens their page on this stack.
        .opensPeople(closed: presentation.activeTarget == nil, close: close)
        // The viewer's part is one member's: it never outlives their
        // session, even if the next member's read fails.
        .onChange(of: model.phase) { _, _ in me = nil }
        .task(id: model.phase) { await load() }
    }

    /// The viewer's part, signed in only: nil until it's in, and nil when its
    /// read failed, so the page draws as for everyone rather than "watched
    /// nothing".
    private var viewerPart: PersonMe? {
        guard model.phase == .signedIn else { return nil }
        return me ?? model.cached(.personMe(route.id))
    }

    private func close() {
        presentation.close()
    }

    private func load(fresh: Bool = false) async {
        failed = false
        async let viewer: Void = loadViewerPart()
        let id = route.id
        failed = await model.loadPage(.person(id), showing: fresh ? nil : page) { page = $0 }
        await viewer
    }

    private func loadViewerPart() async {
        guard model.phase == .signedIn else { return }
        _ = await model.loadPage(.personMe(route.id), showing: me) { me = $0 }
    }
}

/// The one overlay a person page shows at a time (HIG Sheets): the whole
/// biography from Read more, and the awards from "All 12".
enum PersonSheet: Hashable, @MainActor DuoOverlay {
    case biography
    case awards

    var id: Self { self }

    var wideForm: DuoWideForm { .inspector }

    var cardStyle: ClosedCardStyle {
        switch self {
        case .biography: ClosedCardStyle(sizing: .fit)
        case .awards: ClosedCardStyle(sizing: .expandable)
        }
    }
}
