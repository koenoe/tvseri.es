import Core
import SwiftUI

/// Home, as the web's: the Spotlight owning the top, then the signed-out
/// Sign-in card or signed-in personal rows (Get started / Continue watching,
/// This week for you, Because you watched, More {genre}, If you liked X),
/// interwoven with the shared editorial sections in the web's order.
struct HomeScreen: View {
    var onOpenYou: (YouSection) -> Void = { _ in }

    @Environment(AppModel.self) private var model
    @State private var home: Home?
    @State private var failed = false
    /// Fractional Spotlight slide position: continuously mixes one unified
    /// ground colour across the whole screen and Spotlight slides in lockstep.
    @State private var spotlight = 0.0
    @State private var insets = EdgeInsets()
    /// The screen's height, for the Spotlight's stage open wide: measured
    /// here, unless a host already knows it (a snapshot that lays the page
    /// out taller than the screen).
    @State private var screenHeight: CGFloat = 0
    @State private var toast = ToastCenter()
    /// Continue Watching `⋯` opens the Remote in place across all 3 Duo poses.
    @State private var remoteTarget: HomeRemoteTarget?
    @State private var remoteSheetTarget: HomeRemoteTarget?
    @State private var remoteHistoryPanelTarget: HomeHistoryTarget?
    @State private var remoteHistorySheetTarget: HomeHistoryTarget?
    @State private var pendingHistoryPanelAfterSheetDismiss: HomeHistoryTarget?
    @State private var pendingRemoteAfterSheetDismiss: HomeRemoteTarget?
    @State private var poseHandoffTask: Task<Void, Never>?
    @Environment(\.spotlightScreenHeight) private var hostScreenHeight
    @Environment(\.homeStackCovered) private var stackCovered
    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private struct HomeRemoteTarget: Identifiable, Equatable {
        let id = UUID()
        let seriesID: Int
        let title: String
        let color: String
        let page: SeriesPage
        let anchorFrame: CGRect

        static func == (lhs: HomeRemoteTarget, rhs: HomeRemoteTarget) -> Bool {
            lhs.id == rhs.id
        }

        var resolvedSeries: Series {
            if let loaded = page.series { return loaded }
            var stub = Series.placeholder(ground: color)
            stub.id = seriesID
            stub.title = title
            return stub
        }
    }

    private struct HomeHistoryTarget: Identifiable, Equatable {
        let id = UUID()
        let page: SeriesPage
        let series: Series

        static func == (lhs: HomeHistoryTarget, rhs: HomeHistoryTarget) -> Bool {
            lhs.id == rhs.id
        }
    }

    var body: some View {
        content
            .environment(\.toastCenter, toast)
            .environment(\.openSeriesHistory, { seriesID in
                openHistoryByID(seriesID)
            })
            .sheet(item: $remoteSheetTarget, onDismiss: {
                if let pending = pendingRemoteAfterSheetDismiss {
                    pendingRemoteAfterSheetDismiss = nil
                    if pose != .tall, remoteTarget == nil {
                        withAnimation(.snappy(duration: 0.24)) { remoteTarget = pending }
                    }
                }
            }) { target in
                RemoteSheet(
                    series: target.resolvedSeries,
                    page: target.page,
                    toast: toast,
                    onOpenHistory: {
                        remoteSheetTarget = nil
                        openRemoteHistory(page: target.page, series: target.resolvedSeries)
                    }
                )
            }
            .sheet(item: $remoteHistorySheetTarget, onDismiss: {
                if let pending = pendingHistoryPanelAfterSheetDismiss {
                    pendingHistoryPanelAfterSheetDismiss = nil
                    if pose != .tall, remoteHistoryPanelTarget == nil {
                        withAnimation(.snappy(duration: 0.25)) { remoteHistoryPanelTarget = pending }
                    }
                }
            }) { target in
                WatchHistorySheet(
                    page: target.page,
                    series: target.series,
                    toast: toast,
                    asSheet: true
                ) {
                    remoteHistorySheetTarget = nil
                }
            }
            .overlay { closedRemoteOverlay }
            .overlay { wideRemoteOverlay }
            .overlay { closedHistoryOverlay }
            .overlay { wideHistoryOverlay }
            .overlay {
                if remoteSheetTarget == nil && remoteHistorySheetTarget == nil && remoteHistoryPanelTarget == nil {
                    ToastOverlay(center: toast)
                }
            }
            .onChange(of: pose) { _, next in
                poseHandoffTask?.cancel()
                poseHandoffTask = nil
                // Keep Watch History & Remote cleanly transitioned across Duo pose changes.
                if next == .tall {
                    pendingHistoryPanelAfterSheetDismiss = nil
                    pendingRemoteAfterSheetDismiss = nil
                    if let panel = remoteHistoryPanelTarget {
                        remoteHistoryPanelTarget = nil
                        poseHandoffTask = Task { @MainActor in
                            try? await Task.sleep(for: .milliseconds(380))
                            guard !Task.isCancelled, pose == .tall, remoteHistorySheetTarget == nil else { return }
                            remoteHistorySheetTarget = panel
                        }
                        return
                    }
                    if let active = remoteTarget {
                        remoteTarget = nil
                        poseHandoffTask = Task { @MainActor in
                            try? await Task.sleep(for: .milliseconds(380))
                            guard !Task.isCancelled, pose == .tall, remoteSheetTarget == nil else { return }
                            remoteSheetTarget = active
                        }
                    }
                } else {
                    if let sheet = remoteHistorySheetTarget {
                        pendingHistoryPanelAfterSheetDismiss = sheet
                        remoteHistorySheetTarget = nil
                    } else if let sheet = remoteSheetTarget {
                        pendingRemoteAfterSheetDismiss = sheet
                        remoteSheetTarget = nil
                    }
                }
            }
            .task { await load() }
            .onChange(of: model.phase) { _, _ in
                Task { await model.homeViewer.load(model: model) }
            }
            .onChange(of: stackCovered) { wasCovered, isCovered in
                if wasCovered && !isCovered && model.phase == .signedIn {
                    Task { await model.homeViewer.load(model: model) }
                }
            }
            #if DEBUG
            .modifier(OpenSeriesAtLaunch())
            #endif
    }

