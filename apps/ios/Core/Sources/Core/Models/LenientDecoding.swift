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
}
