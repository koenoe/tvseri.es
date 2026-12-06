/// A person as a list draws them: face, name, the role or character.
public struct Person: Decodable, Sendable, Equatable, Identifiable {
    public var id: Int
    /// TMDB's profile URL, '' without one.
    public var image: String
    public var name: String
    /// The character, "Creator" or the jobs; '' for none.
    public var role: String
}