    @ViewBuilder private var closedRemoteOverlay: some View {
        ClosedBottomCard(
            item: pose == .closed ? remoteTarget : nil,
            sizing: { _ in .fit },
            lightSurface: { _ in true },
            overlayGrabber: { _ in false },
            onClose: {
                withAnimation(.snappy(duration: 0.24)) { remoteTarget = nil }
            }
        ) { target in
            HStack {
                Text(target.title)
                    .kitFont(.title3)
                    .foregroundStyle(Color.rkText)
                    .lineLimit(1)
                Spacer(minLength: Spacing.s8)
                CloseCircleButton(surface: .lightCard) {
                    withAnimation(.snappy(duration: 0.24)) { remoteTarget = nil }
                }
            }
            .padding(.horizontal, Spacing.s16)
            .padding(.top, Spacing.s4)
            .padding(.bottom, Spacing.s8)
        } content: { target, maxHeight in
            ScrollView {
                RemoteContent(
                    series: target.resolvedSeries,
                    page: target.page,
                    toast: toast,
                    onOpenHistory: {
                        remoteTarget = nil
                        openRemoteHistory(page: target.page, series: target.resolvedSeries)
                    },
                    onClose: {
                        withAnimation(.snappy(duration: 0.24)) { remoteTarget = nil }
                    }
                )
                .padding(.horizontal, Spacing.s16)
                .padding(.bottom, Spacing.s16)
            }
            .scrollBounceBehavior(.basedOnSize)
            .frame(maxHeight: maxHeight)
            .environment(\.remoteDensity, .sheet)
            .environment(\.colorScheme, .light)
            .tint(Color(.ink))
        } background: { _, _ in
            Color.white
        }
    }

    @ViewBuilder private var wideRemoteOverlay: some View {
        if pose == .wide, let target = remoteTarget {
            RemotePopoverOverlay(
                series: target.resolvedSeries,
                page: target.page,
                toast: toast,
                isPresented: true,
                anchorFrame: target.anchorFrame,
                onOpenHistory: {
                    remoteTarget = nil
                    openRemoteHistory(page: target.page, series: target.resolvedSeries)
                },
                onClose: {
                    withAnimation(.snappy(duration: 0.24)) { remoteTarget = nil }
                }
            )
        }
    }

