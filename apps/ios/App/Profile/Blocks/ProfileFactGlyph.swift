/// The icon beside a fact the profile's answers send as words alone, by the
/// website's rule for each place.
enum ProfileFactGlyph {
    /// A Favourites slice (`FACT_ICON`): a series still running is on air,
    /// any other status is over.
    static func favourite(_ fact: String) -> Glyph {
        if isSeasons(fact) { return .season13 }
        if isRuntime(fact) { return .clock13 }
        if fact.hasPrefix("Finished") || fact == "Up to date" { return .complete13 }
        if fact.hasPrefix("Watching") { return .eye13 }
        let isRunning = fact == "Returning" || fact == "In production" || fact.hasSuffix(" renewed")
        return isRunning ? .onAir13 : .flag13
    }

    /// The big card: a visitor's Watching now (`FACT_LOOK`: a status is a
    /// flag) and a pick's own words (`pickWords`).
    static func hero(_ fact: String) -> Glyph {
        if isSeasons(fact) { return .season13 }
        if isRuntime(fact) { return .clock13 }
        if fact.hasPrefix("Finished by") || fact.hasPrefix("A favourite of") { return .users13 }
        return fact == "Popular this week" ? .onAir13 : .flag13
    }

    /// You both watch: its year, its seasons, its genre.
    static func shared(_ fact: String) -> Glyph {
        if Int(fact) != nil { return .calendar13 }
        return isSeasons(fact) ? .season13 : .tag13
    }

    /// You both watch: how the two stand (`bothCopy`).
    static func relation(_ line: String) -> Glyph {
        switch line {
        case "You both like it": .heart13
        case "You both stopped it": .stop13
        case "You both finished it", "You’re both up to date": .complete13
        default: .eye13
        }
    }

    private static func isSeasons(_ fact: String) -> Bool {
        fact == "Miniseries" || fact.contains(" season")
    }

    /// "58m", "9h", "23h 20m"
    private static func isRuntime(_ fact: String) -> Bool {
        fact.first?.isNumber == true && (fact.hasSuffix("h") || fact.hasSuffix("m"))
            && fact.allSatisfy { $0.isNumber || " ,hm".contains($0) }
    }
}
