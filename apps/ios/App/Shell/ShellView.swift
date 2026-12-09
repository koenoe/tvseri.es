import Core
import SwiftUI
import UIKit

/// Freezes the Closed/Wide Duo horizontal vertical-bar safe area on tab content
/// while Search or its keyboard dismiss animation hides the system tab bar.
struct FrozenHorizontalBarSafeArea: ViewModifier {
    let active: Bool
    let leading: CGFloat
    let trailing: CGFloat

    func body(content: Content) -> some View {
        content
            .safeAreaInset(edge: .leading, spacing: 0) {
                Color.clear
                    .frame(width: active ? leading : 0)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
                    .transaction { $0.animation = nil }
            }
            .safeAreaInset(edge: .trailing, spacing: 0) {
                Color.clear
                    .frame(width: active ? trailing : 0)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
                    .transaction { $0.animation = nil }
            }
            .ignoresSafeArea(active ? .container : [], edges: .horizontal)
    }
}

/// The app shell: Home · Discover · You in one pill + detached Search circle
/// (always visible, signed out or signed in; `You` shows Option A's rotating
/// Sign-In screen when signed out). Settings and session messages hang here
/// above the tabs so a tab switch never drops one.
struct ShellView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.windowSize) private var windowSize
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var tab: AppTab
    @State private var youSection: YouSection
    @State private var signInSceneIndex = SignInSceneDeck.next(count: AppScenes.bundledFallback.signIn.scenes.count)
    @State private var shellToast = ToastCenter()
    /// Settings, and a series' watch history asked for from Search.
    @State private var overlays = OverlayPresenter<ShellSheet>()
    /// Where the viewer is in Settings, shared by its three forms so a fold
    /// keeps it; each opening starts at the list.
    @State private var settingsNavigation = SettingsNavigation()
    /// Watch history asked for from a Search result, waiting for Search's
    /// window to have gone.
    @State private var historyAfterSearch: SeriesOverlayTarget?
    @State private var search: SearchState
    @State private var homePath = NavigationPath()
    @State private var discoverPath = NavigationPath()
    @State private var youPath = NavigationPath()
    @State private var tabLeadingInset: CGFloat = 0
    @State private var tabTrailingInset: CGFloat = 0
    @State private var tabTopInset: CGFloat = 0
    @State private var tabBottomInset: CGFloat = 0
    @State private var searchBarFrozen = false
    @State private var searchKeyboardDismissing = false
    @State private var lockedBarPose: Pose?
    @State private var keyboardUnlockTask: Task<Void, Never>?

    init(
        initialTab: AppTab = .home,
        initialYouSection: YouSection = .overview,
        search: SearchState? = nil
    ) {
        _tab = State(initialValue: initialTab)
        _youSection = State(initialValue: initialYouSection)
        _search = State(initialValue: search ?? SearchState())
    }

    var body: some View {
        ZStack {
            TabView(selection: tabSelection) {
                Tab(value: AppTab.home) {
                    HomeRoot(
                        path: $homePath,
                        onOpenYou: { openYou($0) }
                    )
                    .ignoresSafeArea(.keyboard)
                    .modifier(
                        FrozenHorizontalBarSafeArea(
                            active: freezesHorizontalBarSafeArea,
                            leading: tabLeadingInset,
                            trailing: tabTrailingInset
                        )
                    )
                    .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets in
                        guard tab == .home else { return }
                        updateTabInsets(insets)
                    }
                } label: {
                    Label(tab: .tabHome, glyph: AppTab.home.glyph, bold: bold)
                }
                Tab(value: AppTab.discover) {
                    DiscoverRoot(path: $discoverPath)
                        .ignoresSafeArea(.keyboard)
                        .modifier(
                            FrozenHorizontalBarSafeArea(
                                active: freezesHorizontalBarSafeArea,
                                leading: tabLeadingInset,
                                trailing: tabTrailingInset
                            )
                        )
                        .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets in
                            guard tab == .discover else { return }
                            updateTabInsets(insets)
                        }
                } label: {
                    Label(tab: .tabDiscover, glyph: AppTab.discover.glyph, bold: bold)
                }
                Tab(value: AppTab.you) {
                    YouRoot(
                        section: $youSection,
                        path: $youPath,
                        signInSceneIndex: signInSceneIndex,
                        onKeepBrowsing: {
                            selectTab(.home)
                        },
                        onOpenSettings: {
                            if search.isOpen {
                                withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
                                    search.close()
                                }
                            }
                            settingsNavigation = SettingsNavigation()
                            overlays.open(.settings)
                        }
                    )
                    .ignoresSafeArea(.keyboard)
                    .modifier(
                        FrozenHorizontalBarSafeArea(
                            active: freezesHorizontalBarSafeArea,
                            leading: tabLeadingInset,
                            trailing: tabTrailingInset
                        )
                    )
                    .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets in
                        guard tab == .you else { return }
                        updateTabInsets(insets)
                    }
                } label: {
                    Label(tab: .tabYou, glyph: AppTab.you.glyph, bold: bold)
                }
                if #available(iOS 27.0, *) {
                    Tab(value: AppTab.search, role: .prominent) {
                        Color.clear
                    } label: {
                        Label(tab: .tabSearch, glyph: AppTab.search.glyph, bold: bold)
                    }
                } else {
                    Tab(value: AppTab.search, role: .search) {
                        Color.clear
                    } label: {
                        Label(tab: .tabSearch, glyph: AppTab.search.glyph, bold: bold)
                    }
                }
            }
            .tabBarMinimizeBehavior(.onScrollDown)
            .ignoresSafeArea(.keyboard, edges: .bottom)
            .scrollDisabled(search.isOpen || overlays.inPageTarget != nil)
            .environment(\.searchOverlayOpen, search.isOpen)
            .environment(\.searchKeyboardLocked, lockTabBarInsets)
            .environment(\.openSearchWithQuery, { query in
                openSearch(with: query)
            })
            .background {
                SearchWindowHost(
                    isPresented: search.isOpen,
                    reduceMotion: reduceMotion,
                    onDismissed: { openHistoryAfterSearch() }
                ) {
                    SearchOverlay(
                        search: search,
                        leadingBarInset: tabLeadingInset,
                        trailingBarInset: tabTrailingInset,
                        topSafeInset: tabTopInset,
                        bottomSafeInset: tabBottomInset,
                        onOpenYou: {
                            withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
                                openYou(.overview)
                            }
                        },
                        onOpenMember: { username in
                            withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
                                openMemberFromSearch(username: username)
                            }
                        }
                    ) { id, title, poster, year, hasAired in
                        openFromSearch(id: id, title: title, poster: poster, year: year, hasAired: hasAired)
                    }
                    .environment(model)
                    .environment(\.toastCenter, shellToast)
                    .environment(\.openSeriesHistory, { seriesID in
                        openHistoryFromSearch(seriesID: seriesID)
                    })
                    .environment(\.pose, pose)
                    .environment(\.kitWide, kitWide)
                    .environment(\.leadingPane, leadingPane)
                    .environment(\.windowSize, windowSize)
                    .tint(.white)
                }
                .allowsHitTesting(false)
                .accessibilityHidden(true)
            }
        }
        .duoOverlays(overlays, toast: shellToast, trailingBarInset: tabTrailingInset) { overlay in
            switch overlay {
            case .settings: settingsForms.sheet()
            case let .series(series): seriesForms.sheet(series)
            }
        } cardHeader: { overlay in
            if case let .series(series) = overlay {
                seriesForms.cardHeader(series)
            }
        } cardBody: { overlay, maxContentHeight in
            switch overlay {
            case .settings: settingsForms.cardBody()
            case let .series(series): seriesForms.cardBody(series, maxContentHeight: maxContentHeight)
            }
        } cardFill: { overlay, expanded in
            switch overlay {
            case .settings: settingsForms.cardFill()
            case let .series(series): seriesForms.cardFill(series, expanded: expanded)
            }
        } panels: { overlay in
            let series: SeriesOverlay? = if case let .series(series) = overlay { series } else { nil }
            ZStack {
                seriesForms.panels(series, leadingBarInset: tabLeadingInset, trailingBarInset: tabTrailingInset)
                settingsForms.panel(isOpen: overlay == .settings)
            }
        }
        .sensoryFeedback(.selection, trigger: tab)
        .sensoryFeedback(.impact(flexibility: .soft, intensity: 0.55), trigger: search.isOpen) { _, isOpen in isOpen }
        // Hardware keyboard ⌘K / ⌘F toggles Search (`Search-redesign.dc.html`);
        // titled, so the ⌘ shortcuts overlay names them.
        .background {
            Group {
                Button { toggleSearch() } label: { Text(.tabSearch) }
                    .keyboardShortcut("k", modifiers: .command)
                Button { toggleSearch() } label: { Text(.tabSearch) }
                    .keyboardShortcut("f", modifiers: .command)
            }
            .opacity(0)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
        .task {
            async let scenes: Void = model.refreshScenes()
            async let config: Void = model.refreshConfig()
            _ = await (scenes, config)
        }
        // Settings and Search history belong to the signed-in member: close with the session.
        .onChange(of: model.phase) { _, phase in
            search.syncAuthScope(signedIn: phase == .signedIn)
            search.close()
            if phase != .signedIn {
                overlays.close()
                youPath = NavigationPath()
                signInSceneIndex = SignInSceneDeck.next(count: model.scenes.signIn.scenes.count)
            }
        }
        .onChange(of: pose) { _, _ in
            keyboardUnlockTask?.cancel()
            keyboardUnlockTask = nil
            searchBarFrozen = false
            searchKeyboardDismissing = false
            lockedBarPose = nil
        }
        .onChange(of: search.isOpen) { _, open in
            if open {
                historyAfterSearch = nil
                if !searchBarFrozen || lockedBarPose == nil {
                    engageSearchKeyboardLock()
                }
            } else if searchKeyboardDismissing {
                keyboardUnlockTask?.cancel()
                keyboardUnlockTask = Task {
                    try? await Task.sleep(for: .milliseconds(450))
                    guard !Task.isCancelled else { return }
                    releaseSearchKeyboardLock()
                }
            } else {
                releaseSearchKeyboardLock()
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in
            if search.isOpen {
                searchKeyboardDismissing = true
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardDidHideNotification)) { _ in
            keyboardUnlockTask?.cancel()
            keyboardUnlockTask = nil
            releaseSearchKeyboardLock()
        }
        .onDisappear {
            keyboardUnlockTask?.cancel()
            keyboardUnlockTask = nil
        }
        .onChange(of: homePath.count) { _, depth in
            search.handleStackChange(tab: .home, depth: depth, model: model)
        }
        .onChange(of: discoverPath.count) { _, depth in
            search.handleStackChange(tab: .discover, depth: depth, model: model)
        }
        .onChange(of: youPath.count) { _, depth in
            search.handleStackChange(tab: .you, depth: depth, model: model)
        }
        .alert(Text(model.signInError?.message ?? .signInUnavailable), isPresented: showsSignInError) {}
        .alert(Text(.accountDeletedTitle), isPresented: showsNotice) {} message: {
            Text(.accountDeletedBody)
        }
    }

    private var settingsForms: SettingsForms {
        SettingsForms(
            navigation: $settingsNavigation,
            leadingBarInset: tabLeadingInset,
            trailingBarInset: tabTrailingInset,
            toast: shellToast,
            onClose: { overlays.close() }
        )
    }

    private var seriesForms: SeriesOverlayForms {
        SeriesOverlayForms(toast: shellToast, onOpenHistory: { _ in }, onClose: { overlays.close() })
    }

    /// Selecting `.search` toggles the Search overlay while keeping the active
    /// tab untouched; selecting any other tab drops Search.
    private var tabSelection: Binding<AppTab> {
        Binding {
            tab
        } set: { next in
            if next == .search {
                toggleSearch()
            } else {
                selectTab(next)
            }
        }
    }

    /// Every tab selection closes Search and forgets its Back return,
    /// reselecting the current tab too: the system pops that tab's stack to
    /// root, which would otherwise read as Back and bring Search back over it.
    private func selectTab(_ next: AppTab) {
        search.close()
        if next != tab && next == .you && model.phase != .signedIn {
            signInSceneIndex = SignInSceneDeck.next(count: model.scenes.signIn.scenes.count)
        }
        tab = next
    }

    private func openYou(_ section: YouSection) {
        youSection = section
        search.close()
        tab = .you
    }

    private func openMemberFromSearch(username: String) {
        search.close()
        let route = MemberRoute(username: username)
        switch tab {
        case .home, .search:
            homePath.append(route)
        case .discover:
            discoverPath.append(route)
        case .you:
            youPath.append(route)
        }
    }

    private var lockTabBarInsets: Bool {
        searchBarFrozen || search.isOpen || searchKeyboardDismissing
    }

    private var freezesHorizontalBarSafeArea: Bool {
        lockTabBarInsets
            && lockedBarPose == pose
            && (pose == .closed || pose == .wide)
            && (tabLeadingInset > 0 || tabTrailingInset > 0)
    }

    private func engageSearchKeyboardLock() {
        keyboardUnlockTask?.cancel()
        keyboardUnlockTask = nil
        var transaction = Transaction()
        transaction.disablesAnimations = true
        withTransaction(transaction) {
            lockedBarPose = pose
            searchBarFrozen = true
        }
    }

    private func releaseSearchKeyboardLock() {
        var transaction = Transaction()
        transaction.disablesAnimations = true
        withTransaction(transaction) {
            searchKeyboardDismissing = false
            if !search.isOpen {
                searchBarFrozen = false
                lockedBarPose = nil
            }
        }
    }

    private func toggleSearch() {
        if !search.isOpen {
            engageSearchKeyboardLock()
        }
        if !search.isOpen {
            overlays.close()
        }
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            search.toggle()
        }
    }

    private func openSearch(with query: String) {
        engageSearchKeyboardLock()
        overlays.close()
        search.query = query
        search.updateQuery(query, model: model)
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            search.open(focus: true)
        }
    }

    private func updateTabInsets(_ insets: EdgeInsets) {
        guard !lockTabBarInsets else { return }
        if (pose == .closed || pose == .wide) && insets.leading == 0 && insets.trailing == 0 && (tabLeadingInset > 0 || tabTrailingInset > 0) {
            return
        }
        if tabLeadingInset != insets.leading {
            tabLeadingInset = insets.leading
        }
        if tabTrailingInset != insets.trailing {
            tabTrailingInset = insets.trailing
        }
        if insets.top > 0 && tabTopInset != insets.top {
            tabTopInset = insets.top
        }
        if (tabBottomInset == 0 || insets.bottom < 120) && tabBottomInset != insets.bottom {
            tabBottomInset = insets.bottom
        }
    }

    private func openHistoryFromSearch(seriesID: Int) {
        let region = Locale.appRegion
        let page = SeriesPage(id: seriesID, region: region, model: model)
        let resolved = model.stored(.series(seriesID, region: region)) ?? Series.untitled(id: seriesID)
        Task { await page.load() }
        // Search hands over once its window has gone (`SearchWindowHost`).
        historyAfterSearch = SeriesOverlayTarget(page: page, fallbackSeries: resolved)
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            search.close()
        }
    }

    private func openHistoryAfterSearch() {
        guard let target = historyAfterSearch else { return }
        historyAfterSearch = nil
        overlays.open(.series(.history(target)))
    }

    private func openFromSearch(id: Int, title: String, poster: String, year: String, hasAired: Bool = true) {
        let route = SeriesRoute(id: id, source: "search", hasAired: hasAired, zoom: false)
        switch tab {
        case .home, .search:
            let prior = homePath.count
            search.recordOpened(id: id, title: title, poster: poster, year: year, from: .home, priorDepth: prior)
            homePath.append(route)
        case .discover:
            let prior = discoverPath.count
            search.recordOpened(id: id, title: title, poster: poster, year: year, from: .discover, priorDepth: prior)
            discoverPath.append(route)
        case .you:
            let prior = youPath.count
            search.recordOpened(id: id, title: title, poster: poster, year: year, from: .you, priorDepth: prior)
            youPath.append(route)
        }
    }

    private var bold: Bool { legibility == .bold }

    private var showsSignInError: Binding<Bool> {
        Binding { model.signInError != nil } set: { if !$0 { model.dismissSignInError() } }
    }

    /// Held until Settings has closed: one overlay at a time.
    private var showsNotice: Binding<Bool> {
        Binding { model.notice != nil && overlays.activeTarget == nil } set: { if !$0 { model.dismissNotice() } }
    }
}

#if DEBUG
#Preview {
    ShellView()
        .environment(DemoServices.model(.signedOut))
}
#endif
