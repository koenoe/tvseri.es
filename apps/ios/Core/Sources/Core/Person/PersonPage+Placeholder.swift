extension PersonPage {
    /// The ghost's name when the route carried none: the page sets it two
    /// lines tall, where most names that wrap land.
    public static let namelessName = "Person name"

    /// The answer a person page draws while it loads: every section at the
    /// shape most people's take (three facts, a biography, five Known for,
    /// a short career, six Series rows, a row of faces, four award cards),
    /// redacted, so the loaded page lands on the same blocks. `name` is the
    /// one the opening face or cell already drew.
    public static func placeholder(id: Int, name: String = "") -> PersonPage {
        let years = "2008–2013"
        let rows = (0..<4).map { index in
            Chart.Row(
                bar: Span(start: Double(index) * 18, end: Double(index) * 18 + 30),
                episodes: "62 episodes",
                id: -1 - index,
                label: "",
                name: "Placeholder series",
                role: "Role",
                runs: [Span(start: Double(index) * 18, end: Double(index) * 18 + 30)],
                voice: false,
                weight: 3,
                years: years
            )
        }
        let chart = Chart(
            axis: Chart.Axis(
                phone: [Chart.Tick(at: 20, label: "1990"), Chart.Tick(at: 60, label: "2010")],
                wide: [Chart.Tick(at: 20, label: "1990"), Chart.Tick(at: 40, label: "2000"), Chart.Tick(at: 60, label: "2010"), Chart.Tick(at: 80, label: "2020")]
            ),
            grid: [20, 40, 60, 80],
            guest: nil,
            key: true,
            marker: Chart.Marker(at: 96, died: false, label: "Today"),
            rows: rows,
            upcoming: []
        )
        let showRows = (0..<6).map { index in
            ShowRow(
                behind: false,
                crew: "",
                crewOnly: false,
                episodes: "12 episodes",
                guest: false,
                id: -1 - index,
                name: "Placeholder series",
                role: "Character name",
                series: true,
                voice: false,
                when: nil,
                years: years
            )
        }
        let knownFor = (0..<5).map { index in
            KnownFor.Item(
                id: -1 - index,
                kind: .series,
                label: "",
                line1: "Character name",
                line2: "62 episodes",
                poster: "",
                title: "Placeholder"
            )
        }
        let people = (0..<6).map { index in
            Collaborator(id: -1 - index, image: "", label: "", name: "Person name", role: "Character")
        }
        let cards = (0..<4).map { _ in Card(count: 4, detail: "Placeholder series", label: "Awards") }
        return PersonPage(
            awards: Awards(cards: cards, more: "All 12", state: .ok),
            biography: String(repeating: "A line of the biography that runs the width of the column. ", count: 6),
            career: Career(all: "All 12", chart: chart, state: .ok),
            collaborators: Collaborators(people: people, state: .ok),
            facts: [
                Fact(icon: .calendar, text: "Born Jan 1, 1960 (age 66)"),
                Fact(icon: .pin, text: "Birthplace, Country"),
                Fact(icon: .briefcase, text: "Actor, producer"),
            ],
            family: Family(
                awards: nil,
                children: Children(label: "Daughter", people: [FamilyPerson(id: nil, name: "Person name")]),
                spouse: Spouse(person: FamilyPerson(id: nil, name: "Person name"), years: " since 1990")
            ),
            id: id,
            image: "",
            knownFor: KnownFor(items: knownFor, state: .ok),
            lifeYears: nil,
            // Most people have an IMDb page: the pill holds its room.
            links: Links(imdb: "https://www.imdb.com", socials: []),
            // The route's name, set as the answer will set it; without one
            // (a shared link) `namelessName`, which holds two lines.
            name: name.isEmpty ? namelessName : name,
            nameFit: nameFit(for: name),
            path: "",
            series: SeriesList(
                filters: [],
                preview: 6,
                rows: showRows,
                selfLine: nil,
                state: .ok,
                upcoming: []
            )
        )
    }
}
