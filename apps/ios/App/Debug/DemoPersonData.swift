#if DEMO
/// The person page's demo answers. James Degus (1721838) is the sparse
/// person; any other id answers Bryan Cranston's.
nonisolated enum DemoPersonData {
    /// James Degus, the sparse person.
    static let degusID = 1_721_838
    /// Not a real person: the demo's Bryan Cranston with Wikidata down.
    static let wikidataDownID = 17_420

    static let cranston = DemoContract.answer("person/cranston")
    static let degus = DemoContract.answer("person/degus")
    static let wikidataDown = DemoContract.answer("person/cranston-wikidata-down")
    static let cranstonMe = DemoContract.answer("person-me/cranston")
    static let degusMe = DemoContract.answer("person-me/degus")
    static let awards = DemoContract.answer("person-awards/cranston")
    static let selfCredits = DemoContract.answer("person-self-credits/cranston")
}
#endif
