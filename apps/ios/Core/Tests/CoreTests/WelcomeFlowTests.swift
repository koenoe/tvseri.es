import Core
import Foundation
import Testing

/// The welcome's order and its one button: the opening, the server's steps
/// (the ones this build knows), and a label that says what the button does.
struct WelcomeFlowTests {
    private static let welcome: Welcome = {
        try! JSONDecoder().decode(Welcome.self, from: Contract.data("app/welcome/new-member.json"))
    }()

    private var actions: Welcome.Actions { Self.welcome.actions }

    @Test func itStartsOnTheOpeningAndWalksTheServersSteps() {
        var flow = WelcomeFlow(steps: [.services, .watching, .unknown, .watched, .username, .history])

        #expect(flow.isOpening)
        #expect(flow.stepLabel(actions) == nil)
        #expect(!flow.canGoBack)

        var seen: [SetupPart] = []
        while flow.advance() {
            seen.append(try! #require(flow.part))
        }
        #expect(seen == [.services, .watching, .watched, .username, .history])
        #expect(flow.isLast)
        #expect(flow.stepLabel(actions) == "Step 5 of 5")
    }

    @Test func backFromTheFirstStepReturnsToTheOpening() {
        var flow = WelcomeFlow(steps: [.services, .watching])
        flow.advance()
        flow.advance()

        flow.back()
        #expect(flow.part == .services)
        flow.back()
        #expect(flow.isOpening)
    }

    @Test(arguments: [
        (SetupPart.watching, 1, "Step 2 of 5"),
        (.history, 4, "Step 5 of 5"),
        (.unknown, 0, "Step 1 of 5"),
    ])
    func finishSettingUpOpensAtItsPart(_ part: SetupPart, _ index: Int, _ label: String) {
        let flow = WelcomeFlow(steps: Self.welcome.steps, at: part)

        #expect(flow.index == index)
        #expect(flow.stepLabel(Self.welcome.actions) == label)
    }

    /// 572f4709b's rule: every way back into the
    /// setup opens where its part can be done.
    @Test(arguments: SetupPart.allCases)
    func everySetupPartOpensItsOwnStep(_ part: SetupPart) {
        let flow = WelcomeFlow(steps: Self.welcome.steps, at: part)

        #expect(!flow.isOpening)
        #expect(flow.part == (part == .unknown ? Self.welcome.steps.first : part))
    }

    @Test func theButtonSaysWhatItDoes() {
        var flow = WelcomeFlow(steps: Self.welcome.steps)
        flow.advance()

        #expect(flow.primaryLabel(picked: 0, actions: actions) == "Skip this step")
        #expect(flow.primaryLabel(picked: 3, actions: actions) == "Continue with 3")
        flow.advance()
        #expect(flow.primaryLabel(picked: 1, actions: actions) == "Continue with 1")
        flow.advance()
        #expect(flow.primaryLabel(picked: 0, actions: actions) == "Skip this step")
        flow.advance()
        #expect(flow.part == .username)
        #expect(flow.primaryLabel(picked: 0, actions: actions) == "Continue")
        flow.advance()
        #expect(flow.primaryLabel(picked: 0, actions: actions) == "Done for now")
        #expect(flow.primaryLabel(picked: 1, actions: actions) == "Done")
    }

    @Test func swipeForwardTracksVisitedAndCompletedSteps() {
        var flow = WelcomeFlow(steps: Self.welcome.steps)
        #expect(!flow.canSwipeForward)

        flow.advance() // services (0)
        flow.advance() // watching (1)
        #expect(!flow.canSwipeForward)

        flow.back() // services (0)
        #expect(flow.canSwipeForward)
        flow.back() // opening
        #expect(flow.canSwipeForward)

        flow.advance() // services (0)
        #expect(flow.canSwipeForward)
        flow.advance() // watching (1)
        #expect(!flow.canSwipeForward)

        let reopened = WelcomeFlow(steps: Self.welcome.steps, at: .services, completed: [.watching, .watched])
        #expect(reopened.furthestIndex == 2)
        #expect(reopened.canSwipeForward)
    }
}
