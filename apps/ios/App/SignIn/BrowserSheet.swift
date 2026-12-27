import AuthenticationServices

@MainActor
enum BrowserSheet {
    typealias Completion = @Sendable (URL?, (any Error)?) -> Void

    /// The auth server's pages in a private browser session. A closed sheet
    /// or one that couldn't start answers nil.
    static func open(
        _ url: URL,
        callback: ASWebAuthenticationSession.Callback,
        start: (ASWebAuthenticationSession, @escaping Completion) -> Bool = { session, _ in session.start() }
    ) async throws -> URL? {
        try await WindowAnchor.present { anchor, finish in
            let completion: Completion = { url, error in
                Task { @MainActor in
                    if let error, (error as? ASWebAuthenticationSessionError)?.code != .canceledLogin {
                        finish(.failure(error))
                    } else {
                        finish(.success(url))
                    }
                }
            }
            let session = ASWebAuthenticationSession(url: url, callback: callback, completionHandler: completion)
            session.prefersEphemeralWebBrowserSession = true
            session.presentationContextProvider = anchor
            if !start(session, completion) { finish(.success(nil)) }
        }
    }
}
