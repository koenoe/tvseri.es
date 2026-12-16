/// A value saved whole (`PUT`) across overlapping saves (the web's
/// `createSaveLedger`): the shown value is the latest successful save's, so
/// an older answer landing late never rolls it back. `wanted` holds every
/// change whose save hasn't answered, so quick changes build on the one
/// before; once nothing is in flight it is the server's value again, so a
/// failed save doesn't leave the next change working from a value the
/// server never got.
public struct SaveLedger<Value: Sendable>: Sendable {
    public private(set) var wanted: Value
    private var saved: Value
    private var savedSeq = 0
    private var seq = 0
    private var inFlight: [Int: Value] = [:]

    /// Every save answered: what's shown is the server's value again.
    public var isSettled: Bool { inFlight.isEmpty }

    public init(_ initial: Value) {
        wanted = initial
        saved = initial
    }

    /// A change: the value to send, and its number for `settle`.
    public mutating func want(_ change: (Value) -> Value) -> (seq: Int, value: Value) {
        wanted = change(wanted)
        seq += 1
        inFlight[seq] = wanted
        return (seq, wanted)
    }

    /// A save answered: the value the server now has, to show. `kept`: what
    /// the server answered it stored, when it may differ from what was sent.
    public mutating func settle(_ number: Int, ok: Bool, kept: Value? = nil) -> Value {
        if ok, let sent = inFlight[number], number > savedSeq {
            saved = kept ?? sent
            savedSeq = number
        }
        inFlight[number] = nil
        if inFlight.isEmpty {
            wanted = saved
        }
        return saved
    }
}
