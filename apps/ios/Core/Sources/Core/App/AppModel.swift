import Foundation
import Observation

/// What the app shows, and the member's session actions: sign in, sign out,
/// delete the account. The views draw it; the rules live here, under test.
@MainActor
@Observable
public final class AppModel {
    /// Signed in or out, the app is the same shell, as the website: being
    /// signed out only changes what the viewer-specific parts show.
    public enum Phase: Sendable, Equatable {
        case signedOut
        case signedIn
        /// The server refused this build (426): only "Update tvseri.es" shows.
        case updateRequired
    }

    /// A one-off message after an action, until the member dismisses it.
    public enum Notice: Sendable, Equatable {
        case accountDeleted
    }

    public enum DeleteOutcome: Sendable, Equatable {
        case deleted
        /// The typed name isn't the member's username.
        case mismatch
        case failed
    }

    public private(set) var phase: Phase
    /// The signed-in member, painted from the last answer first.
    public internal(set) var me: Me? {
        didSet { adoptOwnerProfile() }
    }
    /// The signed-in member's own Library, theirs alone: a new session for
    /// every member, unnamed while signed out and until their `/me` lands,
    /// so nothing a previous member loaded ever shows (sign-out, then
    /// another account without a relaunch).
    public private(set) var ownerProfile = ProfileSession(username: "")
    /// Why the member is still unknown: their `/me` failed with none kept.
    public private(set) var memberFailure: PageFailure?
    public private(set) var notice: Notice?
    public internal(set) var isSigningIn = false
    /// The passkey challenge asked for before the tap (`prepareSignIn()`).
    @ObservationIgnored var preparedChallenge: (challenge: PasskeyChallenge, askedAt: Date)?
    /// The sign-in that made the account hasn't opened the welcome yet
    /// (`welcomeDue`, `welcomeOpened()`).
    public internal(set) var welcomePending = false
    /// Finish setting up closed on this device (spec §1.9), ahead of the
    /// next answers, which no longer carry it; Undo opens it again
    /// Set by the close itself, inside its animation; `stampSetupClosed`
    /// sends it
    public var setupClosed = false
    /// The last close or Undo on its way: the next waits for it
    @ObservationIgnored var setupStamp: Task<Bool, Never>?
    public internal(set) var signInError: SignInError?
    /// Whether iOS lets the app send messages here; nil until it has said
    public internal(set) var pushPermission: PushPermission?
    /// Where a message's or a link's tap goes, until the shell has gone there
    public internal(set) var tappedPlace: AppPlace?
    /// This phone as the server was last told of it
    @ObservationIgnored var phone: (known: PushPhone, at: Date)?
    /// The viewer's series: every screen draws them from here, and every
    /// mark goes through it (`SeriesStore.press`).
    public let seriesStore = SeriesStore()
    /// Signed-in viewer's Home overlay, optimistic Continue Watching &
    /// Watchlist sets, and persisted pre-paint slot hints.
    public let homeViewer: HomeViewer
    /// Reactive cross-screen Profile state (follow toggles, owner services,
    /// and mutation generation for cache revalidation).
    public let profileStore = ProfileStore()
    /// Shared Sign-In & error scenes (`GET /api/app/content/scenes`), hydrated
    /// synchronously from disk cache or bundled snapshot fallback.
    public internal(set) var scenes: AppScenes
    /// The server's config for the app (`GET /api/app/config`): the last
    /// answer kept on the device, else the bundled defaults.
    public internal(set) var config: AppConfig

    @ObservationIgnored let services: AppServices
    @ObservationIgnored let defaults: UserDefaults
    /// The member's `CircleRowHint`, read from the defaults once.
    @ObservationIgnored var circleHint: CircleRowHint?
    @ObservationIgnored var lanesHint: ProfileLanesHint?
    /// The welcome's prewarms that ran this session (`WelcomeSession.prewarm`).
    @ObservationIgnored var welcomePrewarms = WelcomePrewarms()
    /// The launch couldn't read the Keychain: shown signed out, with
    /// nothing deleted, until a read gives a verdict (`refresh()`).
    @ObservationIgnored private var sessionUnread: Bool

    /// The host the sign-in's https callback comes back to.
    public var callbackHost: String { services.callbackHost }

