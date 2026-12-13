import Core
import CryptoKit
import Observation
import WebKit

/// A service's sign-in page in the app: one web page (`WebPage`), made when
/// the sign-in opens and kept across the shell's forms, so a fold hands the
/// next form the same page and nothing the member typed is lost. Its cookies
/// and storage are the service's own store: it lasts between sign-ins (a
/// manual-sync service's Sync now finds its session again) and goes with a
/// disconnect and with the app's own session. Only the service's own
/// session is ever read from it (`read`), and only that leaves the device.
@MainActor
@Observable
final class ConnectionWebPage: ConnectionPageReading {
    /// Somewhere to go back to, and on to
    struct Ways: Equatable {
        var back: WebPage.BackForwardList.Item?
        var forward: WebPage.BackForwardList.Item?
    }

    /// A page's own question, waiting for the member's answer (`Questioning`)
    enum Question {
        case told(words: String, answer: @MainActor () -> Void)
        case asked(words: String, answer: @MainActor (Bool) -> Void)
        case prompted(words: String, filled: String?, answer: @MainActor (String?) -> Void)
    }

    let page: WebPage
    let service: String
    /// The service's store: the page's own, and where its cookies are read
    private let store: WKWebsiteDataStore
    /// Nothing is on show yet: the page asked for is on its way in
    private(set) var opening = true
    /// The page asked for didn't open: no connection, or a refused one
    private(set) var failed = false
    /// Back and Forward, once there's somewhere to go
    private(set) var ways = Ways()
    /// The page's question on show; nil once answered
    private(set) var question: Question?
    /// A page landed: its session may be there to read now
    @ObservationIgnored var onSettle: @MainActor () async -> Void = {}
    @ObservationIgnored private var shown: URL?
    @ObservationIgnored private var openingTask: Task<Void, Never>?
    @ObservationIgnored private var settlingTask: Task<Void, Never>?

    init(service: String) {
        self.service = service
        let store = Self.store(for: service)
        self.store = store
        var configuration = WebPage.Configuration()
        configuration.websiteDataStore = store
        let navigation = ServiceNavigation()
        let questioning = Questioning()
        page = WebPage(configuration: configuration, navigationDecider: navigation, dialogPresenter: questioning)
        navigation.owner = self
        questioning.owner = self
        Self.noteStore(for: service)
    }

    // MARK: The stores

    /// The services whose stores this device keeps, so the app's own session
    /// can forget each by name. Not WebKit's list of its stores: asked in an
    /// app that made none, that crashes WebKit's own queue (12 Dec: signing
    /// out closed the app).
    private static let keptKey = "connectionStoresKept"

    /// A store is made for `service`: remembered until it's forgotten.
    static func noteStore(for service: String) {
        var kept = kept()
        guard !kept.contains(service) else { return }
        kept.append(service)
        UserDefaults.standard.set(kept, forKey: keptKey)
    }

    private static func kept() -> [String] {
        UserDefaults.standard.stringArray(forKey: keptKey) ?? []
    }

    /// The service's store, found again under the same name: one per
    /// service, so no service's session shares a jar with another's or with
    /// any other page the app shows. WebKit names a store by a UUID, so the
    /// service's name is hashed into one.
    nonisolated private static func storeID(for service: String) -> UUID {
        let d = Array(SHA256.hash(data: Data("connection.\(service)".utf8)))
        return UUID(uuid: (
            d[0], d[1], d[2], d[3], d[4], (d[5] & 0x0F) | 0x80, d[6], d[7],
            (d[8] & 0x3F) | 0x80, d[9], d[10], d[11], d[12], d[13], d[14], d[15]
        ))
    }

    nonisolated private static func store(for service: String) -> WKWebsiteDataStore {
        WKWebsiteDataStore(forIdentifier: storeID(for: service))
    }

    /// Forgets every service this device kept a store for: with the app's
    /// own session, which those sessions belong to. None kept: nothing is
    /// asked of WebKit.
    static func forgetAll() async {
        for service in kept() {
            await forget(service)
        }
    }

