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
    /// Connected apps' place in Settings, for the same reason.
    @State private var connectedAppsPlace = ConnectedAppsPlace()
    /// A service's sign-in while it is open: its page outlives each of the
    /// forms that show it, and goes once the sign-in has ended.
    @State private var connectionSignIn: ConnectionSignInTarget?
    /// Settings made way for that sign-in, so it is back after it.
    @State private var connectionSignInFromSettings = false
    @State private var search: SearchState
    @State private var homePath = NavigationPath()
    @State private var discoverPath = NavigationPath()
    /// Each tab's members' Libraries on its stack (`MemberLibraries`).
    @State private var homeMembers = MemberLibraries()
    @State private var discoverMembers = MemberLibraries()
    @State private var libraryMembers = MemberLibraries()
    @State private var tabInsets = ShellTabInsets()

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
            .environment(\.openSettings, OpenSettingsAction { openSettings(at: $0, focusing: $1) })
            .environment(\.openConnectionSignIn, OpenConnectionSignInAction { openConnectionSignIn($0) })
            // Settings' view types resolved before its first open.
            .background { SettingsWarmup() }
            // A sign-in page swiped away (the system's dismissal) is a
            // back-out: its run, which is the sign-in's own and not a form's,
            // ends with it.
            .background {
                ConnectionSignInDismissal(overlays: overlays, target: connectionSignIn) { closeConnectionSignIn() }
            }
        }
        .duoOverlays(overlays, toast: shellToast, trailingBarInset: tabInsets.trailing) { overlay in
            switch overlay {
            case .settings: settingsForms.sheet()
            case let .connectionSignIn(target): connectionSignInForms.sheet(target)
            case let .series(series): seriesForms.sheet(series)
            }
        } cardHeader: { overlay in
            switch overlay {
            // Settings' modal draws its own header
            case .settings:
                EmptyView()
            case let .connectionSignIn(target):
                connectionSignInForms.cardHeader(target)
            case let .series(series):
                seriesForms.cardHeader(series)
            }
        } cardBody: { overlay, maxContentHeight in
            switch overlay {
            case .settings: settingsForms.cardBody()
            case let .connectionSignIn(target): connectionSignInForms.cardBody(target)
            case let .series(series): seriesForms.cardBody(series, maxContentHeight: maxContentHeight)
            }
        } cardFill: { overlay, expanded in
            switch overlay {
            case .settings, .connectionSignIn: settingsForms.cardFill()
            case let .series(series): seriesForms.cardFill(series, expanded: expanded)
            }
        } panels: { overlay in
            let series: SeriesOverlay? = if case let .series(series) = overlay { series } else { nil }
            let signIn: ConnectionSignInTarget? = if case let .connectionSignIn(target) = overlay { target } else { nil }
            ZStack {
                seriesForms.panels(series, leadingBarInset: tabInsets.leading, trailingBarInset: tabInsets.trailing)
                settingsForms.panel(isOpen: overlay == .settings)
                connectionSignInForms.panel(signIn)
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
                // The services' sessions this device kept belong to that member
                Task { await ConnectionWebPage.forgetAll() }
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
            leadingBarInset: tabInsets.leading,
            trailingBarInset: tabInsets.trailing,
            topSafeInset: tabInsets.top,
            bottomSafeInset: tabInsets.bottom,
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
            connectedApps: connectedAppsPlace,
            leadingBarInset: tabInsets.leading,
            trailingBarInset: tabInsets.trailing,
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
        switch tab {
        case .home, .search:
            homePath.append(route)
        case .discover:
            discoverPath.append(route)
        case .library:
            library.path.append(route)
        }
    }

    /// The sign-in's forms in each pose, as Settings' (`ConnectionSignInForms`).
    private var connectionSignInForms: ConnectionSignInForms {
        ConnectionSignInForms(
            model: model,
            leadingBarInset: tabInsets.leading,
            trailingBarInset: tabInsets.trailing,
            onClose: { closeConnectionSignIn() },
            onFinished: { target, outcome in connectionSignInEnded(outcome, from: target) }
        )
    }

    /// Settings from its list, or at `section` (Edit profile's Profile), a
    /// service's card open in Connected apps (`focusing`).
    private func openSettings(at section: SettingsSection?, focusing service: String? = nil) {
        ShellOverlays.openSettings(
            at: section,
            focusing: service,
            navigation: &settingsNavigation,
            connectedApps: connectedAppsPlace,
            search: search,
            overlays: overlays,
            reduceMotion: reduceMotion
        )
    }

    /// A service's sign-in opens over everything. What is up (Settings, or a
    /// series' overlay) makes way for it and hands over, as the Remote does
    /// for its history editor.
    private func openConnectionSignIn(_ target: ConnectionSignInTarget) {
        connectionSignInFromSettings = overlays.activeTarget == .settings
        connectionSignIn = target
        overlays.open(.connectionSignIn(target))
    }

    /// The page's own Close (the scrim, Escape, the card's ×): the member
    /// backed out.
    private func closeConnectionSignIn() {
        guard let target = connectionSignIn else {
            overlays.close()
            return
        }
        target.cancel(model: model)
        // A page on show says it ended itself (`finished`); none did when no
        // form had mounted it
        if connectionSignIn === target {
            connectionSignInEnded(.cancelled, from: target)
        }
    }

    /// A sign-in ended: the page closes and, when Settings made way for it,
    /// Settings is back at the service's card (`ShellOverlays.settingsReturn`).
    /// What happened is said once, in the web's words for each case.
    private func connectionSignInEnded(_ outcome: ConnectionSignIn.Outcome, from target: ConnectionSignInTarget) {
        let session = target.session
        let returns = ShellOverlays.settingsReturn(
            after: outcome,
            overSettings: connectionSignInFromSettings,
            signedIn: model.phase == .signedIn
        )
        connectionSignIn = nil
        connectionSignInFromSettings = false
        overlays.close()
        if returns {
            openSettings(at: .connectedApps, focusing: session.service)
        }
        switch outcome {
        case .linked:
            shellToast.show(String(localized: session.isSync ? .syncStarted(session.name) : .connectedToast(session.name)))
        case .cancelled:
            break
        case let .failed(error):
            connectionSignInFailed(error, name: session.name)
        }
    }

    /// A code never came: a sync that's going already is what was asked for,
    /// too soon says when it may go again, anything else is a failed request.
    private func connectionSignInFailed(_ error: LoadError, name: String) {
        switch error {
        case .api(.syncRunning):
            shellToast.show(String(localized: .syncAlreadyRunning))
        case let .api(.syncTooSoon(retryAt: at)):
            let clock = at.map { RelativeDate.clock($0) } ?? ""
            shellToast.show(String(localized: .syncTooSoon(name, clock)))
        default:
            if error.endedSession {
                shellToast.showSignIn()
            } else {
                shellToast.show(String(localized: .codeFailed), isError: true)
            }
        }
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
        let next = tabInsets.updated(with: insets, barAtFoot: tabBarAtFoot)
        if next != tabInsets {
            tabInsets = next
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

/// Says when the overlay stops being the sign-in page on show: swiped away,
/// that page has no form left to say it ended. A view of its own, the only
/// one to read the overlay: read in the shell's body, every open and close
/// ran the shell and the page under it again (`SettingsOpenTests`).
private struct ConnectionSignInDismissal: View {
    let overlays: OverlayPresenter<ShellSheet>
    /// The sign-in on show; nil while there is none
    let target: ConnectionSignInTarget?
    let dismissed: () -> Void

    var body: some View {
        Color.clear
            .accessibilityHidden(true)
            .onChange(of: overlays.activeTarget) { _, active in
                guard let target, active != .connectionSignIn(target) else { return }
                dismissed()
            }
    }
}

#if DEBUG
#Preview {
    ShellView()
        .environment(DemoServices.model(.signedOut))
}
#endif
