import Core
import SwiftUI

/// A Discover landing (`/api/app/discover/<kind>/<slug>`): one screen for
/// every kind, drawn as the web's `LandingPage`: the landing's ground and
/// what it draws on it (a genre's glow, a network's wash, a country's dot
/// map), the hero, the server's sections by kind in its order, then the end
/// card. Closed and held tall the web's phone page,
/// open wide its page from 768 (the Duo's 951 is below the web's lg).
struct LandingScreen: View {
    let kind: LandingKind
    let slug: String

    @Environment(AppModel.self) private var model
    @State private var landing: Landing?
    @State private var failure: PageFailure?
    /// The viewer's states of the landing's marked series (signed in); nil
    /// until read, or when the read failed: the marks draw what the device
    /// knows.
    @State private var states: SeriesStates?
    /// A decade's card from its ranked list (LA7).
    @State private var presentation = OverlayPresenter<LandingSheet>()
    /// Its own, as the series page's: a decade's sheet lies over the shell's.
    @State private var toast = ToastCenter()

    var body: some View {
        let screen = Screen<Landing>.landing(kind, slug: slug)
        let answer = landing ?? model.cached(screen)
        let loading = answer == nil
        Group {
            if failure == .notFound {
                // The web's `notFound()` for an unknown slug or kind.
                PageFailureView(failure: .notFound) {}
            } else if loading && failure != nil {
                FullScreenMessage {
                    Text(.landingUnavailable)
                        .kitFont(.title1)
                        .foregroundStyle(.white)
                } action: {
                    TryAgainButton(.capsule(.md)) { await load() }
                }
            } else {
                LandingPage(landing: answer ?? .placeholder(kind), loading: loading) {
                    await load()
                }
                .placeholderPage(loading)
                .snapshotFramePrefix(loading ? "placeholder-" : "")
                .environment(presentation)
            }
        }
        .offlinePage(failure == .offline && loading, needing: .offlinePage) { await load() }
        .navigationTitle(Text(verbatim: answer?.hero.title ?? ""))
        .toolbarTitleDisplayMode(.inline)
        .toolbar(removing: .title)
        // Scrolling inside an overlay never pops the page.
        .background {
            NavigationPopLock(locked: presentation.inPageTarget != nil)
                .frame(width: 0, height: 0)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
        .duoOverlays(presentation, toast: toast) { sheet in
            switch sheet {
            case let .decade(item): DecadeSheet(item: item, onClose: close)
            }
        } cardHeader: { _ in
            // The card's title is the series' own line in its body.
            OverlayHeader(title: "", onClose: close)
        } cardBody: { sheet, _ in
            switch sheet {
            case let .decade(item): DecadeOverlayBody(item: item, onClose: close)
            }
        } cardFill: { _, _ in
            CardLiquidGlassFill()
        } panels: { _ in
            EmptyView()
        }
        // Outside the host, so the page's marks and its overlay's share them.
        .environment(\.seriesStates, states)
        .environment(\.toastCenter, toast)
        .task { await load() }
        .task(id: model.phase) { await loadStates() }
    }

    private func close() {
        presentation.close()
    }

    private func load() async {
        // The last failure stands until the answer, as Home's.
        failure = await model.loadPage(.landing(kind, slug: slug), showing: landing, failed: failure) { landing = $0 }
        if failure == .notFound { landing = nil }
        await loadStates()
    }

    /// One read for the whole landing: its Spotlight and a decade's cards.
    private func loadStates() async {
        guard model.phase == .signedIn else {
            states = nil
            return
        }
        let screen = Screen<Landing>.landing(kind, slug: slug)
        guard let ids = (landing ?? model.cached(screen))?.markedSeriesIds, !ids.isEmpty else { return }
        if let read = try? await model.load(.seriesStates(ids)) {
            states = read
        }
    }
}

/// The landing's scrolling page. The switches' pressed tabs live here, as
/// a row below a switch plans by them (the web's never-repeat).
struct LandingPage: View {
    let landing: Landing
    let loading: Bool
    let retry: () async -> Void

    @Environment(\.pose) private var pose
    @State private var pressed: [String: String] = [:]
    /// A language's pressed script, which its title wall draws.
    @State private var script: Landing.Scripts.Key?

