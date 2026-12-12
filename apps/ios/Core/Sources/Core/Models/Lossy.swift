/// An array whose items this build may not all know: an item that fails to
/// decode (a kind a later server added) is skipped instead of failing the
/// whole answer.
struct Lossy<Element: Decodable>: Decodable {
    var elements: [Element]
    /// How many items didn't decode.
    var skipped = 0

    init(from decoder: any Decoder) throws {
        var container = try decoder.unkeyedContainer()
        var elements: [Element] = []
        while !container.isAtEnd {
            if let element = try? container.decode(Element.self) {
                elements.append(element)
            } else if (try? container.decode(Skipped.self)) != nil {
                skipped += 1
            } else {
                // Not even an object: nothing moves the container on.
                skipped += 1
                break
            }
        }
        self.elements = elements
    }

    /// Moves the container past an item that didn't decode.
    private struct Skipped: Decodable {}
}
