import Core
import Observation
import WebKit

/// A service's sign-in page in the app: one `WebPage` on a store of its
/// own that lives in memory only and goes with the page, so nothing of the
/// session stays on the phone (the server's encrypted copy is the only
/// one). It presents itself as the browser
/// the server names, on the service's desktop site: the session it makes is
/// the one the sync reads with that browser's pages. WebKit's own state
/// (`page.isLoading`, the back and forward list) drives the view; nothing
/// here polls. Done waits for the service's session cookie (`signedIn`,
/// from the store's own change notices); the session itself is read from
/// the jar only when the member presses Done.
@MainActor
@Observable
final class ConnectionWebPage {
    let page: WebPage
    /// A page's alert, confirm or prompt, waiting for the member
    private(set) var question: PageQuestion?
    /// In memory only: nothing of the session is written to the phone
    @ObservationIgnored let store: WKWebsiteDataStore
    /// The service's session cookie is in the jar: Done can link
    private(set) var signedIn = false
    @ObservationIgnored private var watcher: CookieWatcher?
    @ObservationIgnored private let domain: String
    @ObservationIgnored private let sessionCookie: String

    init(signIn: ConnectionCard.SignIn) {
        let store = WKWebsiteDataStore.nonPersistent()
        self.store = store
        domain = signIn.cookieDomain
        sessionCookie = signIn.sessionCookie
        var configuration = WebPage.Configuration()
        configuration.websiteDataStore = store
        let questions = PageQuestions()
        let navigation = SignInNavigation()
        page = WebPage(configuration: configuration, navigationDecider: navigation, dialogPresenter: questions)
        page.customUserAgent = signIn.userAgent
        questions.owner = self
        navigation.page = page
        let watcher = CookieWatcher()
        watcher.owner = self
        store.httpCookieStore.add(watcher)
        self.watcher = watcher
        _ = page.load(URLRequest(url: signIn.url))
    }

    /// Every cookie of the service's jar, read now (Done).
    func jar() async -> [ConnectionCookie] {
        await store.httpCookieStore.allCookies().map(ConnectionCookie.init)
    }

    /// The sign-in closed: a question still up is answered Cancel, so the
    /// page's script never waits on it, and the page stops.
    func close() {
        question?.answer(.cancel)
        question = nil
        page.stopLoading()
        if let watcher { store.httpCookieStore.remove(watcher) }
        watcher = nil
    }

    /// Reads the jar again for the session cookie's presence: on each of
    /// the store's change notices, and as a load ends (a response's own
    /// Set-Cookie, HttpOnly too, lands in the jar before that)
    func checkSignedIn() async {
        let jar = await store.httpCookieStore.allCookies().map(ConnectionCookie.init)
        let now = ConnectionCookie.session(of: jar, domain: domain, sessionCookie: sessionCookie) != nil
        if now != signedIn { signedIn = now }
    }

    fileprivate func ask(_ next: PageQuestion) {
        // One question at a time: a page that asks again before an answer
        // has its first one cancelled, never left waiting
        question?.answer(.cancel)
        question = next
    }

    /// `answered` was answered: it leaves, unless another took its place.
    func answered(_ answered: PageQuestion) {
        if question === answered { question = nil }
    }
}

/// A page's own question, answered exactly once: its answer, a Cancel when
/// another replaces it, or a Cancel when the sign-in closes.
@MainActor
final class PageQuestion: Identifiable {
    enum Kind {
        case alert
        case confirm
        case prompt(filled: String?)
    }

    enum Answer {
        case ok(String?)
        case cancel
    }

    let kind: Kind
    let message: String
    private var reply: ((Answer) -> Void)?

    init(kind: Kind, message: String, reply: @escaping (Answer) -> Void) {
        self.kind = kind
        self.message = message
        self.reply = reply
    }

    func answer(_ answer: Answer) {
        reply?(answer)
        reply = nil
    }

    // A question dropped unanswered still answers: its page never waits
    isolated deinit {
        reply?(.cancel)
    }
}

/// The sign-in's navigations: over HTTPS on the desktop site. A link that
/// asks for a new window (a provider's sign-in) opens in the same page:
/// `WebPage` has no second window to hand it.
@MainActor
private final class SignInNavigation: WebPage.NavigationDeciding {
    weak var page: WebPage?

    func decidePolicy(for action: WebPage.NavigationAction, preferences: inout WebPage.NavigationPreferences) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        // A frame's own navigations (an OAuth frame, about:blank) are its business
        if action.target?.isMainFrame == false { return .allow }
        switch url.scheme?.lowercased() {
        case "https", "about", "data", "blob": break
        default: return .cancel
        }
        if action.target == nil {
            _ = page?.load(action.request)
            return .cancel
        }
        preferences.preferredContentMode = .desktop
        return .allow
    }
}

/// A page's alert, confirm and prompt go to `ConnectionWebPage.question`,
/// which the sign-in shows as the system's alert. Left to WebKit a question
/// shows nothing, and a service reads a confirm it never showed as No.
@MainActor
private final class PageQuestions: WebPage.DialogPresenting {
    weak var owner: ConnectionWebPage?

    func handleJavaScriptAlert(message: String, initiatedBy frame: WebPage.FrameInfo) async {
        _ = await ask(.alert, message)
    }

    func handleJavaScriptConfirm(message: String, initiatedBy frame: WebPage.FrameInfo) async -> WebPage.JavaScriptConfirmResult {
        if case .ok = await ask(.confirm, message) { return .ok }
        return .cancel
    }

    func handleJavaScriptPrompt(message: String, defaultText: String?, initiatedBy frame: WebPage.FrameInfo) async -> WebPage.JavaScriptPromptResult {
        if case let .ok(text) = await ask(.prompt(filled: defaultText), message) { return .ok(text ?? "") }
        return .cancel
    }

    private func ask(_ kind: PageQuestion.Kind, _ message: String) async -> PageQuestion.Answer {
        guard let owner else { return .cancel }
        return await withCheckedContinuation { continuation in
            owner.ask(PageQuestion(kind: kind, message: message) { continuation.resume(returning: $0) })
        }
    }
}

extension ConnectionCookie {
    init(_ cookie: HTTPCookie) {
        self.init(
            domain: cookie.domain,
            // Seconds, as the server's own jar keeps them
            expiresDate: cookie.expiresDate.map { $0.timeIntervalSince1970.rounded(.down) },
            httpOnly: cookie.isHTTPOnly,
            name: cookie.name,
            path: cookie.path,
            sameSite: cookie.sameSitePolicy?.rawValue,
            secure: cookie.isSecure,
            value: cookie.value
        )
    }
}

/// The store's change notices, passed to the page: it reads the jar
/// itself, for the session cookie's presence only, never a value.
@MainActor
private final class CookieWatcher: NSObject, WKHTTPCookieStoreObserver {
    weak var owner: ConnectionWebPage?

    nonisolated func cookiesDidChange(in _: WKHTTPCookieStore) {
        Task { @MainActor in await self.owner?.checkSignedIn() }
    }
}
