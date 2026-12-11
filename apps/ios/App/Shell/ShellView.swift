import Core
import SwiftUI

/// The app shell: Home · Discover · Library in one pill + detached Search circle
/// (always visible, signed out or signed in; `Library` shows Option A's rotating
/// Sign-In screen when signed out). Settings and session messages hang here
/// above the tabs so a tab switch never drops one.
struct ShellView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.kitWide) private var kitWide
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var tab: AppTab
    @State private var library: LibraryNavigation
    @State private var signInSceneIndex = SignInSceneDeck.next(count: AppScenes.bundledFallback.signIn.scenes.count)
    @State private var shellToast = ToastCenter()
    /// Settings, and a series' watch history asked for from Search.
    @State private var overlays: OverlayPresenter<ShellSheet>
    /// Where the viewer is in Settings, shared by its three forms so a fold
    /// keeps it; each opening starts at the list.
    @State private var settingsNavigation = SettingsNavigation()
    @State private var search: SearchState
    @State private var homePath = NavigationPath()
    @State private var discoverPath = NavigationPath()
    /// Each tab's members' Libraries on its stack (`MemberLibraries`).
    @State private var homeMembers = MemberLibraries()
    @State private var discoverMembers = MemberLibraries()
    @State private var libraryMembers = MemberLibraries()
    @State private var tabLeadingInset: CGFloat = 0
    @State private var tabTrailingInset: CGFloat = 0
    @State private var tabTopInset: CGFloat = 0
    @State private var tabBottomInset: CGFloat = 0

    init(
        initialTab: AppTab = .home,
        initialLibrary: LibraryDestination? = nil,
        library: LibraryNavigation? = nil,
        search: SearchState? = nil,
        overlays: OverlayPresenter<ShellSheet>? = nil
    ) {
        _tab = State(initialValue: initialTab)
        _library = State(initialValue: library ?? LibraryNavigation(selection: initialLibrary))
        _search = State(initialValue: search ?? SearchState())
        _overlays = State(initialValue: overlays ?? OverlayPresenter())
    }

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.shellBody)
        #endif
        ZStack {
            TabView(selection: tabSelection) {
                Tab(value: AppTab.home) {
                    HomeRoot(
                        path: $homePath,
                        onOpenLibrary: { openLibrary($0) },
                        onOpenHistory: { source in
                            library.showHistory(from: source)
                            search.close()
                            tab = .library
                        }
                    )
                    .memberLibraries(homeMembers, path: $homePath)
                    .environment(\.tabOnShow, tab == .home)
                    .ignoresSafeArea(.keyboard)
                    .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets in
                        guard tab == .home else { return }
                        updateTabInsets(insets)
                    }
                } label: {
                    Label(tab: .tabHome, glyph: AppTab.home.glyph, bold: bold)
                }
                Tab(value: AppTab.discover) {
                    DiscoverRoot(path: $discoverPath)
                        .memberLibraries(discoverMembers, path: $discoverPath)
                        .environment(\.tabOnShow, tab == .discover)
                        .ignoresSafeArea(.keyboard)
                        .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets in
                            guard tab == .discover else { return }
                            updateTabInsets(insets)
                        }
                } label: {
                    Label(tab: .tabDiscover, glyph: AppTab.discover.glyph, bold: bold)
                }
                Tab(value: AppTab.library) {
                    LibraryRoot(
                        navigation: library,
                        signInSceneIndex: signInSceneIndex,
                        onKeepBrowsing: {
                            selectTab(.home)
                        }
                    )
                    .memberLibraries(libraryMembers, path: $library.path)
                    // A tab's toolbar items exist only while it's on show
                    // (`tabToolbar`): Search keeps the tab under it on show.
                    .environment(\.tabOnShow, tab == .library)
                    .ignoresSafeArea(.keyboard)
                    .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets in
                        guard tab == .library else { return }
                        updateTabInsets(insets)
                    }
                } label: {
                    Label(tab: .tabLibrary, glyph: AppTab.library.glyph, bold: bold)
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
            .modifier(ShellScrollLock(overlays: overlays, searchOpen: search.isOpen))
            // Your Library's menu closed, over the tab view, so the Duo's
            // vertical bar inset stays out of its stack (`LibraryClosedMenu`).
            // Where the tab bar floats at the foot (an upright iPhone other
            // than the Duo) the tab draws it, so it ends above the bar.
            .libraryClosedMenu(library, onShow: tab == .library && !tabBarAtFoot)
            .environment(\.libraryClosedMenuInShell, !tabBarAtFoot)
            .environment(\.searchOverlayOpen, search.isOpen)
            .environment(\.openSearchWithQuery, { query in
                openSearch(with: query)
            })
            .environment(\.openSettings, OpenSettingsAction { openSettings(at: $0) })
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
        // An overlay, not a layer of the ZStack: the card's foot rides the
        // keyboard, and as a layer its size fed the ZStack's, which moved the
        // tabs (the page beneath slid up to 19 pt as the keyboard rose closed;
        // `SearchNoJumpTests`). An overlay can't resize what it covers.
        // Always mounted: its dim and card come and go each with its own
        // transition, which a removed parent would not run.
        .overlay { searchOverlay }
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
        .modifier(ShellSignInPrompt())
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
                library.popToRoot()
                signInSceneIndex = SignInSceneDeck.next(count: model.scenes.signIn.scenes.count)
            }
        }
        // The sign-in that made the account: the web's Welcome toast, once.
        .onChange(of: model.welcomePending) { _, pending in
            guard pending, model.takeWelcome() else { return }
            shellToast.show(
                "Welcome",
                isError: false,
                undoLabel: "Pick a username",
                undo: { openSettings(at: .profile) }
            )
        }
        .onChange(of: homePath.count) { _, depth in
            search.handleStackChange(tab: .home, depth: depth, model: model)
        }
        .onChange(of: discoverPath.count) { _, depth in
            search.handleStackChange(tab: .discover, depth: depth, model: model)
        }
        .onChange(of: library.path.count) { _, depth in
            search.handleStackChange(tab: .library, depth: depth, model: model)
        }
        // As the web's sign-in error page: Try again starts over.
        .alert(Text(model.signInError?.message ?? .signInUnavailable), isPresented: showsSignInError) {
            Button(role: .cancel) {} label: { Text(verbatim: "OK") }
            Button { Task { await SignInPrompt.run?() } } label: { Text(.tryAgain) }
        }
        .alert(Text(.accountDeletedTitle), isPresented: showsNotice) {} message: {
            Text(.accountDeletedBody)
        }
    }

    private var searchOverlay: some View {
        SearchOverlay(
            search: search,
            leadingBarInset: tabLeadingInset,
            trailingBarInset: tabTrailingInset,
            topSafeInset: tabTopInset,
            bottomSafeInset: tabBottomInset,
            onOpenYou: {
                withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
                    openLibrary(.overview)
                }
            },
            onOpenMember: { username in
                withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
                    openMember(username)
                }
            },
            onOpenPerson: { route in
                withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
                    pushFromSearch(route)
                }
            }
        ) { id, title, poster, year, hasAired in
            openFromSearch(id: id, title: title, poster: poster, year: year, hasAired: hasAired)
        }
        .environment(\.toastCenter, shellToast)
        .environment(\.openSeriesHistory, { seriesID in
            openHistoryFromSearch(seriesID: seriesID)
        })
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
        if next != tab && next == .library && model.phase != .signedIn {
            signInSceneIndex = SignInSceneDeck.next(count: model.scenes.signIn.scenes.count)
        }
        if next == tab { popToRoot(next) }
        tab = next
    }

    private func members(for tab: AppTab) -> MemberLibraries {
        switch tab {
        case .home, .search: homeMembers
        case .discover: discoverMembers
        case .library: libraryMembers
        }
    }

    private func path(for tab: AppTab) -> Binding<NavigationPath> {
        switch tab {
        case .home, .search: $homePath
        case .discover: $discoverPath
        case .library: $library.path
        }
    }

    /// A reselected tab: Home's and Discover's stacks go back to their root,
    /// as the system's do; your Library's page column loses what came with
    /// a member's Library, and keeps your own place below it.
    private func popToRoot(_ tab: AppTab) {
        let path = path(for: tab)
        if tab == .library {
            guard let depth = libraryMembers.firstDepth, path.wrappedValue.count > depth else { return }
            path.wrappedValue.removeLast(path.wrappedValue.count - depth)
        } else {
            path.wrappedValue = NavigationPath()
        }
    }

    /// A member from Search, pushed on the tab it covered; Back to it
    /// brings Search back with its query, as a series result's does.
    private func openMember(_ username: String) {
        let path = path(for: tab)
        search.leave(for: tab == .search ? .home : tab, priorDepth: path.wrappedValue.count)
        members(for: tab).open(username, signedIn: model.phase == .signedIn, on: path)
    }

    private func openLibrary(_ destination: LibraryDestination) {
        library.select(destination)
        search.close()
        tab = .library
    }

    /// A person from Search, pushed on the tab it covered.
    private func pushFromSearch(_ route: some Hashable) {
        search.close()
        switch tab {
        case .home, .search:
            homePath.append(route)
        case .discover:
            discoverPath.append(route)
        case .library:
            library.path.append(route)
        }
    }

    /// Settings from its list, or at `section` (Edit profile's Profile).
    private func openSettings(at section: SettingsSection?) {
        if search.isOpen {
            withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
                search.close()
            }
        }
        var navigation = SettingsNavigation()
        if let section { navigation.open(section) }
        settingsNavigation = navigation
        overlays.open(.settings)
    }

    private func toggleSearch() {
        if !search.isOpen {
            overlays.close()
        }
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            search.toggle()
        }
    }

    private func openSearch(with query: String) {
        overlays.close()
        search.query = query
        search.updateQuery(query, model: model)
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            search.open(focus: true)
        }
    }

    private var tabBarAtFoot: Bool { pose.tabBarAtFoot(windowSafeTop: windowSafeTop) }

    private func updateTabInsets(_ insets: EdgeInsets) {
        // The side insets are the Duo's vertical bar. Where the tab bar
        // floats at the foot there's no bar to clear, so a side inset kept
        // from another pose (an iPhone turned upright) mustn't narrow the
        // closed cards (owner, 11 Dec: Settings on a 16 Pro Max).
        let barAtFoot = tabBarAtFoot
        let leading = barAtFoot ? 0 : insets.leading
        let trailing = barAtFoot ? 0 : insets.trailing
        if !barAtFoot && leading == 0 && trailing == 0 && (tabLeadingInset > 0 || tabTrailingInset > 0) {
            return
        }
        if tabLeadingInset != leading {
            tabLeadingInset = leading
        }
        if tabTrailingInset != trailing {
            tabTrailingInset = trailing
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
        // Search is a layer of this window, so the history can come as
        // Search fades: nothing waits for a window to go.
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            search.close()
        }
        overlays.open(.series(.history(SeriesOverlayTarget(page: page, fallbackSeries: resolved))))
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
        case .library:
            let prior = library.path.count
            search.recordOpened(id: id, title: title, poster: poster, year: year, from: .library, priorDepth: prior)
            library.path.append(route)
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
