import Core
import Testing
@testable import tvseries

/// A lane's presses over generated runs of presses, take-backs and answers.
struct LanePressPropertyTests {
    /// 3b5878a23: Out now's eye unmarked or re-dated a whole season.
    /// e6922c6d8: a lane's presses overruled every later answer. Over any
    /// run: a take-back unmarks exactly the one episode that row's press
    /// marked since the last answer, and nothing else; after an answer no
    /// row's press is kept, so each row draws as the answer has it.
    @Test func aTakeBackUnmarksOnlyItsOwnEpisodeAndAnAnswerClearsThePresses() {
        var random = SeededGenerator(seed: 0x3B58_78A2)
        let rows = ["a", "b", "c", "d"]
        for run in 0..<300 {
            var marks = LaneMarks()
            var model: [String: Episode.Ref] = [:]
            for step in 0..<30 {
                let row = random.pick(rows)
                let label = "run \(run) step \(step) row \(row)"
                switch Int.random(in: 0..<6, using: &random) {
                case 0...2:
                    let ref = Episode.Ref(seasonNumber: Int.random(in: 1...4, using: &random), episodeNumber: Int.random(in: 1...12, using: &random))
                    marks.marked(ref, row: row)
                    model[row] = ref
                case 3, 4:
                    let target = marks.takeBack(row: row)
                    #expect(target == model[row], "\(label): takes back \(String(describing: target)), marked \(String(describing: model[row]))")
                    if let target {
                        let plan = MarkPlan.toggle(EpisodeState(ref: target, mark: .watched))
                        #expect(plan.commands == [.unmarkEpisodes([target])], "\(label): the take-back wrote \(plan.commands)")
                    }
                default:
                    marks.answerArrived()
                    model = [:]
                    for each in rows {
                        #expect(!marks.isWatched(row: each, busy: false) { _ in true }, "\(label): \(each) kept its press past the answer")
                    }
                }
                for each in rows {
                    let drawn = marks.isWatched(row: each, busy: false) { $0 == model[each] }
                    #expect(drawn == (model[each] != nil), "\(label): \(each) draws \(drawn)")
                }
            }
        }
    }

    /// 572f4709b: Get started's "Series you've seen" opened the Library,
    /// which can't mark them. Every step opens where it can be done.
    @Test func everyGetStartedStepOpensWhereItCanBeDone() {
        let expected: [(HomeMe.GetStarted.Step.Kind, HomeMe.GetStarted.Step.Kind.Destination)] = [
            (.services, .overview), (.alreadySeen, .overview), (.history, .connectedApps), (.unknown, .overview),
        ]
        for (kind, place) in expected {
            #expect(kind.destination == place, "\(kind) opens \(kind.destination)")
        }
    }
}

/// The Spotlight with Reduce Motion (a71b247ab: tapping its dots still
/// slid the deck).
struct SpotlightMotionPropertyTests {
    /// With Reduce Motion nothing travels, whatever the page change: a tap
    /// or the timer jumps, and the timer never runs. Without it a change
    /// animates, and the timer runs only for a deck of more than one slide
    /// without VoiceOver.
    @Test func reduceMotionJumpsAndNeverAutoAdvances() {
        for reduce in [false, true] {
            for voiceOver in [false, true] {
                for count in 0...6 {
                    for duration in [0.45, 0.6] {
                        #expect((SpotlightCarousel.pageChange(duration, reduceMotion: reduce) == nil) == reduce, "reduce \(reduce): \(duration)")
                    }
                    let advances = SpotlightCarousel.autoAdvances(reduceMotion: reduce, voiceOver: voiceOver, count: count)
                    #expect(advances == (!reduce && !voiceOver && count > 1), "reduce \(reduce) voiceOver \(voiceOver) \(count) slides: \(advances)")
                }
            }
        }
    }
}
