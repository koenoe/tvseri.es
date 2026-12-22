#if DEMO
import Core

/// Discover's demo answers. Any slug of a kind answers its kind's.
nonisolated enum DemoDiscoverData {
    static let hub = DemoContract.answer("discover/signed-out")

    /// A length's grid read on (`…/more?cursor=`): one page, then the end.
    static let more = DemoContract.answer("discover-landing-more/page")
        .replacing(#""nextCursor": "3""#, with: #""nextCursor": null"#)

    /// A kind's landing, whatever the slug.
    static func landing(_ kind: String) -> String? {
        switch kind {
        case "country", "decade", "duration", "genre", "language", "network", "theme":
            DemoContract.answer("discover-landing/\(kind)")
        default: nil
        }
    }

    /// A kind's index.
    static func index(_ kind: String) -> String? {
        switch kind {
        case "country", "decade", "language", "network": DemoContract.answer("discover-index/\(kind)")
        default: nil
        }
    }

    /// The slug each kind's fixture is for.
    static func slug(_ kind: LandingKind) -> String {
        switch kind {
        case .country: "gb"
        case .decade: "2010s"
        case .duration: "under-6-hours"
        case .genre: "crime"
        case .language: "ja"
        case .network: "hbo"
        case .theme: "dystopia"
        default: ""
        }
    }
}
#endif
