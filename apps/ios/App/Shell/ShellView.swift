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
    @State private var settingsPlace: SettingsPlace
    @State private var search: SearchState
    @State private var homePath = NavigationPath()
    @State private var discoverPath = NavigationPath()
    /// Each tab's members' Libraries on its stack (`MemberLibraries`).
    @State private var homeMembers = MemberLibraries()
    @State private var discoverMembers = MemberLibraries()
    @State private var libraryMembers = MemberLibraries()
    @State private var tabInsets = ShellTabInsets()
    /// An opened pass's ground beside Settings' closed card, under the bar
    @State private var passBackdrop = PassBackdrop()
    /// Bumped after each tap on the Search circle. The tap moves the
    /// system's tab controller onto Search's empty tab while `tab` stays
    /// put, and only a `TabView` update after the tap has ended sends the
    /// controller back: in the setter's own turn it was undone. Nothing else
    /// in the body reads Search (`SearchOpenTests`), so since 2426ecec0 the
    /// window was black under Search and after it closed (owner, 12 Dec, on
    /// the Duo closed; `SearchCloseKeepsPageTests`).
    @State private var searchTabTaps = 0
    @State private var welcomePresentation: WelcomeRun?

    init(
        initialTab: AppTab = .home,
        initialLibrary: LibraryDestination? = nil,
        library: LibraryNavigation? = nil,
        search: SearchState? = nil,
        overlays: OverlayPresenter<ShellSheet>? = nil,
        settings: SettingsPlace? = nil
    ) {
        _tab = State(initialValue: initialTab)
        _library = State(initialValue: library ?? LibraryNavigation(selection: initialLibrary))
        _search = State(initialValue: search ?? SearchState())
        _overlays = State(initialValue: overlays ?? OverlayPresenter())
        _settingsPlace = State(initialValue: settings ?? SettingsPlace())
    }

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.shellBody)
        #endif
        let _ = searchTabTaps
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
                    .modifier(PassGroundUnderBar(backdrop: passBackdrop, overlays: overlays, onShow: tab == .home))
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
                        .modifier(PassGroundUnderBar(backdrop: passBackdrop, overlays: overlays, onShow: tab == .discover))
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
                    .modifier(PassGroundUnderBar(backdrop: passBackdrop, overlays: overlays, onShow: tab == .library))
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
                    // What `SearchTabInterceptor` knows it by.
                    .customizationID(SearchTabInterceptor.searchTabID)
                } else {
                    Tab(value: AppTab.search, role: .search) {
                        Color.clear
                    } label: {
                        Label(tab: .tabSearch, glyph: AppTab.search.glyph, bold: bold)
                    }
                    .customizationID(SearchTabInterceptor.searchTabID)
                }
            }
            .tabBarMinimizeBehavior(.onScrollDown)
            .ignoresSafeArea(.keyboard, edges: .bottom)
            .modifier(ShellScrollLock(overlays: overlays))
            // The object, set once: what reads `isOpen` from it (the
            // Spotlight's dots) runs again as Search opens, nothing else.
            .environment(search)
            // Your Library's menu closed, over the tab view, so the Duo's
            // vertical bar inset stays out of its stack (`LibraryClosedMenu`).
            // Where the tab bar floats at the foot (an upright iPhone other
            // than the Duo) the tab draws it, so it ends above the bar.
            .libraryClosedMenu(library, onShow: tab == .library && !tabBarAtFoot)
            .environment(\.libraryClosedMenuInShell, !tabBarAtFoot)
            .environment(\.openSearchWithQuery, { query in
                openSearch(with: query)
            })
            .environment(\.openSettings, OpenSettingsAction(open: { openSettings(at: $0) }, openConnectedApp: { openSettings(at: .connectedApps, connectedApp: $0) }))
            .environment(\.openWelcome, OpenWelcomeAction(owner: ObjectIdentifier(overlays)) { openWelcome(at: $0) })
            // Settings' view types resolved before its first open.
            .background {
                SettingsWarmup()
                SearchTabInterceptor(onSearchTap: toggleSearch)
            }
        }
        .fullScreenCover(item: $welcomePresentation) { run in
            WelcomeCover(run: run, onClose: closeWelcome)
        }
        .duoOverlays(overlays, toast: shellToast, trailingBarInset: tabInsets.trailing) { overlay in
            switch overlay {
            case .settings: settingsForms.sheet()
            case let .series(series): seriesForms.sheet(series)
            case let .signIn(signIn): signInForms.sheet(signIn)
            }
        } cardHeader: { overlay in
            switch overlay {
            case .settings: EmptyView()
            case let .series(series): seriesForms.cardHeader(series)
            case let .signIn(signIn): signInForms.cardHeader(signIn)
            }
        } cardBody: { overlay, maxContentHeight in
            switch overlay {
            case .settings: settingsForms.cardBody()
            case let .series(series): seriesForms.cardBody(series, maxContentHeight: maxContentHeight)
            case let .signIn(signIn): signInForms.cardBody(signIn, maxContentHeight: maxContentHeight)
            }
        } cardFill: { overlay, expanded in
            switch overlay {
            case .settings: settingsForms.cardFill()
            case let .series(series): seriesForms.cardFill(series, expanded: expanded)
            case .signIn: signInForms.cardFill()
            }
        } panels: { overlay in
            let series: SeriesOverlay? = if case let .series(series) = overlay { series } else { nil }
            ZStack {
                seriesForms.panels(series, leadingBarInset: tabInsets.leading, trailingBarInset: tabInsets.trailing)
                settingsForms.panel(isOpen: overlay == .settings)
                signInForms.panel(isOpen: overlay == .signIn(.signIn))
            }
        }
        .environment(passBackdrop)
        // Outside the host, so its own overlays (Settings' Sign in) hand off
        // to the card the same way every screen's do (`DuoOverlayHost`).
        .environment(\.signInActions, signInActions)
        // An overlay, not a layer of the ZStack: the card's foot rides the
        // keyboard, and as a layer its size fed the ZStack's, which moved the
        // tabs (the page beneath slid up to 19 pt as the keyboard rose closed;
        // `SearchNoJumpTests`). An overlay can't resize what it covers.
        // Always mounted: its dim and card come and go each with its own
        // transition, which a removed parent would not run.
        .overlay { searchOverlay }
        .sensoryFeedback(.selection, trigger: tab)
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
            // Signed in from the card or the other ways: they've done their job.
            if phase == .signedIn, case .signIn = overlays.activeTarget {
                overlays.close()
            }
            if phase != .signedIn {
                shellToast.dropNext()
                overlays.close()
                welcomePresentation = nil
                library.popToRoot()
                signInSceneIndex = SignInSceneDeck.next(count: model.scenes.signIn.scenes.count)
            }
        }
        // The sign-in that made the account: the full-screen Welcome once
        // (`AppModel.welcomeDue`). Closing it queues the quiet passkey offer.
        .onChange(of: model.welcomeDue, initial: true) { _, due in
            guard due, welcomePresentation == nil else { return }
            openWelcome(at: nil)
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
            Button { signInActions.ask() } label: { Text(.tryAgain) }
        }
        .alert(Text(.accountDeletedTitle), isPresented: showsNotice) {} message: {
            Text(.accountDeletedBody)
        }
    }

    private var searchOverlay: some View {
        SearchOverlay(
            search: search,
            leadingBarInset: tabInsets.leading,
            trailingBarInset: tabInsets.trailing,
            topSafeInset: tabInsets.top,
            bottomSafeInset: tabInsets.bottom,
            onOpenYou: {
                withAnimation(SearchState.motion(reduceMotion: reduceMotion)) {
                    openLibrary(.overview)
                }
            },
            onOpenMember: { username in
                withAnimation(SearchState.motion(reduceMotion: reduceMotion)) {
                    openMember(username)
                }
            },
            onOpenPerson: { route in
                withAnimation(SearchState.motion(reduceMotion: reduceMotion)) {
                    pushFromSearch(route)
                }
            }
        ) { id, title, poster, year, hasAired in
            openFromSearch(id: id, title: title, poster: poster, year: year, hasAired: hasAired)
        }
        .environment(\.toastCenter, shellToast)
    }

    private var settingsForms: SettingsForms {
        SettingsForms(
            navigation: Bindable(settingsPlace).navigation,
            place: settingsPlace,
            leadingBarInset: tabInsets.leading,
            trailingBarInset: tabInsets.trailing,
            toast: shellToast,
            onClose: { overlays.close() }
        )
    }

    private var signInForms: SignInForms {
        SignInForms(config: model.config.signIn, onClose: { overlays.close() })
    }

    /// Sign-in with no scene (a mark, the Watchlist, Settings' Sign in) and
    /// the other ways: each in the shell's one overlay, Search going first.
    private var signInActions: SignInActions {
        SignInActions(
            owner: ObjectIdentifier(overlays),
            ask: { openSignIn(.signIn) },
            openOtherWays: { openSignIn(.otherWays) }
        )
    }

    private func openSignIn(_ overlay: SignInOverlay) {
        guard model.phase == .signedOut else { return }
        ShellOverlays.openSignIn(overlay, search: search, overlays: overlays, reduceMotion: reduceMotion)
    }

    private var seriesForms: SeriesOverlayForms {
        SeriesOverlayForms(toast: shellToast, onOpenHistory: { _ in }, onClose: { overlays.close() })
    }

    /// Selecting `.search` toggles the Search overlay while keeping the active
    /// tab untouched (`searchTabTaps` sends the tab controller back to it);
    /// selecting any other tab drops Search.
    private var tabSelection: Binding<AppTab> {
        Binding {
            tab
        } set: { next in
            if next == .search {
                Task { searchTabTaps &+= 1 }
                toggleSearch()
            } else {
                selectTab(next)
            }
        }
    }

    /// Every tab selection closes Search and forgets its Back return, and
    /// closes Settings or a series' history (`ShellOverlays.tabTapped`),
    /// reselecting the current tab too: the system pops that tab's stack to
    /// root, which would otherwise read as Back and bring Search back over it.
    private func selectTab(_ next: AppTab) {
        ShellOverlays.tabTapped(search: search, overlays: overlays)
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
        path(for: tab).wrappedValue.append(route)
    }

    /// Settings from its list, or at `section` (Edit profile's Profile).
    private func openSettings(at section: SettingsSection?, connectedApp: String? = nil) {
        settingsPlace.opens()
        ShellOverlays.openSettings(at: section, connectedApp: connectedApp, navigation: &settingsPlace.navigation, search: search, overlays: overlays, reduceMotion: reduceMotion)
    }

    /// The Welcome cover, from its opening or at one of Finish setting up's steps.
    private func openWelcome(at part: SetupPart?) {
        search.close()
        overlays.close()
        welcomePresentation = WelcomeRun(at: part, model: model)
    }

    private func closeWelcome() {
        welcomePresentation = nil
        model.profileStore.notifyLibraryChanged()
        Task {
            async let home: Void = model.homeViewer.load(model: model, force: true)
            async let overview: Void = model.ownerProfile.loadOverview(model: model, force: true, joining: false)
            _ = await (home, overview)
        }
        Task {
            guard await model.takePasskeyOffer() else { return }
            shellToast.showNext(String(localized: .passkeyOffer), undoLabel: String(localized: .addPasskey)) {
                openSettings(at: .passkeys)
            }
        }
    }

    private func toggleSearch() {
        if !search.isOpen {
            overlays.close()
        }
        withAnimation(SearchState.motion(reduceMotion: reduceMotion)) {
            search.toggle()
        }
    }

    private func openSearch(with query: String) {
        overlays.close()
        search.query = query
        search.updateQuery(query, model: model)
        withAnimation(SearchState.motion(reduceMotion: reduceMotion)) {
            search.open(focus: true)
        }
    }

    private var tabBarAtFoot: Bool { pose.tabBarAtFoot(windowSafeTop: windowSafeTop) }

    private func updateTabInsets(_ insets: EdgeInsets) {
        let next = tabInsets.updated(with: insets, barAtFoot: tabBarAtFoot)
        if next != tabInsets {
            tabInsets = next
        }
    }

    private func openFromSearch(id: Int, title: String, poster: String, year: String, hasAired: Bool = true) {
        let route = SeriesRoute(id: id, source: "search", hasAired: hasAired, zoom: false)
        let path = path(for: tab)
        search.recordOpened(id: id, title: title, poster: poster, year: year, from: tab == .search ? .home : tab, priorDepth: path.wrappedValue.count)
        path.wrappedValue.append(route)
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
