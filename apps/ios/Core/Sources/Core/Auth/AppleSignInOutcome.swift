/// How Apple's sheet ended.
public enum AppleSignInOutcome: Sendable, Equatable {
    case authorized(AppleCredential)
    /// The member closed the sheet: no error, as with the browser's.
    case cancelled
    /// Apple gave no usable credential.
    case failed
}
