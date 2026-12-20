import SwiftUI

/// The update screen's bundled pictures, by the server's ids. One the app
/// doesn't have is drawn from its `backdrop`.
enum UpdateStill: String, CaseIterable {
    case columbo, knightrider, montypython, prisoner, quantumleap, thunderbirds, twilightzone

    var image: ImageResource {
        switch self {
        case .columbo: .stillColumbo
        case .knightrider: .stillKnightrider
        case .montypython: .stillMontypython
        case .prisoner: .stillPrisoner
        case .quantumleap: .stillQuantumleap
        case .thunderbirds: .stillThunderbirds
        case .twilightzone: .stillTwilightzone
        }
    }

    /// The share of the page's height that keeps the subject above the words.
    static func height(_ still: Self?, _ pose: Pose) -> CGFloat {
        switch pose {
        case .wide: still == .thunderbirds ? 0.8 : 1
        case .tall: still == .knightrider || still == .thunderbirds ? 0.6 : 0.7
        case .closed:
            switch still {
            case .knightrider: 0.5
            case .columbo, .montypython, .quantumleap, .thunderbirds: 0.6
            case .prisoner, .twilightzone, nil: 0.65
            }
        }
    }
}
