/// An enum the server may add values to. A value this build doesn't know
/// decodes to `unknown` instead of failing the whole answer, so an old build
/// keeps working when the server grows.
public protocol OpenEnum: RawRepresentable<String>, Decodable, Sendable {
    static var unknown: Self { get }
}

extension OpenEnum {
    public init(from decoder: any Decoder) throws {
        let raw = try decoder.singleValueContainer().decode(String.self)
        self = Self(rawValue: raw) ?? .unknown
    }
}
