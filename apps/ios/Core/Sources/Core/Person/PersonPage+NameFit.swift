extension PersonPage {
    /// The web's `nameFitEm` (apps/web/src/lib/person/nameFit.ts), for the
    /// placeholder: the server sends `nameFit` with the answer, but the
    /// ghost has to set the route's name at the size the answer will. The
    /// longest word (split at spaces and hyphens) at 0.61 em a character;
    /// nil when it fits the narrowest column (4.5 em).
    public static func nameFit(for name: String) -> Double? {
        let longest = name.split(whereSeparator: { $0.isWhitespace || $0 == "-" })
            .map { $0.utf16.count }
            .max() ?? 0
        let em = (Double(longest) * 0.61 * 100).rounded() / 100
        return em > 4.5 ? em : nil
    }
}
