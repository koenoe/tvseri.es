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
    public private(set) var notice: Notice?
    public internal(set) var isSigningIn = false
    /// The sign-in that made the account hasn't been welcomed yet (the
    /// web's Welcome toast); `takeWelcome()` reads it once.
    public private(set) var welcomePending = false
    public internal(set) var signInError: SignInError?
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

    /// The native Apple sign-in in Apple's sheet: its nonce and when it began.
    @ObservationIgnored private var pendingApple: (nonce: AppleNonce, startedAt: Date)?

    /// The host the sign-in's https callback comes back to.
    public var callbackHost: String { services.callbackHost }

    public init(services: AppServices, defaults: UserDefaults = .standard) {
        self.services = services
        self.defaults = defaults
        self.homeViewer = HomeViewer(defaults: defaults)
        phase = services.hasSession ? .signedIn : .signedOut
        me = services.screens.stored(.me)
        scenes = services.screens.stored(.scenes) ?? .bundledFallback
        config = services.screens.stored(.config) ?? .bundled
        adoptOwnerProfile()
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
            homeViewer.hydrateCached(model: self)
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
        // Signed out too: public reads carry the app token as well.
        services.prepareIntegrity()
        await loadMe()
        await services.sendRevocations()
    }

    private func loadMe() async {
        guard phase == .signedIn else { return }
        do {
            let fresh = try await services.screens.load(.me)
            guard phase == .signedIn else { return }
            me = fresh
        } catch .api(let error) {
            await handle(error)
        } catch {
            // An answer this build can't read: keep the last one.
        }
    }

    /// Signs in through the browser. `open` shows the URL and hands back the
    /// callback URL, or `nil` when the member cancelled. `provider` (a way's
    /// id from the config) opens that way in directly; none, the auth
    /// server's start page.
    public func signIn(via provider: String? = nil, through open: (URL) async throws -> URL?) async {
        guard startSigningIn() else { return }
        defer { isSigningIn = false }

        let request = SignInRequest(server: services.authServer, callbackHost: services.callbackHost, provider: provider)
        let startedAt = services.now()
        let callback: URL?
        do {
            callback = try await open(request.url)
        } catch {
            signInError = .unavailable
            return
        }
        guard let callback else { return }
        do {
            guard let code = try request.code(from: callback) else { return }
            try await beginSession(startedAt: startedAt) { server throws(RefreshFailure) in
                try await server.exchange(code: code, verifier: request.verifier, redirectURI: request.redirectURI)
            }
        } catch {
            signInError = error
        }
    }

    /// A native Sign in with Apple is starting: the hashed nonce for Apple's
    /// request. Each request gets a new one, and only the latest finishes.
    public func startAppleSignIn() -> String {
        let nonce = AppleNonce()
        pendingApple = (nonce, services.now())
        return nonce.hashed
    }

    /// Apple's sheet ended: trades its credential with the latest nonce, once,
    /// then starts the session as the browser's sign-in does.
    public func finishAppleSignIn(_ outcome: AppleSignInOutcome) async {
        let pending = pendingApple
        pendingApple = nil
        let credential: AppleCredential
        switch outcome {
        case .cancelled:
            return
        case .failed:
            signInError = .refused
            return
        case let .authorized(authorized):
            credential = authorized
        }
        guard let pending else {
            signInError = .refused
            return
        }
        guard startSigningIn() else { return }
        defer { isSigningIn = false }
        await exchangeApple(credential, nonce: pending.nonce, startedAt: pending.startedAt)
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

    /// True once after the sign-in that made the account.
    public func takeWelcome() -> Bool {
        defer { welcomePending = false }
        return welcomePending
    }

    /// Signs out on this device at once, then revokes the refresh token on
    /// the auth server; one that doesn't land is sent again at the next
    /// launch (`AppServices.sendRevocations()`).
    public func signOut() async {
        let refreshToken = await services.session.refreshToken()
        await endSession()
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
    /// before it is used, then the member.
    func beginSession(
        startedAt: Date,
        _ grant: (AuthServer) async throws(RefreshFailure) -> TokenGrant
    ) async throws(SignInError) {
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
        phase = .signedIn
        await refresh()
        welcomePending = Me.isFirstSignIn(createdAt: me?.createdAt, startedAt: startedAt)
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
        seriesStore.reset()
        homeViewer.reset()
        profileStore.reset()
        circleHint = nil
        CircleRowHint.clear(from: defaults)
        if phase != .updateRequired {
            phase = .signedOut
        }
    }

    /// The owner's Library follows the member: the same session while they
    /// stay, an unnamed one as their session ends, a new one for the next.
    private func adoptOwnerProfile() {
        let username = me?.username.trimmingCharacters(in: CharacterSet(charactersIn: "@ ")).lowercased() ?? ""
        guard ownerProfile.username != username else { return }
        ownerProfile = ProfileSession(username: username)
    }
}
