import Core

extension ToastCenter {
    /// A write the server refused: a session that ended asks to sign in
    /// again, anything else says `words`
    func failed(_ error: LoadError, _ words: String) {
        if error.endedSession {
            showSignIn()
        } else {
            show(words, isError: true)
        }
    }
}
