import Core
import Foundation
import Testing

/// The ways in from `GET /api/app/config`'s `signIn`, in the server's order:
/// Apple is the app's own button, never in the list of other ways; a passkey
/// runs the platform's passkey sheet; every other id opens its web flow.
struct SignInConfigTests {
    private func decode(_ json: String) throws -> AppConfig {
        try JSONDecoder().decode(AppConfig.self, from: Data(json.utf8))
    }

    private func signIn(_ ways: String) throws -> SignInConfig {
        try decode(#"{"signIn":{"title":"Sign in","others":"Other ways to sign in","ways":\#(ways)}}"#).signIn
    }

    @Test func theContractsDefaultIsTheBundledOne() throws {
        let config = try JSONDecoder().decode(AppConfig.self, from: Contract.data("app/config/default.json"))

        #expect(config.signIn == SignInConfig.bundled)
        #expect(config.signIn.title == "Sign in")
        #expect(config.signIn.others == "Other ways to sign in")
        #expect(config.signIn.ways.map(\.id) == ["apple", "passkey", "google", "code"])
        #expect(config.signIn.ways.last?.detail == "We email you a code")
        #expect(config.welcome == AppConfig.bundledWelcome)
        #expect(config.welcome.steps == [.services, .watching, .watched, .username, .history])
    }

    /// An older server's config has no welcome words: the bundled ones.
    @Test func aConfigWithoutWelcomeWordsKeepsTheBundledOnes() throws {
        let config = try decode(#"{"settings":{"webLinks":[]}}"#)

        #expect(config.welcome == AppConfig.bundledWelcome)
        #expect(config.welcome.failed == "Welcome didn\u{2019}t load")
    }

    /// A server from before the failed screen's words (its heading and steps
    /// only): those two are the server's, the rest bundled.
    @Test func aConfigWithoutTheFailedScreensWordsKeepsItsSteps() throws {
        let config = try decode(#"{"welcome":{"failed":"Welcome didn’t load.","steps":["watching","history"]}}"#)

        #expect(config.welcome.failed == "Welcome didn\u{2019}t load.")
        #expect(config.welcome.steps == [.watching, .history])
        #expect(config.welcome.failedBody == AppConfig.bundledWelcome.failedBody)
        #expect(config.welcome.later == "Set up later")
        #expect(config.welcome.tryAgain == "Try again")
    }

    @Test func appleIsTheAppsButtonAndNeverAnotherWay() throws {
        let config = SignInConfig.bundled

        #expect(config.offersApple)
        #expect(config.otherWays.map(\.id) == ["passkey", "google", "code"])
        #expect(config.otherWays.map(\.kind) == [.passkey, .web, .web])
        #expect(config.otherLine == .list(config.otherWays))
    }

    /// A later server's answer: unknown keys are ignored, a passkey is one of
    /// the other ways, an unknown id opens its web flow.
    @Test func aLaterServersWaysDecode() throws {
        let config = try JSONDecoder().decode(AppConfig.self, from: Contract.data("app-future/config/new-keys.json"))

        #expect(config.signIn.ways.map(\.id) == ["apple", "passkey", "google", "microsoft", "code"])
        #expect(config.signIn.otherWays.map(\.id) == ["passkey", "google", "microsoft", "code"])
        #expect(config.signIn.otherWays.first { $0.id == "microsoft" }?.provider == "microsoft")
        #expect(config.signIn.ways.first { $0.id == "passkey" }?.kind == .passkey)
        // A step this build doesn't draw draws no dot.
        #expect(config.welcome.steps == [.services, .watching, .watched, .username, .history])
    }

    @Test func oneOtherWayIsOpenedByTheLineItself() throws {
        let config = try signIn(#"[{"id":"apple","label":"Continue with Apple"},{"id":"code","label":"Continue with email","detail":"We email you a code"}]"#)

        #expect(config.otherLine == .one(SignInWay(id: "code", label: "Continue with email", detail: "We email you a code")))
    }

    /// A passkey alone beside Apple is the line's one way, as any other.
    @Test func aPasskeyAloneIsTheLinesOneWay() throws {
        let config = try signIn(#"[{"id":"apple","label":"Continue with Apple"},{"id":"passkey","label":"Use a passkey"}]"#)

        #expect(config.otherLine == .one(SignInWay(id: "passkey", label: "Use a passkey")))
    }

    @Test func noOtherWayDrawsNoLine() throws {
        let config = try signIn(#"[{"id":"apple","label":"Continue with Apple"}]"#)

        #expect(config.otherLine == .none)
        #expect(config.offersApple)
    }

    @Test func withoutAppleTheAppDrawsNoAppleButton() throws {
        let config = try signIn(#"[{"id":"google","label":"Continue with Google"},{"id":"code","label":"Continue with email"}]"#)

        #expect(!config.offersApple)
        #expect(config.otherWays.map(\.id) == ["google", "code"])
    }

    /// Apple's title is the HIG's, whatever the server calls it.
    @Test func applesLabelIsTheApps() throws {
        let config = try signIn(#"[{"id":"apple","label":"Sign in with Apple ID"}]"#)

        #expect(config.ways.first?.label == "Continue with Apple")
    }

    @Test func aWayWithoutANameIsLeftOutAndTheRestKeepTheirOrder() throws {
        let config = try signIn(#"[{"id":"google"},{"id":"","label":"Nothing"},{"label":"No id"},{"id":"code","label":"Continue with email"},{"id":"google","label":"Continue with Google"}]"#)

        #expect(config.ways.map(\.id) == ["code", "google"])
    }

    @Test(arguments: [
        #"{"settings":{"webLinks":[]}}"#,
        #"{"signIn":"not an object"}"#,
        #"{"signIn":{"title":"Sign in"}}"#,
    ])
    func anOlderOrBrokenAnswerKeepsTheBundledWays(_ json: String) throws {
        #expect(try decode(json).signIn.ways == SignInConfig.bundled.ways)
    }

    @Test func aMissingTitleOrLineKeepsTheBundledWords() throws {
        let config = try decode(#"{"signIn":{"ways":[{"id":"google","label":"Continue with Google"}]}}"#).signIn

        #expect(config.title == SignInConfig.bundled.title)
        #expect(config.others == SignInConfig.bundled.others)
        #expect(config.ways.map(\.id) == ["google"])
    }

    @Test func aDetailIsOptional() throws {
        let config = try signIn(#"[{"id":"google","label":"Continue with Google"}]"#)

        #expect(config.ways.first?.detail == nil)
    }
}
