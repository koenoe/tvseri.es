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
    @Environment(\.legibilityWeight) private var legibility
    @State private var tab: AppTab
    /// Where each tab is.
    @State private var places: ShellPlaces
    @State private var signInSceneIndex = SceneDeck.next(.signIn, count: AppScenes.bundledFallback.signIn.scenes.count, defaults: AppLaunch.defaults)
    @State private var shellToast = ToastCenter()
    @State private var overlays: OverlayPresenter<SignInOverlay>
    @State private var search: SearchState
    @State private var tabInsets = ShellTabInsets()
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
        library: LibraryNavigation? = nil,
        search: SearchState? = nil,
        overlays: OverlayPresenter<SignInOverlay>? = nil
    ) {
        _tab = State(initialValue: initialTab)
        _places = State(initialValue: ShellPlaces(navigation: library ?? LibraryNavigation()))
        _search = State(initialValue: search ?? SearchState())
        _overlays = State(initialValue: overlays ?? OverlayPresenter())
    }

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.shellBody)
        #endif
        let _ = searchTabTaps
        ZStack {
            TabView(selection: tabSelection) {
                // Three tabs in full, never a loop over the places: a tab's
                // state lives by its spot in this list.
                Tab(value: AppTab.home) {
                    root(of: places.home) { HomeRoot(path: $0) }
                } label: {
                    label(.home)
                }
                Tab(value: AppTab.discover) {
                    root(of: places.discover) { DiscoverRoot(path: $0) }
                } label: {
                    label(.discover)
                }
                Tab(value: AppTab.library) {
                    root(of: places.library) { _ in
                        LibraryRoot(
                            navigation: library,
                            signInSceneIndex: signInSceneIndex,
                            onKeepBrowsing: { selectTab(.home) }
                        )
                    }
                } label: {
                    label(.library)
                }
                Tab(value: AppTab.search, role: AppTab.searchRole) {
                    Color.clear
                } label: {
                    label(.search)
                }
                // What `SearchTabInterceptor` knows it by.
                .customizationID(SearchTabInterceptor.searchTabID)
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
            .environment(\.askShell, AskShell(owner: ObjectIdentifier(overlays)) { answer($0) })
            // Settings' view types resolved before its first open.
            .background {
                SettingsWarmup()
                SearchTabInterceptor(onSearchTap: toggleSearch)
            }
        }
        .fullScreenCover(item: $welcomePresentation) { run in
            WelcomeCover(run: run, onClose: { leaveWelcome(run) })
        }
        .duoOverlays(overlays, toast: shellToast, trailingBarInset: tabInsets.trailing) {
            signInForms.sheet($0)
        } cardHeader: {
            signInForms.cardHeader($0)
        } cardBody: {
            signInForms.cardBody($0, maxContentHeight: $1)
        } cardFill: { _, _ in
            signInForms.cardFill()
        } panels: { overlay in
            signInForms.panel(isOpen: overlay == .signIn)
        }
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
            search.session.syncAuthScope(signedIn: phase == .signedIn)
            search.close()
            // Signed in from it, it has done its job; signed out, it starts over.
            overlays.close()
            if phase != .signedIn {
                shellToast.dropNext()
                welcomePresentation = nil
                library.popToRoot()
                places.home.leaveSettings()
                places.discover.leaveSettings()
                signInSceneIndex = SceneDeck.next(.signIn, count: model.scenes.signIn.scenes.count, defaults: AppLaunch.defaults)
            }
        }
        // The sign-in that made the account: the full-screen Welcome once
        // (`AppModel.welcomeDue`). Closing it queues the quiet passkey offer.
        .onChange(of: model.welcomeDue, initial: true) { _, due in
            guard due, welcomePresentation == nil else { return }
            openWelcome(at: nil)
        }
        // A message's or a link's tap, the one that launched the app too.
        .onChange(of: model.tappedPlace, initial: true) { _, place in
            guard let place else { return }
            model.openedTappedPlace()
            open(place)
        }
        // From over the tabs: one that isn't on show changes too (signing out
        // takes Settings off all of them).
        .onChange(of: places.home.path.count) { stackChanged(places.home, depth: $1) }
        .onChange(of: places.discover.path.count) { stackChanged(places.discover, depth: $1) }
        .onChange(of: places.library.path.count) { stackChanged(places.library, depth: $1) }
        // As the web's sign-in error page: Try again starts over.
        .alert(Text(model.signInError?.message ?? .signInUnavailable), isPresented: showsSignInError) {
            Button(role: .cancel) {} label: { Text(verbatim: "OK") }
            Button { signInActions.ask() } label: { Text(.tryAgain) }
        }
        .alert(Text(.accountDeletedTitle), isPresented: showsNotice) {} message: {
            Text(.accountDeletedBody)
        }
    }

    private var library: LibraryNavigation { places.navigation }

    /// A tab's root with what every tab's needs from the shell.
    private func root(of place: ShellTab, @ViewBuilder content: (Binding<NavigationPath>) -> some View) -> some View {
        let path = Bindable(place).path
        return content(path)
            .memberLibraries(place.members, path: path)
            // For the pages that draw no toast of their own (Discover, an
            // index, a person): what a write there did shows over the tabs.
            .environment(\.toastCenter, shellToast)
            // A tab's toolbar items exist only while it's on show
            // (`tabToolbar`): Search keeps the tab under it on show.
            .environment(\.tabOnShow, tab == place.tab)
            .ignoresSafeArea(.keyboard)
            .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets in
                guard tab == place.tab else { return }
                updateTabInsets(insets)
            }
    }

    private func stackChanged(_ place: ShellTab, depth: Int) {
        place.depthChanged(to: depth)
        search.handleStackChange(tab: place.tab, depth: depth, model: model)
    }

    private func label(_ tab: AppTab) -> some View {
        Label(tab: tab.title, glyph: tab.glyph, bold: legibility == .bold)
    }

    private var searchOverlay: some View {
        SearchOverlay(search: search, insets: tabInsets, onOpen: openFromSearch)
            .environment(\.toastCenter, shellToast)
            // It sits over what the shell gives its screens.
            .environment(\.signInActions, signInActions)
    }

    private var signInForms: SignInForms {
        SignInForms(config: model.config.signIn, onClose: { overlays.close() })
    }

    /// Sign-in with no scene (a mark, the Watchlist, Settings' Sign in) and
    /// the other ways, Search going first.
    private var signInActions: SignInActions {
        SignInActions(
            owner: ObjectIdentifier(overlays),
            ask: { openSignIn(.signIn) },
            openOtherWays: { openSignIn(.otherWays) }
        )
    }

    private func openSignIn(_ overlay: SignInOverlay) {
        guard model.phase == .signedOut else { return }
        closeSearch()
        overlays.open(overlay)
    }

    private func closeSearch() {
        guard search.isOpen else { return }
        withAnimation(searchMotion) { search.close() }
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

    /// Every tab selection closes Sign in and Search, and forgets Search's
    /// Back return, reselecting the current tab too: the system pops that
    /// tab's stack to root, which would otherwise read as Back and bring
    /// Search back over it.
    private func selectTab(_ next: AppTab) {
        search.close()
        overlays.close()
        if next != tab && next == .library && model.phase != .signedIn {
            signInSceneIndex = SceneDeck.next(.signIn, count: model.scenes.signIn.scenes.count, defaults: AppLaunch.defaults)
        }
        if next == tab { places[next].popToRoot() }
        tab = next
    }

    private func answer(_ request: AskShell.Request) {
        switch request {
        case let .settings(section): openSettings(at: section)
        case let .connectedApp(service): openSettings(at: .connectedApps, connectedApp: service)
        case let .welcome(part): openWelcome(at: part)
        case let .search(query): openSearch(with: query)
        case let .library(destination): openLibrary(destination)
        case let .history(source):
            library.showHistory(from: source)
            search.close()
            tab = .library
        }
    }

    /// Where a message's or a link's tap goes: over the tab on show, or in
    /// the Library. What lies over the tabs goes first, or it would open
    /// unseen.
    private func open(_ place: AppPlace) {
        if welcomePresentation != nil { closeWelcome() }
        WindowPresentations.close()
        overlays.close()
        search.close()
        switch place {
        case let .calendar(day):
            openLibrary(.calendar)
            model.ownerProfile.revealCalendarDay(day)
        case .circle:
            openLibrary(.circle)
        case let .connection(service):
            openSettings(at: .connectedApps, connectedApp: service)
        case let .member(username, page):
            let destination = LibraryDestination(page)
            if isMine(username) {
                openLibrary(destination)
                if case let .year(year) = page { model.ownerProfile.pickStatsYear(year, model: model) }
            } else {
                let session = places[tab].openMember(username, at: destination, signedIn: model.phase == .signedIn)
                if case let .year(year) = page { session?.pickStatsYear(year, model: model) }
            }
        case let .person(id):
            places[tab].path.append(PersonRoute(id: id))
        case let .series(id, season, episode):
            places[tab].path.append(SeriesRoute(id: id, source: "tap", season: season, episode: episode, zoom: false))
        }
    }

    private func isMine(_ username: String) -> Bool {
        model.me?.username.caseInsensitiveCompare(username) == .orderedSame
    }

    private func openLibrary(_ destination: LibraryDestination) {
        library.select(destination)
        search.close()
        tab = .library
    }

    /// Settings on the stack of the tab on show, from its list or at
    /// `section` (the passkey offer's Passkeys), or Connected apps with one
    /// of them open.
    private func openSettings(at section: SettingsSection?, connectedApp: String? = nil) {
        closeSearch()
        var navigation = SettingsNavigation()
        if let connectedApp {
            navigation.openConnectedApp(connectedApp)
        } else if let section {
            navigation.open(section)
        }
        places[tab].openSettings(navigation, toast: shellToast)
    }

    /// The Welcome cover, from its opening or at one of Finish setting up's steps.
    private func openWelcome(at part: SetupPart?) {
        search.close()
        // Over Sign in's sheet still sliding away, the cover's first load was
        // called off with it (owner, 27 Dec)
        overlays.close {
            guard model.phase == .signedIn else { return }
            welcomePresentation = WelcomeRun(at: part, model: model)
        }
    }

    /// The last step's button says Home, so it goes there from any tab. Set
    /// up later goes back to what the welcome opened over, but the Library's
    /// Sign in is gone by then: from there it's Home too (owner, 30 Dec: a
    /// new account ended on its empty profile).
    private func leaveWelcome(_ run: WelcomeRun) {
        let signedUpInLibrary = run.startPart == nil && tab == .library
        if run.session.flow.isLast || signedUpInLibrary {
            // Under the cover, so Home stands there as it slides away.
            var still = Transaction()
            still.disablesAnimations = true
            withTransaction(still) {
                places.home.popToRoot()
                tab = .home
            }
        }
        closeWelcome()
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
        withAnimation(searchMotion) {
            search.toggle()
        }
    }

    /// Asked for as Search moves: a screen's `askShell` is the shell as it was
    /// first drawn (it's equal to itself), its environment with it.
    private var searchMotion: Animation? {
        SearchState.motion(reduceMotion: UIAccessibility.isReduceMotionEnabled)
    }

    private func openSearch(with query: String) {
        overlays.close()
        search.session.query = query
        search.session.updateQuery(query, model: model)
        withAnimation(searchMotion) {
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

    /// A result, pushed on the tab Search covers. Back to it from a series or
    /// a member's Library brings Search back with its query.
    private func openFromSearch(_ target: SearchTarget) {
        let place = places[tab]
        let motion = searchMotion
        switch target {
        case let .series(id, title, poster, year, hasAired):
            search.recordOpened(id: id, title: title, poster: poster, year: year, from: place.tab, priorDepth: place.path.count)
            place.path.append(SeriesRoute(id: id, source: "search", hasAired: hasAired, zoom: false))
        case let .person(route):
            withAnimation(motion) {
                search.close()
                place.path.append(route)
            }
        case let .member(username):
            withAnimation(motion) {
                if isMine(username) {
                    openLibrary(.overview)
                } else {
                    search.leave(for: place.tab, priorDepth: place.path.count)
                    place.openMember(username, signedIn: model.phase == .signedIn)
                }
            }
        }
    }

    private var showsSignInError: Binding<Bool> {
        Binding { model.signInError != nil } set: { if !$0 { model.dismissSignInError() } }
    }

    /// Held until Sign in has closed: one overlay at a time.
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
