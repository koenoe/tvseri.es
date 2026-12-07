import Core
import SwiftUI

/// Home, as the web's: the Spotlight owning the top, then the sections in
/// the page's order. Signed out (and, for now, signed in) every section is
/// the shared one; the personal rows come with their own slice.
struct HomeScreen: View {
    @Environment(AppModel.self) private var model
    @State private var home: Home?
    @State private var failed = false
    /// The Spotlight's position in slides, fractional mid-swipe: the ground follows it.
    @State private var spotlight = 0.0
    @State private var insets = EdgeInsets()
    /// The screen's height, for the Spotlight's stage open wide: measured
    /// here, unless a host already knows it (a snapshot that lays the page
    /// out taller than the screen).
    @State private var screenHeight: CGFloat = 0
    @Environment(\.spotlightScreenHeight) private var hostScreenHeight
    @Environment(\.pose) private var pose

    var body: some View {
        content
            .task { await load() }
            #if DEBUG
            .modifier(OpenSeriesAtLaunch())
            #endif
    }

    @ViewBuilder private var content: some View {
        Group {
            if let home {
                page(home)
                    .transition(.opacity)
            } else if failed {
                FullScreenMessage {
                    Text(.homeUnavailable)
                        .kitFont(.title1)
                        .foregroundStyle(.white)
                } action: {
                    Button { Task { await load() } } label: { Text(.tryAgain) }
                        .buttonStyle(.primaryCapsule)
                }
            } else {
                // The real page on a placeholder answer: the first frame has
                // the loaded page's boxes, so nothing moves when it lands.
                page(.placeholder, placeholder: true)
                    .placeholderState()
                    .transition(.opacity)
            }
        }
        // A quick crossfade in place from the placeholder to the page.
        .animation(.easeOut(duration: 0.3), value: home == nil)
    }

    /// `placeholder` only names the snapshot frames (the loading page's
    /// are kept apart from the loaded one's).
    private func page(_ home: Home, placeholder: Bool = false) -> some View {
        let frame = placeholder ? "placeholder-" : ""
        return ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(home.drawnSections.enumerated()), id: \.offset) { index, section in
                    if section.kind == .spotlight {
                        // Signed out no personal rows follow (Home · states):
                        // sign-in lives on You and the tracking keys.
                        SpotlightCarousel(items: section.items, position: $spotlight, insets: insets)
                            .recordsSnapshotFrame(frame + section.kind.rawValue)
                    } else {
                        // Each section keeps its own horizontal margins: the
                        // header on the page margin, rows edge to edge.
                        HomeSectionView(section: section) {
                            Task { await load() }
                        }
                        .recordsSnapshotFrame(frame + section.kind.rawValue)
                        .padding(.top, gap(before: index, in: home))
                    }
                }
            }
            .padding(.bottom, pose.sectionGap)
        }
        // The Spotlight's art runs to the top edge, under the status bar.
        .ignoresSafeArea(.container, edges: .top)
        .scrollIndicators(.hidden)
        .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets = $0 }
        .onGeometryChange(for: CGFloat.self) { $0.size.height + $0.safeAreaInsets.top + $0.safeAreaInsets.bottom } action: { screenHeight = $0 }
        .environment(\.spotlightScreenHeight, hostScreenHeight > 0 ? hostScreenHeight : screenHeight)
        .background {
            // Driven by the scroll offset itself, so it moves with the
            // finger and settles with the deck's own spring.
            ground(home)
                .ignoresSafeArea()
        }
    }

    /// The page ground takes the showing slide's colour, as on the web,
    /// mixing into the next slide's as the deck moves between them.
    private func ground(_ home: Home) -> Color {
        let slides = home.sections.first { $0.kind == .spotlight }?.items ?? []
        guard !slides.isEmpty else { return Color(.ground) }
        let index = min(max(Int(spotlight.rounded(.down)), 0), slides.count - 1)
        let next = min(index + 1, slides.count - 1)
        let mix = spotlight - Double(index)
        return Color(ink: slides[index].color).mix(with: Color(ink: slides[next].color), by: min(max(mix, 0), 1))
    }

    /// Under the Spotlight the web's gap to the first header (28 on a
    /// phone, 40 open wide: `spotlightToSection`), the section gap otherwise.
    private func gap(before index: Int, in home: Home) -> CGFloat {
        let afterSpotlight = index > 0 && home.drawnSections[index - 1].kind == .spotlight
        return afterSpotlight ? pose.spotlightToSection : pose.sectionGap
    }

    private func load() async {
        failed = false
        home = home ?? model.stored(.home)
        do {
            home = try await model.load(.home)
        } catch {
            failed = home == nil
        }
    }
}

#if DEBUG
/// Debug's start (`LaunchOptions.openSeries`) pushes a series, for
/// screenshots and snapshots.
private struct OpenSeriesAtLaunch: ViewModifier {
    @Environment(\.launchOptions) private var launchOptions
    @State private var opened: Int?

    func body(content: Content) -> some View {
        content
            .navigationDestination(item: $opened) { id in
                SeriesScreen(id: id)
            }
            .task(id: launchOptions) {
                opened = launchOptions.openSeries
            }
    }
}
#endif