    public init(services: AppServices, defaults: UserDefaults = .standard) {
        self.services = services
        self.defaults = defaults
        self.homeViewer = HomeViewer(defaults: defaults)
        let stored = services.storedSession
        phase = stored == .stored ? .signedIn : .signedOut
        sessionUnread = stored == .unreadable
        me = nil
        scenes = services.screens.stored(.scenes) ?? .bundledFallback
        config = services.screens.stored(.config) ?? .bundled
        seriesStore.attach(self)
        seriesStore.onMe = { [weak self] id, me in
            guard let self, self.phase == .signedIn else { return }
            self.homeViewer.recordSeriesMe(me, for: id)
            self.updateCircleHint { $0.record(me, seriesID: id) }
        }
        seriesStore.onAnswer = { [weak self] id, answer in
            guard let self, self.phase == .signedIn else { return }
            self.homeViewer.noteAnswer(answer, series: id, model: self)
            // The profile's pages read again when they next show.
            self.profileStore.notifyLibraryChanged()
        }
        homeViewer.store = seriesStore
        if phase == .signedIn {
            paintLastMember()
        }
        // Follows every end of the session, wherever it started (another
        // screen's `invalid_grant` or `AccountGone`), for the model's life:
        // started here rather than in a view's task, whose cancellation
        // would finish the stream for good.
        Task { [weak self, ended = services.ended] in
            for await _ in ended {
                guard let self else { return }
                self.signedOut()
            }
        }
    }

    /// Loads the member again (on launch and on returning to the app), then
    /// sends any sign-out's revoke that hasn't landed yet.
    public func refresh() async {
        await refresh(joining: true)
    }

    /// Whether `/me` answered. `joining: false` as a session begins: a read
    /// still out from the one before it carries that member.
    @discardableResult
    private func refresh(joining: Bool) async -> Bool {
        Connection.watch()
        settleUnreadSession()
        // Signed out too: public reads carry the app token as well.
        services.prepareIntegrity()
        async let push: Void = readPushPermission()
        let answered = await loadMe(joining: joining)
        await push
        await services.sendRevocations()
        return answered
    }

    private func loadMe(joining: Bool) async -> Bool {
        guard phase == .signedIn else { return false }
        do {
            let fresh = try await services.screens.load(.me, joining: joining)
            guard phase == .signedIn else { return false }
            me = fresh
            memberFailure = nil
            return true
        } catch .api(let error) {
            let failure = LoadError.api(error)
            if me == nil, !failure.isCancellation { memberFailure = PageFailure(failure) }
            await handle(error)
        } catch {
            // An answer this build can't read: keep the last one.
        }
        return false
    }

    /// Signs in through the browser. `open` shows the URL and hands back the
    /// callback URL, or `nil` when the member cancelled. `provider` (a way's
    /// id from the config) opens that way in directly; none, the auth
    /// server's start page. True once the new session has begun (signed in
    /// already, it replaces the session: a fresh sign-in).
    @discardableResult
    public func signIn(via provider: String? = nil, through open: (URL) async throws -> URL?) async -> Bool {
        await newSession(via: provider, through: open) != nil
    }

    /// The browser's sign-in: nil when no session began, else whether its
    /// `/me` said whose it is.
    private func newSession(via provider: String?, through open: (URL) async throws -> URL?) async -> Bool? {
        guard startSigningIn() else { return nil }
        defer { isSigningIn = false }

        let request = SignInRequest(server: services.authServer, callbackHost: services.callbackHost, provider: provider)
        let startedAt = services.now()
        let callback: URL?
        do {
            callback = try await open(request.url)
        } catch {
            signInError = .unavailable
            return nil
        }
        guard let callback else { return nil }
        do {
            guard let code = try request.code(from: callback) else { return nil }
            return try await beginSession(startedAt: startedAt) { server throws(RefreshFailure) in
                try await server.exchange(code: code, verifier: request.verifier, redirectURI: request.redirectURI)
            }
        } catch {
            signInError = error
            return nil
        }
    }

    /// A fresh sign-in over the session, in the browser sheet, for a change
    /// that wants a recent one (403 `ReauthRequired`: adding a passkey). The
    /// same member again: the session it replaced has its refresh token
    /// revoked. Another account at that sheet: two members' data never mix
    /// on the device, so the session ends (signed out) and the member signs
    /// in as whoever they meant; the same when `/me` couldn't say who it is.
    /// A failure is this flow's to say, not the sign-in card's.
    public func signInAgain(through open: (URL) async throws -> URL?) async -> ReauthOutcome {
        let member = me?.id
        let replaced = await services.session.refreshToken()
        guard let memberRead = await newSession(via: nil, through: open) else {
            guard let error = signInError else { return .cancelled }
            signInError = nil
            return .failed(error)
        }
        await revoke(replaced)
        guard memberRead else {
            await signOut()
            return .failed(.unavailable)
        }
        guard me?.id == member else {
            await signOut()
            return .otherAccount
        }
        return .signedInAgain
    }

    /// Trades Apple's credential with the nonce its request carried, then
    /// starts the session; a refusal becomes the sign-in's error.
    func exchangeApple(_ credential: AppleCredential, nonce: AppleNonce, startedAt: Date) async {
        do {
            try await beginSession(startedAt: startedAt) { server throws(RefreshFailure) in
                try await server.exchangeApple(
                    identityToken: credential.identityToken,
                    authorizationCode: credential.authorizationCode,
                    nonce: nonce.raw,
                    name: credential.name
                )
            }
        } catch {
            signInError = error
        }
    }