    @ViewBuilder private var closedHistoryOverlay: some View {
        if pose == .closed {
            ClosedBottomCard(
                item: remoteHistoryPanelTarget,
                sizing: { _ in .large },
                overlayGrabber: { _ in true },
                onClose: {
                    withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                        remoteHistoryPanelTarget = nil
                    }
                }
            ) { _ in
                EmptyView()
            } content: { target, _ in
                WatchHistorySheet(
                    page: target.page,
                    series: target.series,
                    toast: toast,
                    asSheet: false,
                    onClose: {
                        withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                            remoteHistoryPanelTarget = nil
                        }
                    }
                )
            } background: { target, _ in
                Color(ink: target.series.art.backdropColor).mix(with: .white, by: 0.03, in: .device)
            }
        }
    }

    @ViewBuilder private var wideHistoryOverlay: some View {
        if pose == .wide {
            let shape = RoundedRectangle(cornerRadius: 34)
            ZStack {
                if let target = remoteHistoryPanelTarget {
                    let ground = Color(ink: target.series.art.backdropColor).mix(with: .white, by: 0.03, in: .device)
                    Color.black.opacity(0.36)
                        .ignoresSafeArea()
                        .contentShape(.rect)
                        .onTapGesture {
                            withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                                remoteHistoryPanelTarget = nil
                            }
                        }
                        .accessibilityHidden(true)
                        .transition(.opacity)
                        .zIndex(0)

                    WatchHistorySheet(
                        page: target.page,
                        series: target.series,
                        toast: toast,
                        asSheet: false,
                        onClose: {
                            withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                                remoteHistoryPanelTarget = nil
                            }
                        }
                    )
                    .background { ground }
                    .overlay {
                        shape.strokeBorder(.white.opacity(0.18), lineWidth: 0.5)
                            .allowsHitTesting(false)
                    }
                    .clipShape(shape)
                    .shadow(color: .black.opacity(0.42), radius: 28, y: 12)
                    .padding(Spacing.s8)
                    .accessibilityAddTraits(.isModal)
                    .accessibilityAction(.escape) { remoteHistoryPanelTarget = nil }
                    .transition(reduceMotion ? .opacity : .scale(scale: 0.96).combined(with: .opacity))
                    .zIndex(1)
                }
            }
            .ignoresSafeArea(.container, edges: .bottom)
            .allowsHitTesting(remoteHistoryPanelTarget != nil)
        }
    }

    @ViewBuilder private var content: some View {
        // Hydrate disk-cached Home synchronously on frame 0 so warm launches
        // never flash a 1-frame skeleton before `.task` runs.
        let activeHome = home ?? model.stored(.home)
        Group {
            if let activeHome {
                page(activeHome)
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
        .animation(.easeOut(duration: 0.3), value: activeHome == nil)
    }

    /// `placeholder` only names the snapshot frames (the loading page's
    /// are kept apart from the loaded one's).
    private func page(_ home: Home, placeholder: Bool = false) -> some View {
        let frame = placeholder ? "placeholder-" : ""
        let liveGround = ground(home)
        let viewer = model.homeViewer
        let signedIn = model.phase == .signedIn
        let realMe = signedIn ? viewer.resolvedHomeMe(model: model) : nil
        // While signed in and `/home/me` hasn't landed yet, reserve the exact
        // personal slot heights from the persisted pre-paint hint so Top Picks
        // and the feed below never shift when personal rows arrive.
        let personalLoading = signedIn && realMe == nil && !viewer.loadedOnce
        let me: HomeMe? = realMe ?? (personalLoading ? HomeMe.placeholder(for: viewer.slotHint) : nil)
        let sections = home.drawnSections
        let topPersonalPresent = hasTopPersonal(signedIn: signedIn, me: me)

        return ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(sections.enumerated()), id: \.offset) { index, section in
                    sectionRow(
                        section: section,
                        index: index,
                        home: home,
                        frame: frame,
                        liveGround: liveGround,
                        viewer: viewer,
                        signedIn: signedIn,
                        realMe: realMe,
                        me: me,
                        personalLoading: personalLoading,
                        placeholder: placeholder,
                        topPersonalPresent: topPersonalPresent
                    )
                }
                if signedIn,
                   !sections.contains(where: { $0.kind == .toy }),
                   let ifYouLiked = me?.ifYouLiked {
                    IfYouLikedCard(data: ifYouLiked)
                        .modifier(ConditionalPlaceholder(active: personalLoading && !placeholder))
                        .padding(.top, pose.sectionGap)
                        .zIndex(1)
                }
                if signedIn, let moreGenre = me?.moreGenre {
                    MoreGenreSection(data: moreGenre)
                        .modifier(ConditionalPlaceholder(active: personalLoading && !placeholder))
                        .padding(.top, pose.sectionGap)
                        .zIndex(1)
                }
            }
            .padding(.bottom, pose.sectionGap)
        }
        // The Spotlight's art runs to the top edge under the status bar and
        // under the Duo's right vertical bar; `TopEdgeClip` clips ONLY `y >= 0`
        // so scrolled-off cards never peek above the top during zoom scale-down
        // without cutting off the trailing bleed under the vertical bar.
        .ignoresSafeArea(.container, edges: .top)
        .clipShape(TopEdgeClip(topInset: insets.top > 0 ? insets.top : 120))
        .scrollIndicators(.hidden)
        .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets = $0 }
        .onGeometryChange(for: CGFloat.self) { $0.size.height + $0.safeAreaInsets.top + $0.safeAreaInsets.bottom } action: { screenHeight = $0 }
        .environment(\.spotlightScreenHeight, hostScreenHeight > 0 ? hostScreenHeight : screenHeight)
        .background(liveGround.ignoresSafeArea())
    }

    private func hasTopPersonal(signedIn: Bool, me: HomeMe?) -> Bool {
        if !signedIn { return true }
        return me?.getStarted != nil || me?.continueWatching != nil || !(me?.thisWeek.isEmpty ?? true)
    }

    @ViewBuilder
    private func sectionRow(
        section: Home.Section,
        index: Int,
        home: Home,
        frame: String,
        liveGround: Color,
        viewer: HomeViewer,
        signedIn: Bool,
        realMe: HomeMe?,
        me: HomeMe?,
        personalLoading: Bool,
        placeholder: Bool,
        topPersonalPresent: Bool
    ) -> some View {
        if section.kind == .spotlight {
            spotlightBlock(
                section: section,
                frame: frame,
                liveGround: liveGround,
                signedIn: signedIn,
                me: me,
                personalLoading: personalLoading,
                placeholder: placeholder
            )
        } else if section.kind == .toy, signedIn, let ifYouLiked = me?.ifYouLiked {
            IfYouLikedCard(data: ifYouLiked)
                .modifier(ConditionalPlaceholder(active: personalLoading && !placeholder))
                .padding(.top, gap(before: index, in: home, hasTopPersonal: topPersonalPresent))
                .zIndex(1)
        } else {
            let adapted = viewer.adapted(section, signedIn: signedIn, me: realMe)
            HomeSectionView(section: adapted) {
                Task { await load() }
            }
            .recordsSnapshotFrame(frame + section.kind.rawValue)
            .padding(.top, gap(before: index, in: home, hasTopPersonal: topPersonalPresent))
            .zIndex(1)
        }

        // Web `HOME_SLOTS` order: Because you watched sits right after Pick one
        // (falling back to Top picks or Spotlight if Pick one is absent), and
        // More {genre} sits at the very end after Toy/If you liked.
        let sections = home.drawnSections
        let becauseAnchor = sections.firstIndex { $0.kind == .pickOne }
            ?? sections.firstIndex { $0.kind == .topPicks }
            ?? 0
        if signedIn, index == becauseAnchor, let because = me?.becauseYouWatched {
            BecauseYouWatchedSection(data: because)
                .modifier(ConditionalPlaceholder(active: personalLoading && !placeholder))
                .padding(.top, pose.sectionGap)
                .zIndex(1)
        }
    }

    @ViewBuilder
    private func spotlightBlock(
        section: Home.Section,
        frame: String,
        liveGround: Color,
        signedIn: Bool,
        me: HomeMe?,
        personalLoading: Bool,
        placeholder: Bool
    ) -> some View {
        if section.failed || section.items.isEmpty {
            ZStack {
                Ghost(shape: RoundedRectangle(cornerRadius: 16), look: .failed)
                    .frame(height: pose == .closed ? 470 : 520)
                RetryLine(message: .homeSectionUnavailable(section.title)) {
                    Task { await load() }
                }
                .padding(.horizontal, Spacing.s16)
            }
            .padding(.horizontal, Spacing.page)
            .padding(.top, Spacing.s64 + Spacing.s24)
        } else {
            SpotlightCarousel(
                items: section.items,
                position: $spotlight,
                groundColor: liveGround,
                insets: insets
            )
            .recordsSnapshotFrame(frame + section.kind.rawValue)
        }

        // Slot directly below Spotlight:
        // Signed out -> Sign-in card (`Signed-out-home.dc.html`), rendered on frame 0 too
        // Signed in  -> Get started / Continue watching + This week for you (ghosted from hint while loading)
        if signedIn {
            let hasTopHeroCard = me?.getStarted != nil || me?.continueWatching != nil
            if model.homeViewer.personalFailed && me == nil && !personalLoading {
                ZStack {
                    Ghost(shape: RoundedRectangle(cornerRadius: 16), look: .failed)
                        .frame(height: 120)
                    RetryLine(message: .homeSectionUnavailable("Personal rows")) {
                        Task { await model.homeViewer.load(model: model) }
                    }
                    .padding(.horizontal, Spacing.s16)
                }
                .padding(.horizontal, Spacing.page)
                .padding(.top, pose.spotlightToSection)
                .zIndex(1)
            }
            if let me, hasTopHeroCard {
                ContinueWatchingSection(
                    getStarted: me.getStarted,
                    continueWatching: me.continueWatching,
                    onOpenYou: onOpenYou,
                    onOpenRemote: openContinueRemote
                )
                .modifier(ConditionalPlaceholder(active: personalLoading && !placeholder))
                .padding(.top, pose.spotlightToSection)
                .zIndex(1)
            }
            if let me, !me.thisWeek.isEmpty {
                ThisWeekSection(
                    items: me.thisWeek,
                    onOpenCalendar: { onOpenYou(.calendar) }
                )
                .modifier(ConditionalPlaceholder(active: personalLoading && !placeholder))
                .padding(.top, hasTopHeroCard ? pose.sectionGap : pose.spotlightToSection)
                .zIndex(1)
            }
        } else {
            SignedOutHomeCard()
                .padding(.top, pose.spotlightToSection)
                .zIndex(1)
        }
    }

    /// The page ground interpolates continuously between adjacent Spotlight
    /// slides as the deck scrolls, so the screen background and both slides'
    /// fades morph as one smooth colour with zero seam or post-pop flash.
    private func ground(_ home: Home) -> Color {
        let slides = home.sections.first { $0.kind == .spotlight }?.items ?? []
        guard !slides.isEmpty else { return Color(.ground) }
        let clamped = min(max(spotlight, 0), Double(slides.count - 1))
        let low = Int(clamped.rounded(.down))
        let high = min(low + 1, slides.count - 1)
        let fraction = clamped - Double(low)
        let from = Color(ink: slides[low].color)
        guard low != high, fraction > 0 else { return from }
        return from.mix(with: Color(ink: slides[high].color), by: fraction)
    }

    /// Under the Spotlight the web's gap to the first header (28 on a
    /// phone, 40 open wide: `spotlightToSection`), the section gap otherwise.
    private func gap(before index: Int, in home: Home, hasTopPersonal: Bool) -> CGFloat {
        let afterSpotlight = index > 0 && home.drawnSections[index - 1].kind == .spotlight
        return (afterSpotlight && !hasTopPersonal) ? pose.spotlightToSection : pose.sectionGap
    }

    private func openContinueRemote(_ item: HomeMe.ContinueItem, anchor: CGRect) {
        let region = Locale.current.region?.identifier ?? "US"
        let page = SeriesPage(id: item.seriesId, region: region, model: model)
        Task { await page.load() }
        let target = HomeRemoteTarget(
            seriesID: item.seriesId,
            title: item.title,
            color: item.backdropColor,
            page: page,
            anchorFrame: anchor
        )
        if pose == .tall {
            remoteTarget = nil
            remoteSheetTarget = target
        } else {
            remoteSheetTarget = nil
            withAnimation(.snappy(duration: 0.26)) {
                remoteTarget = target
            }
        }
    }

    private func openRemoteHistory(page: SeriesPage, series: Series) {
        let target = HomeHistoryTarget(page: page, series: series)
        pendingHistoryPanelAfterSheetDismiss = nil
        if pose == .tall {
            remoteHistoryPanelTarget = nil
            remoteHistorySheetTarget = target
        } else {
            remoteHistorySheetTarget = nil
            withAnimation(reduceMotion ? .none : .snappy(duration: 0.26)) {
                remoteHistoryPanelTarget = target
            }
        }
    }

    private func openHistoryByID(_ seriesID: Int) {
        let region = Locale.current.region?.identifier ?? "US"
        let page = SeriesPage(id: seriesID, region: region, model: model)
        let resolved: Series = model.stored(.series(seriesID, region: region)) ?? {
            var stub = Series.placeholder
            stub.id = seriesID
            return stub
        }()
        Task { await page.load() }
        openRemoteHistory(page: page, series: resolved)
    }

    private func load() async {
        failed = false
        home = home ?? model.stored(.home)
        async let viewerTask: Void = model.homeViewer.load(model: model)
        do {
            let fresh = try await model.load(.home)
            if fresh != home {
                home = fresh
            }
        } catch {
            failed = home == nil
        }
        await viewerTask
    }
}

/// Clips only above the physical top of the screen (`y >= -topInset`) so
/// Spotlight bleeds edge-to-edge behind the status bar while scrolled-off Home
/// views never leak above the screen during UIKit's zoom scale-down, and
/// trailing art/rows bleed freely under Duo's vertical bar.
private nonisolated struct TopEdgeClip: Shape {
    let topInset: CGFloat

    func path(in rect: CGRect) -> Path {
        Path(CGRect(x: -200, y: -topInset, width: rect.width + 400, height: rect.height + topInset + 200))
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