    /// Forgets a service's store, cookies and storage: with a disconnect,
    /// when the stored session goes too.
    static func forget(_ service: String) async {
        // Every record of it, whether or not a sign-in page still shows it
        // (the session can end under one)
        await store(for: service).removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast)
        UserDefaults.standard.set(kept().filter { $0 != service }, forKey: keptKey)
    }

    // MARK: The page

    /// Opens `url` unless it's the page on show: each form that mounts the
    /// web view asks again, and a code is never loaded twice.
    func show(_ url: URL) {
        guard shown != url else { return }
        shown = url
        open(url)
    }

    /// The page didn't open: load it afresh.
    func reload() {
        guard let shown else { return }
        open(shown)
    }

    func goBack() {
        if let back = ways.back { _ = page.load(back) }
    }

    func goForward() {
        if let forward = ways.forward { _ = page.load(forward) }
    }

    /// What the page holds of the service's session (`reading`): its
    /// cookies, or the token the page renews.
    func read(_ reading: ConnectionLinkCode.Reading) async -> ConnectionSessionRead? {
        switch reading {
        case .cookies:
            let jar = await store.httpCookieStore.allCookies()
            return .cookies(jar.map(ConnectionCookie.init))
        case let .storage(storage):
            // Only on the service's own site is its storage there to read, and only while the page's own script runs: a question holds it until answered
            guard question == nil,
                  let host = page.url?.host?.lowercased(),
                  Self.isOnSite(host, storage.origin) else { return nil }
            do {
                switch try await ConnectionStorageRead.read(storage, in: self) {
                case let .access(token): return .storage(token)
                case let .failed(failure): return .failed(failure)
                }
            } catch {
                return .failed(.siteNotLoaded)
            }
        }
    }

    /// The browser the service saw: the sync reads as the same one. Nil
    /// while a question holds the page's script.
    func userAgent() async -> String? {
        guard question == nil else { return nil }
        return try? await page.callJavaScript("return navigator.userAgent") as? String
    }

    /// `host` is the origin's own, or a subdomain of it.
    nonisolated private static func isOnSite(_ host: String, _ origin: String) -> Bool {
        guard let site = URL(string: origin)?.host?.lowercased() else { return false }
        return host == site || host.hasSuffix("." + site)
    }

    /// The page asked for (`show`, `reload`): told once it opened or failed.
    /// A page the member goes on to by a link is WebKit's to say.
    private func open(_ url: URL) {
        failed = false
        opening = true
        openingTask?.cancel()
        // The page, not this object: the load outlives a sign-in that closed over it
        let page = self.page
        openingTask = Task { [weak self] in
            do {
                for try await _ in page.load(url) {}
            } catch {
                // One load that another replaced reports a cancellation: not a page that didn't open
                self?.failed = !Self.wasCutOff(error)
            }
        }
    }

    /// A navigation is under way (`ServiceNavigation`'s word): the page is
    /// on its way in until it lands, then Back and Forward are read again
    /// and a session may be there.
    fileprivate func navigationStarted() {
        settlingTask?.cancel()
        settlingTask = Task { [weak self] in
            // WebPage tells nothing when a page lands: its own flag is watched,
            // after a beat for the load to have begun
            try? await Task.sleep(for: .milliseconds(150))
            while let self, page.isLoading {
                try? await Task.sleep(for: .milliseconds(100))
            }
            guard !Task.isCancelled, let self else { return }
            opening = false
            let list = page.backForwardList
            // The page WebKit starts on is no page to go back to
            ways = Ways(
                back: list.backList.last { $0.url.scheme != "about" },
                forward: list.forwardList.first { $0.url.scheme != "about" }
            )
            await onSettle()
        }
    }

    /// A load cut off because another took its place reports a cancellation.
    private static func wasCutOff(_ error: any Error) -> Bool {
        var failure = error as NSError
        if let navigation = error as? WebPage.NavigationError, case .failedProvisionalNavigation(let underlying) = navigation {
            failure = underlying as NSError
        }
        let cancelled = failure.domain == NSURLErrorDomain && failure.code == NSURLErrorCancelled
        let replaced = failure.domain == "WebKitErrorDomain" && failure.code == 102
        return cancelled || replaced
    }

    // MARK: The page's questions

    var isTold: Bool {
        if case .told = question { true } else { false }
    }

    var isAsked: Bool {
        if case .asked = question { true } else { false }
    }

    var isPrompted: Bool {
        if case .prompted = question { true } else { false }
    }

    var askedWords: String {
        switch question {
        case let .told(words, _), let .asked(words, _), let .prompted(words, _, _): words
        case nil: ""
        }
    }

    var promptedDefault: String? {
        if case let .prompted(_, filled, _) = question { filled } else { nil }
    }

    /// The page is answered; a dialog dismissed is Cancel.
    func answerTold() {
        guard case let .told(_, answer) = question else { return }
        question = nil
        answer()
    }

    func answerAsked(_ yes: Bool) {
        guard case let .asked(_, answer) = question else { return }
        question = nil
        answer(yes)
    }

    func answerPrompted(_ text: String?) {
        guard case let .prompted(_, _, answer) = question else { return }
        question = nil
        answer(text)
    }

    fileprivate func ask(_ question: Question) {
        self.question = question
    }

    // MARK: ConnectionPageReading

    func call(_ script: String, arguments: [String: Any]) async throws -> Any? {
        try await page.callJavaScript(script, arguments: arguments)
    }
}