    /// Signs out on this device at once, then revokes the refresh token on
    /// the auth server; one that doesn't land is sent again at the next
    /// launch (`AppServices.sendRevocations()`).
    public func signOut() async {
        let refreshToken = await services.session.refreshToken()
        let leavePhone = await leavePhone()
        await endSession()
        await leavePhone?()
        await revoke(refreshToken)
    }

    /// Deletes the member's account once `confirm` is their username, then
    /// ends the session as the web does after a deletion.
    public func deleteAccount(confirm: String) async -> DeleteOutcome {
        let typed = confirm.trimmingCharacters(in: .whitespacesAndNewlines)
        if let me, typed != me.username { return .mismatch }
        do {
            _ = try await services.client.delete("/api/app/me", json: ["confirm": typed])
        } catch .unexpectedStatus(400) {
            return .mismatch
        } catch {
            await handle(error)
            return .failed
        }
        let refreshToken = await services.session.refreshToken()
        await endSession()
        notice = .accountDeleted
        await revoke(refreshToken)
        return .deleted
    }

    public func dismissNotice() {
        notice = nil
    }

    public func dismissSignInError() {
        signInError = nil
    }

    /// The one end of a session (`AppServices.endSession()`); the shell
    /// stays, signed out.
    public func endSession() async {
        await services.endSession()
        signedOut()
    }

    // MARK: Private

    /// One sign-in at a time; a new one clears the last one's messages.
    func startSigningIn() -> Bool {
        guard !isSigningIn else { return false }
        isSigningIn = true
        signInError = nil
        notice = nil
        return true
    }

    /// The end of every sign-in: the first pair from the auth server, stored
    /// before it is used, then the member. Whether `/me` said who they are.
    @discardableResult
    func beginSession(
        startedAt: Date,
        _ grant: (AuthServer) async throws(RefreshFailure) -> TokenGrant
    ) async throws(SignInError) -> Bool {
        let server = services.authServer
        let result: Result<TokenGrant, RefreshFailure> = await services.withBackgroundTime("Finish signing in") {
            do throws(RefreshFailure) {
                return .success(try await grant(server))
            } catch {
                return .failure(error)
            }
        }
        let tokens: TokenGrant
        switch result {
        case let .success(grant): tokens = grant
        case .failure(.invalidGrant): throw .refused
        case .failure(.unavailable): throw .unavailable
        }
        guard await services.session.begin(tokens) else { throw .unavailable }
        sessionUnread = false
        phase = .signedIn
        let memberRead = await refresh(joining: false)
        welcomePending = Me.isFirstSignIn(createdAt: me?.createdAt, startedAt: startedAt)
        return memberRead
    }

    /// A signed-in launch paints the last member (their Library follows) and
    /// their Home before any request.
    private func paintLastMember() {
        me = services.screens.stored(.me)
        homeViewer.hydrateCached(model: self)
    }

    /// A launch that couldn't read the Keychain reads it again: a pair signs
    /// the member in as that launch would have, none settles signed out,
    /// still unreadable waits for the next call. Never over the update
    /// screen.
    private func settleUnreadSession() {
        guard sessionUnread else { return }
        let stored = services.storedSession
        guard stored != .unreadable else { return }
        sessionUnread = false
        guard stored == .stored, phase == .signedOut else { return }
        phase = .signedIn
        paintLastMember()
    }

    private func revoke(_ refreshToken: String?) async {
        guard let refreshToken else { return }
        services.revokeLater(refreshToken)
        await services.sendRevocations()
    }

    func handle(_ error: APIError) async {
        switch error {
        case .signedOut:
            await endSession()
        case .upgradeRequired:
            phase = .updateRequired
        default:
            // No verdict: the session and the last answers stay.
            break
        }
    }

    private func signedOut() {
        me = nil
        tappedPlace = nil
        phone = nil
        if let push = services.push { Task { await push.unregister() } }
        memberFailure = nil
        welcomePending = false
        setupClosed = false
        seriesStore.reset()
        homeViewer.reset()
        profileStore.reset()
        circleHint = nil
        CircleRowHint.clear(from: defaults)
        lanesHint = nil
        ProfileLanesHint.clear(from: defaults)
        SearchSession.clearMemberRecent(from: defaults)
        if phase != .updateRequired {
            phase = .signedOut
        }
    }

    /// The owner's Library follows the member: the same session while they
    /// stay, an unnamed one as their session ends, a new one for the next.
    private func adoptOwnerProfile() {
        let username = me?.username.handleKey ?? ""
        guard ownerProfile.username != username else { return }
        ownerProfile = ProfileSession(username: username)
    }
}
