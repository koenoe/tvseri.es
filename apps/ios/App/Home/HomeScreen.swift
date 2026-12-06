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
    @State private var pose = Pose.closed
    @State private var foldX: CGFloat = 0

    var body: some View {
        content
            .background {
                // The whole window, bars included: the pose and the fold.
                Color.clear
                    .ignoresSafeArea()
                    .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { frame in
                        pose = Pose(frame.size)
                        // The window's middle: the fold open wide.
                        foldX = frame.width / 2
                    }
            }
            .environment(\.pose, pose)
            .environment(\.foldX, foldX)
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
                page(.placeholder)
                    .placeholderState()
                    .transition(.opacity)
            }
        }
        // A quick crossfade in place from the placeholder to the page.
        .animation(.easeOut(duration: 0.3), value: home == nil)
    }

    private func page(_ home: Home) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(home.sections.enumerated()), id: \.offset) { index, section in
                    if section.kind == .spotlight {
                        // Signed out no personal rows follow (Home · states):
                        // sign-in lives on You and the tracking keys.
                        SpotlightCarousel(items: section.items, position: $spotlight, insets: insets)
                    } else {
                        HomeSectionView(section: section) {
                            Task { await load() }
                        }
                        .padding(.horizontal, Spacing.page)
                        .padding(.top, gap(before: index, in: home))
                    }
                }
            }
            .padding(.bottom, Spacing.s48)
        }
        // The Spotlight's art runs to the top edge, under the status bar.
        .ignoresSafeArea(.container, edges: .top)
        .scrollIndicators(.hidden)
        .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets = $0 }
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

    /// 16 under the Spotlight (the boards'), the section gap otherwise.
    private func gap(before index: Int, in home: Home) -> CGFloat {
        let afterSpotlight = index > 0 && home.sections[index - 1].kind == .spotlight
        return afterSpotlight ? Spacing.s16 : pose.sectionGap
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