/// The sign-in page's navigations: the service's pages and its sign-in
/// providers', over HTTPS; a link that asks for a new window (a provider's
/// sign-in) opens in the same page, as the app has no other to hand it to;
/// and each start is told to the page, which waits for it to land.
@MainActor
private final class ServiceNavigation: WebPage.NavigationDeciding {
    weak var owner: ConnectionWebPage?

    func decidePolicy(
        for action: WebPage.NavigationAction,
        preferences: inout WebPage.NavigationPreferences
    ) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        // A frame's navigations are the page's own business (an OAuth frame, about:blank)
        if action.target?.isMainFrame == false { return .allow }
        guard Self.opens(url) else { return .cancel }
        if action.target == nil {
            _ = owner?.page.load(action.request)
            return .cancel
        }
        owner?.navigationStarted()
        return .allow
    }

    /// The service's pages and its providers', over HTTPS (a blob and a data
    /// URL are the page's own); nothing else a page asks for opens from here.
    private static func opens(_ url: URL) -> Bool {
        switch url.scheme?.lowercased() {
        case "https", "about", "data", "blob": true
        default: false
        }
    }
}

/// A page's own questions (its alert, confirm and prompt) go to the page
/// (`ConnectionWebPage.question`), which shows each as the system's dialog.
/// Left to WebKit's own presenter a question shows nothing, and a service
/// reads a confirm it never showed as a No.
@MainActor
private final class Questioning: WebPage.DialogPresenting {
    weak var owner: ConnectionWebPage?

    func handleJavaScriptAlert(message: String, initiatedBy frame: WebPage.FrameInfo) async {
        guard let owner else { return }
        await withCheckedContinuation { answer in
            owner.ask(.told(words: message) { answer.resume() })
        }
    }

    func handleJavaScriptConfirm(message: String, initiatedBy frame: WebPage.FrameInfo) async -> WebPage.JavaScriptConfirmResult {
        guard let owner else { return .cancel }
        return await withCheckedContinuation { answer in
            owner.ask(.asked(words: message) { answer.resume(returning: $0 ? .ok : .cancel) })
        }
    }

    func handleJavaScriptPrompt(
        message: String,
        defaultText: String?,
        initiatedBy frame: WebPage.FrameInfo
    ) async -> WebPage.JavaScriptPromptResult {
        guard let owner else { return .cancel }
        return await withCheckedContinuation { answer in
            owner.ask(.prompted(words: message, filled: defaultText) {
                answer.resume(returning: $0.map { .ok($0) } ?? .cancel)
            })
        }
    }
}
