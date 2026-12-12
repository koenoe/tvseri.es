extension KeyedDecodingContainer {
    /// One part of a screen's answer, decoded on its own: a part this build
    /// can't read (a bad field, a shape a later server sent) is nil instead of
    /// failing the whole answer, so the screen shows that part's failed block
    /// and the rest (Home went down whole on 7 Dec over one field).
    func section<T: Decodable>(_ type: T.Type, forKey key: Key) -> T? {
        (try? decodeIfPresent(type, forKey: key)) ?? nil
    }

    /// A list part: an item that doesn't decode is skipped (`Lossy`); nil
    /// only when the list itself doesn't.
    func lossySection<T: Decodable>(_ type: [T].Type, forKey key: Key) -> [T]? {
        section(Lossy<T>.self, forKey: key)?.elements
    }

    /// A screen's own list (a shelf's tiles, a diary's months): an item that
    /// doesn't decode is skipped, but a list that's missing, isn't a list, or
    /// lost every item fails the answer, so the screen shows its failed block
    /// instead of an empty state it doesn't have.
    func lossyList<T: Decodable>(_ type: [T].Type, forKey key: Key) throws -> [T] {
        let list = try decode(Lossy<T>.self, forKey: key)
        if list.elements.isEmpty && list.skipped > 0 {
            throw DecodingError.dataCorruptedError(
                forKey: key,
                in: self,
                debugDescription: "None of the \(list.skipped) items decoded"
            )
        }
        return list.elements
    }
}
