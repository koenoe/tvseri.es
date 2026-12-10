@testable import Core
import Testing

/// The web's `saveLedger.test.ts`, case for case: the shown value follows
/// the server across overlapping saves.
@MainActor
struct SaveLedgerTests {
    private func adding(_ name: String) -> ([String]) -> [String] { { $0 + [name] } }

    @Test func eachTapSendsTheListWithEveryTapBeforeIt() {
        var ledger = SaveLedger(["Apple TV"])
        #expect(ledger.want(adding("Netflix")).value == ["Apple TV", "Netflix"])
        #expect(ledger.want(adding("Prime Video")).value == ["Apple TV", "Netflix", "Prime Video"])
    }

    @Test func theFirstSaveFailsTheSecondSucceedsBothAreSaved() {
        var ledger = SaveLedger([String]())
        let first = ledger.want(adding("Netflix"))
        let second = ledger.want(adding("Prime Video"))
        _ = ledger.settle(first.seq, ok: false)
        #expect(ledger.settle(second.seq, ok: true) == ["Netflix", "Prime Video"])
        #expect(ledger.wanted == ["Netflix", "Prime Video"])
    }

    @Test func theSameAnsweredInTheOtherOrder() {
        var ledger = SaveLedger([String]())
        let first = ledger.want(adding("Netflix"))
        let second = ledger.want(adding("Prime Video"))
        _ = ledger.settle(second.seq, ok: true)
        #expect(ledger.settle(first.seq, ok: false) == ["Netflix", "Prime Video"])
        #expect(ledger.wanted == ["Netflix", "Prime Video"])
    }

    @Test func anOlderSuccessLandingAfterANewerOneDoesNotRollItBack() {
        var ledger = SaveLedger([String]())
        let first = ledger.want(adding("Netflix"))
        let second = ledger.want(adding("Prime Video"))
        _ = ledger.settle(second.seq, ok: true)
        #expect(ledger.settle(first.seq, ok: true) == ["Netflix", "Prime Video"])
    }

    @Test func theLastSaveFailsBackToWhatTheServerHas() {
        var ledger = SaveLedger(["Apple TV"])
        let first = ledger.want(adding("Netflix"))
        let second = ledger.want(adding("Prime Video"))
        _ = ledger.settle(first.seq, ok: true)
        #expect(ledger.settle(second.seq, ok: false) == ["Apple TV", "Netflix"])
        #expect(ledger.wanted == ["Apple TV", "Netflix"])
    }

    @Test func everySaveFailsTheValueItStartedWith() {
        var ledger = SaveLedger(["Apple TV"])
        let first = ledger.want(adding("Netflix"))
        #expect(ledger.settle(first.seq, ok: false) == ["Apple TV"])
        #expect(ledger.wanted == ["Apple TV"])
    }

    @Test func showsWhatTheServerAnsweredItKept() {
        var ledger = SaveLedger(["Netflix", "Prime Video"])
        let sent = ledger.want { _ in ["Prime Video"] }
        #expect(ledger.settle(sent.seq, ok: true, kept: ["Netflix", "Prime Video"]) == ["Netflix", "Prime Video"])
        #expect(ledger.wanted == ["Netflix", "Prime Video"])
    }

    /// Settings' region (`useRegion.ts`): quick picks settle on the latest
    /// one the server took.
    @Test func aLateOlderRegionAnswerNeverOverridesANewerPick() {
        var ledger = SaveLedger("GB")
        let netherlands = ledger.want { _ in "NL" }
        let germany = ledger.want { _ in "DE" }
        #expect(ledger.settle(germany.seq, ok: true) == "DE")
        #expect(ledger.settle(netherlands.seq, ok: true) == "DE")
    }
}
