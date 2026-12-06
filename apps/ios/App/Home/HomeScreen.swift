import Core
import SwiftUI

/// Home, as the web's: the Spotlight owning the top, then the sections in
/// the page's order. Signed out (and, for now, signed in) every section is
/// the shared one; the personal rows come with their own slice.
struct HomeScreen: View {
    @Environment(AppModel.self) private var model
    @State private var home: Home?
    @State private var failed = false
    @State private var slide = 0
    @State private var pose = Pose.closed
    @State private var foldX: CGFloat = 0
    @State private var firstScreen: CGFloat = 0

    var body: some View {
        content
            .background {
                // The whole window, bars included: the pose and the fold.
                Color.clear
                    .ignoresSafeArea()
                    .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { frame in
                        pose = Pose(width: frame.width)
                        foldX = frame.midX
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
        if let home {
            ScrollView {
                VStack(alignment: .leading, spacing: pose.sectionGap) {
                    ForEach(Array(home.sections.enumerated()), id: \.offset) { _, section in
                        if section.kind == .spotlight {
                            SpotlightCarousel(items: section.items, selection: $slide, firstScreen: firstScreen)
                        } else {
                            HomeSectionView(section: section) {
                                Task { await load() }
                            }
                            .padding(.horizontal, Spacing.page)
                        }
                    }
                }
                .padding(.bottom, Spacing.s48)
            }
            // The Spotlight's art runs to the top edge, under the status bar.
            .ignoresSafeArea(.container, edges: .top)
            .scrollIndicators(.hidden)
            .onScrollGeometryChange(for: CGFloat.self) { geometry in
                geometry.containerSize.height - geometry.contentInsets.bottom
            } action: { _, height in
                firstScreen = max(0, height)
            }
            .background {
                ground(home)
                    .ignoresSafeArea()
                    .animation(.easeInOut(duration: 0.4), value: slide)
            }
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
            HomeSkeleton()
        }
    }

    /// The page ground takes the showing slide's colour, as on the web.
    private func ground(_ home: Home) -> Color {
        let slides = home.sections.first { $0.kind == .spotlight }?.items ?? []
        guard slides.indices.contains(slide) else { return Color(.ground) }
        return Color(ink: slides[slide].color)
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
/// `-TVSOpenSeries <id>` pushes a series at launch, for device screenshots.
private struct OpenSeriesAtLaunch: ViewModifier {
    @State private var opened: Int?

    func body(content: Content) -> some View {
        content
            .navigationDestination(item: $opened) { id in
                SeriesScreen(id: id)
            }
            .task {
                let arguments = ProcessInfo.processInfo.arguments
                if let index = arguments.firstIndex(of: "-TVSOpenSeries"), arguments.indices.contains(index + 1) {
                    opened = Int(arguments[index + 1])
                }
            }
    }
}
#endif
