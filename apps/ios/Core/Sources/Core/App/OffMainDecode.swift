import Foundation

/// An answer's body decoded off the main actor, so a large answer never
/// costs the caller's frame. A `Result`, so the caller checks its session
/// first and then reads the decode's failure, in the order it always did.
@concurrent
func decodeOffMain<Value: Decodable & Sendable>(_ type: Value.Type, from data: Data) async -> Result<Value, any Error> {
    Result { try JSONDecoder().decode(type, from: data) }
}