    var body: some View {
        let wide = pose == .wide
        let firstTabs = landing.firstTabs
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                LandingHeroView(landing: landing, script: $script, retry: retry)
                    .recordsSnapshotFrame("lead-hero")
                    .padding(.horizontal, Spacing.page)
                    .padding(.top, heroTop(wide: wide))
                    .background(alignment: .top) {
                        if let glow = landing.glow, wide {
                            GlowLayer(glow: glow)
                        }
                    }
                    .ghostPulse(loading)
                    .recordsSnapshotFrame("landing-hero")
                ForEach(Array(landing.sections.enumerated()), id: \.element.id) { index, section in
                    LandingSectionView(
                        section: section,
                        kind: landing.kind,
                        slug: landing.slug,
                        pressed: pressed[section.id],
                        rowShows: rowShows(section, firstTabs: firstTabs),
                        script: script,
                        retry: retry
                    ) { key in
                        pressed[section.id] = key
                    }
                    .padding(.top, index == 0 ? firstGap(section, wide: wide) : pose.sectionGap)
                    .ghostPulse(loading)
                    // By place, so the ghost's and the answer's match.
                    .recordsSnapshotFrame("landing-\(index)-\(section.kind.rawValue)")
                }
                LandingEndCard(title: landing.end.title.text(wide: wide), line: landing.end.line)
                    .recordsSnapshotFrame("lead-end")
                    .padding(.horizontal, Spacing.page)
                    .padding(.top, landing.sections.isEmpty ? firstGap(nil, wide: wide) : pose.sectionGap)
                    .ghostPulse(loading)
                    .recordsSnapshotFrame("landing-end")
            }
            .padding(.bottom, Spacing.s48)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(alignment: .top) { decor(wide: wide) }
        }
        // Search's keyboard comes up over the page, never into it.
        .ignoresSafeArea(.keyboard)
        .scrollIndicators(.hidden)
        // The landing's own ground (the web's `LandingPage`), the app's
        // while it loads.
        .background(Color(ink: landing.ground).ignoresSafeArea())
    }

    /// The hero frame's top (the web's `pt-4`, then `md:pt-9` for a genre's
    /// title-led hero and `md:pt-13` beside a tile or a plain heading); a country's leaves room
    /// for its map above the words (274), and open wide its 520 tall hero
    /// sets the words at its foot itself.
    private func heroTop(wide: Bool) -> CGFloat {
        switch landing.kind {
        case .country: return wide ? 0 : 274
        case .genre: return wide ? 36 : 16
        default: return wide ? 52 : 16
        }
    }

    /// Hero to the first section: tight (genre, a length) 32 / 48, loose
    /// 48 / 64; a network's tile has 56 more open wide; a decade's
    /// landscape sits 48 / 40 under its meta.
    private func firstGap(_ section: Landing.Section?, wide: Bool) -> CGFloat {
        if section?.kind == .landscape { return wide ? 40 : 48 }
        switch landing.kind {
        case .genre, .duration: return wide ? 48 : 32
        case .network: return wide ? 120 : 48
        default: return wide ? 64 : 48
        }
    }

    /// A row under a switch, planned by the pressed tabs above it.
    private func rowShows(_ section: Landing.Section, firstTabs: [String: String]) -> [Landing.Show] {
        guard let plan = section.neverRepeat else { return section.shows }
        return plan.shows(pressed: pressed, firstTabs: firstTabs)
    }

    /// What the landing draws on its ground, behind everything and scrolling
    /// with it, measured from the content's top (under the bar, where the
    /// web's header ends: 64 closed, 80 open wide).
    @ViewBuilder private func decor(wide: Bool) -> some View {
        if let wash = landing.wash {
            WashLayer(wash: wash, wide: wide)
        } else if let map = landing.dotMap {
            DotMapLayer(map: map, wide: wide)
        }
    }
}

/// A genre's glow, open wide: from 80 above the hero to its foot, the
/// window's width.
private struct GlowLayer: View {
    let glow: Landing.Glow

    var body: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let height = proxy.size.height
            EllipseGlow(
                colour: Color(ink: glow.colour),
                strength: glow.strength,
                fade: glow.fade / 100,
                radii: CGSize(width: width * glow.width / 100, height: height * glow.height / 100),
                centre: CGPoint(x: width * glow.x / 100, y: height * glow.y / 100)
            )
        }
        .padding(.top, -80)
        .clipped()
        .allowsHitTesting(false)
    }
}

/// A network's wash (the web's `NetworkWash`): from the page's top under
/// the header, 1000 down, the window's width.
private struct WashLayer: View {
    let wash: Landing.Wash
    let wide: Bool

    var body: some View {
        let ellipse = wide ? wash.wide : wash.phone
        let header: CGFloat = wide ? 80 : 64
        GeometryReader { proxy in
            EllipseGlow(
                colour: Color(ink: wash.colour),
                strength: wash.strength,
                fade: wash.fade / 100,
                radii: CGSize(width: ellipse.width, height: ellipse.height),
                centre: CGPoint(x: proxy.size.width * ellipse.x / 100, y: 0)
            )
        }
        .frame(height: 1000)
        .clipped()
        .offset(y: -header)
        .allowsHitTesting(false)
    }
}

/// A country's map (the web's `CountryDotMap` placements): closed and held
/// tall the phone's window at the screen's left, 95 above the content's
/// top; open wide the wider one centred, from the content's top.
private struct DotMapLayer: View {
    let map: Landing.DotMap
    let wide: Bool

    var body: some View {
        let window = wide ? map.wide : map.phone
        CountryDotMap(window: window, wide: wide)
            // Centred open wide, its overflow cut at the window's sides only.
            .frame(maxWidth: .infinity, alignment: wide ? .top : .topLeading)
            .offset(y: wide ? 0 : -95)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .clipShape(TallRect(overhang: 400))
            .allowsHitTesting(false)
    }
}

/// Its frame's rectangle run `overhang` past its top and bottom: a clip at
/// the sides only, with no offscreen mask pass.
private nonisolated struct TallRect: Shape {
    let overhang: CGFloat

    func path(in rect: CGRect) -> Path {
        Path(rect.insetBy(dx: 0, dy: -overhang))
    }
}
