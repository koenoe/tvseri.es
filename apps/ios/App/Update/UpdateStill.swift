import SwiftUI

/// The update screen's classics, one picture and one line each. They live in
/// the app, words too: a build the server refuses can't ask for them.
enum UpdateStill: CaseIterable {
    case columbo, knightRider, montyPython, prisoner, quantumLeap, thunderbirds, twilightZone

    var image: ImageResource {
        switch self {
        case .columbo: .stillColumbo
        case .knightRider: .stillKnightrider
        case .montyPython: .stillMontypython
        case .prisoner: .stillPrisoner
        case .quantumLeap: .stillQuantumleap
        case .thunderbirds: .stillThunderbirds
        case .twilightZone: .stillTwilightzone
        }
    }

    var headline: LocalizedStringResource {
        switch self {
        case .columbo: .updateColumbo
        case .knightRider: .updateKnightRider
        case .montyPython: .updateMontyPython
        case .prisoner: .updatePrisoner
        case .quantumLeap: .updateQuantumLeap
        case .thunderbirds: .updateThunderbirds
        case .twilightZone: .updateTwilightZone
        }
    }

    var credit: String {
        switch self {
        case .columbo: "Columbo"
        case .knightRider: "Knight Rider · KITT"
        case .montyPython: "Monty Python’s Flying Circus"
        case .prisoner: "The Prisoner · S01E01 · Arrival"
        case .quantumLeap: "Quantum Leap · Sam Beckett"
        case .thunderbirds: "Thunderbirds · Thunderbird 2"
        case .twilightZone: "The Twilight Zone · Rod Serling"
        }
    }

    /// The picture's own dark, under the words.
    var ground: Color {
        switch self {
        case .columbo: Color(ink: "#1b130f")
        case .knightRider: Color(ink: "#070709")
        case .montyPython: Color(ink: "#151515")
        case .prisoner: Color(ink: "#17131a")
        case .quantumLeap: Color(ink: "#0a1c3e")
        case .thunderbirds: Color(ink: "#10161c")
        case .twilightZone: Color(ink: "#121212")
        }
    }

    /// Where the picture is cropped to, so its faces stay in view.
    func focalPoint(_ pose: Pose) -> UnitPoint {
        let x: CGFloat = switch self {
        case .columbo: pose == .wide ? 1 : 0.88
        case .knightRider: pose == .wide ? 0 : 0.48
        case .montyPython: pose == .wide ? 1 : 0.8
        case .prisoner: pose == .wide ? 0 : 0.62
        case .quantumLeap: pose == .wide ? 0 : 0.5
        case .thunderbirds: pose == .wide ? 0.5 : 0.1
        case .twilightZone: pose == .wide ? 1 : 0.83
        }
        return UnitPoint(x: x, y: 0)
    }

    /// The share of the page's height that keeps the faces above the words.
    func height(_ pose: Pose) -> CGFloat {
        switch pose {
        case .wide: self == .thunderbirds ? 0.8 : 1
        case .tall: self == .knightRider || self == .thunderbirds ? 0.6 : 0.7
        case .closed:
            switch self {
            case .knightRider: 0.5
            case .columbo, .montyPython, .quantumLeap, .thunderbirds: 0.6
            case .prisoner, .twilightZone: 0.65
            }
        }
    }
}
