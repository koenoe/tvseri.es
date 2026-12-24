import Core
import Foundation
import Testing
@testable import tvseries

/// ‹ and › start a new read while the last may still be out: only the read
/// of the episode on show can say that it didn't load.
@MainActor
struct EpisodeSheetFailureTests {
    private static let refs = (1...3).map { Episode.Ref(seasonNumber: 1, episodeNumber: $0) }

    @Test(arguments: [URLError.Code.cancelled, .timedOut, .notConnectedToInternet])
    func onlyTheShownEpisodesOwnFailureCounts(_ code: URLError.Code) {
        let error = LoadError.api(.transport(code))
        for target in Self.refs {
            for current in Self.refs {
                for shown in Self.refs + [nil] {
                    let expected = code != .cancelled && target == current && shown != target
                    #expect(EpisodeSheet.failed(error, reading: target, current: current, shown: shown) == expected, "read \(target.episodeNumber), at \(current.episodeNumber), showing \(shown?.episodeNumber ?? 0)")
                }
            }
        }
    }
}
