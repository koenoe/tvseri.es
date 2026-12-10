import Core
import SwiftUI

/// A Discover landing (`/api/app/discover/<kind>/<slug>`): one screen for
/// every kind, the server's sections drawn by their kind in its order (the
/// web's `LandingPage`). The hero, the sections, then the end card with
/// Back to Discover. Pushed full width in every pose, on the landing's own
/// ground.
struct LandingScreen: View {
    let kind: LandingKind
    let slug: String

    @Environment(AppModel.self) private var model
    @State private var landing: Landing?
    @State private var failed = false

    var body: some View {
        let screen = Screen<Landing>.landing(kind, slug: slug)
        let answer = landing ?? model.cached(screen)
        let loading = answer == nil
        Group {
            if loading && failed {
                FullScreenMessage {
                    Text(.landingUnavailable)
                        .kitFont(.title1)
                        .foregroundStyle(.white)
                } action: {
                    Button { Task { await load() } } label: { Text(.tryAgain) }
                        .buttonStyle(.primaryCapsule)
                }
            } else {
                LandingPage(landing: answer ?? .placeholder(kind), loading: loading) {
                    Task { await load() }
                }
                .placeholderPage(loading)
                .snapshotFramePrefix(loading ? "placeholder-" : "")
            }
        }
        .navigationTitle(Text(verbatim: answer?.hero.title ?? ""))
        .toolbarTitleDisplayMode(.inline)
        .toolbar(removing: .title)
        .task { await load() }
    }

    private func load() async {
        let screen = Screen<Landing>.landing(kind, slug: slug)
        failed = false
        if landing == nil {
            landing = await model.restore(screen)
        }
        do {
            let fresh = try await model.load(screen)
            if fresh != landing {
                landing = fresh
            }
        } catch {
            failed = landing == nil
        }
    }
}

/// The landing's scrolling page.
struct LandingPage: View {
    let landing: Landing
    let loading: Bool
    let retry: () -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: pose.sectionGap) {
                LandingHeroView(hero: landing.hero, kind: landing.kind)
                    .padding(.horizontal, Spacing.page)
                    .ghostPulse(loading)
                    .recordsSnapshotFrame("landing-hero")
                ForEach(Array(landing.sections.enumerated()), id: \.element.id) { index, section in
                    LandingSectionView(section: section, retry: retry)
                        .ghostPulse(loading)
                        // By place, so the ghost's and the answer's match.
                        .recordsSnapshotFrame("landing-\(index)-\(section.kind.rawValue)")
                }
                LandingEndCard(end: landing.end)
                    .padding(.horizontal, Spacing.page)
                    .ghostPulse(loading)
                    .recordsSnapshotFrame("landing-end")
            }
            .padding(.top, Spacing.s16)
            .padding(.bottom, Spacing.s48)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        // Search's keyboard comes up over the page, never into it.
        .ignoresSafeArea(.keyboard)
        .scrollIndicators(.hidden)
        // The landing's own ground (the web's `LandingPage`), the app's
        // while it loads.
        .background(Color(ink: landing.ground).ignoresSafeArea())
    }
}
