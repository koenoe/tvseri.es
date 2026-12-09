/// A streaming service as Settings lists it (`AppSettingsServiceSchema`):
/// TMDB's provider id, its logo and name, and which connectable service it
/// is under any of its ids, so one picked under one id counts for all.
public struct StreamingService: Codable, Sendable, Hashable, Identifiable {
    public var connection: String?
    public var id: Int
    public var logo: String
    public var name: String

    public init(connection: String?, id: Int, logo: String, name: String) {
        self.connection = connection
        self.id = id
        self.logo = logo
        self.name = name
    }
}
