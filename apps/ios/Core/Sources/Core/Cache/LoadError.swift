/// Why a screen has no fresh answer. Its stored snapshot, if any, still paints.
public enum LoadError: Error, Sendable, Equatable {
    case api(APIError)
    /// The server's answer didn't match this build's model.
    case undecodable
}
