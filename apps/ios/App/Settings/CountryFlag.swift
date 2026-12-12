/// A country's flag, from its two letters' regional indicators.
enum CountryFlag {
    static func emoji(_ code: String) -> String {
        let base: UInt32 = 0x1F1E6 - 65
        let scalars = code.uppercased().unicodeScalars.compactMap { UnicodeScalar(base + $0.value) }
        return scalars.count == 2 ? String(String.UnicodeScalarView(scalars)) : ""
    }
}
